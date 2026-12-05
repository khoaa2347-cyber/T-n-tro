import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AccountStore,
  toPublicPlayerSummary,
  toSafeSelfUser,
  verifySessionToken,
} from './src/server/accountStore.ts';
import { SoloRoomManager, type SoloRoom } from './src/server/soloRooms.ts';
import type { PlayerWeaponId } from './src/game/types.ts';
import { rollBossGemReward } from './src/game/weaponShop.ts';

const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE_NAME = 'tan_tro_session';

const accountStore = new AccountStore();
const soloRooms = new SoloRoomManager();

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function getRequestAuthToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] ?? null;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const proto = req.headers['x-forwarded-proto'];
  const isHttps =
    req.secure ||
    (typeof proto === 'string' && proto.split(',')[0].trim() === 'https');
  const maxAgeSec = 60 * 60 * 24 * 14;
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`,
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`,
    );
  }
}

function clearSessionCookie(req: Request, res: Response): void {
  const proto = req.headers['x-forwarded-proto'];
  const isHttps =
    req.secure ||
    (typeof proto === 'string' && proto.split(',')[0].trim() === 'https');
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`,
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
    );
  }
}

function verifyCsrfHeaderOrOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'TanTroApp') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const expectedHost = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (typeof origin === 'string' && expectedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === expectedHost.split(',')[0].trim()) {
        next();
        return;
      }
    } catch {
      // fall through to 403
    }
  }
  res.status(403).json({ error: 'Yêu cầu không hợp lệ (kiểm tra nguồn gốc).' });
}

interface AuthedRequest extends Request {
  authUid?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getRequestAuthToken(req);
  const uid = verifySessionToken(token);
  if (!uid || !accountStore.getUserById(uid)) {
    res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản trước.' });
    return;
  }
  req.authUid = uid;
  next();
}

async function deliverOtpEmail(
  email: string,
  code: string,
  purpose: 'login' | 'register',
): Promise<{ sentViaSmtp: boolean; smtpFailed?: boolean }> {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const from = (process.env.SMTP_FROM || user || 'no-reply@tantrothanhdien.app').trim();

  if (!host || !user || !pass) {
    return { sentViaSmtp: false, smtpFailed: false };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 3000,
      greetingTimeout: 3000,
      socketTimeout: 4000,
    });
    const subject =
      purpose === 'register'
        ? `[Tàn Tro Thánh Điện] Mã xác thực đăng ký: ${code}`
        : `[Tàn Tro Thánh Điện] Mã xác thực đăng nhập: ${code}`;
    await transporter.sendMail({
      from,
      to: email,
      subject,
      text: `Mã xác thực của bạn là: ${code}\nMã có hiệu lực trong 5 phút.`,
    });
    return { sentViaSmtp: true };
  } catch (err) {
    console.warn('[OTP SMTP fallback]', err instanceof Error ? err.message : err);
    return { sentViaSmtp: false, smtpFailed: true };
  }
}

function readFirebaseApiKey(): string | null {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: unknown };
    return typeof raw.apiKey === 'string' && raw.apiKey.trim() ? raw.apiKey.trim() : null;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(idToken: string): Promise<{
  uid: string;
  email: string;
  displayName: string;
} | null> {
  const apiKey = readFirebaseApiKey();
  if (!apiKey || !idToken) return null;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
      }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId || !u.email || u.emailVerified !== true) {
      return null;
    }
    return {
      uid: u.localId,
      email: u.email,
      displayName: u.displayName || u.email.split('@')[0] || 'Hiệp Sĩ',
    };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  const ALLOWED_NATIVE_ORIGINS = new Set([
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
    'ionic://localhost',
  ]);
  app.use('/api', (req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    if (origin && ALLOWED_NATIVE_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With',
      );
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== '/ws') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });
  const onlineSocketsByUid = new Map<string, Set<WebSocket>>();
  const socketToUid = new WeakMap<WebSocket, string>();

  const sendToUser = (uid: string, payload: unknown) => {
    const sockets = onlineSocketsByUid.get(uid);
    if (!sockets) return;
    const msg = JSON.stringify(payload);
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(msg);
      }
    }
  };

  const broadcastRoomState = (room: SoloRoom) => {
    const snap = soloRooms.toSnapshot(room);
    for (const p of room.players) {
      sendToUser(p.uid, { type: 'solo:room_state', room: snap });
    }
  };

  const broadcastPublicRooms = () => {
    const rooms = soloRooms.listPublicRooms();
    const msg = JSON.stringify({ type: 'solo:rooms_list', rooms });
    for (const sockets of onlineSocketsByUid.values()) {
      for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(msg);
        }
      }
    }
  };

  // --- Auth & Account APIs ---
  app.post('/api/auth/send-code', verifyCsrfHeaderOrOrigin, async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const purpose = req.body?.purpose === 'register' ? 'register' : 'login';
    const created = accountStore.createOtpChallenge(email, purpose);
    if (!created.ok) {
      res.status(400).json({ error: created.error });
      return;
    }
    const mailRes = await deliverOtpEmail(created.email, created.code, purpose);
    res.json({
      ok: true,
      email: created.email,
      sentViaSmtp: mailRes.sentViaSmtp,
      smtpFailed: Boolean(mailRes.smtpFailed),
      // When SMTP is not configured or unavailable, surface previewCode cleanly so verification always works
      ...(mailRes.sentViaSmtp ? {} : { previewCode: created.code }),
    });
  });

  app.post('/api/auth/register', verifyCsrfHeaderOrOrigin, (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const initialProgress =
      req.body?.initialProgress && typeof req.body.initialProgress === 'object'
        ? req.body.initialProgress
        : undefined;

    const result = accountStore.registerWithOtp({
      email,
      code,
      displayName,
      password,
      initialProgress,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    setSessionCookie(req, res, result.token);
    res.json({
      user: toSafeSelfUser(result.user),
      token: result.token,
    });
  });

  app.post('/api/auth/login-code', verifyCsrfHeaderOrOrigin, (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const displayNameFallback =
      typeof req.body?.displayName === 'string' ? req.body.displayName : undefined;
    const initialProgress =
      req.body?.initialProgress && typeof req.body.initialProgress === 'object'
        ? req.body.initialProgress
        : undefined;

    const result = accountStore.loginWithOtp({
      email,
      code,
      displayNameFallback,
      initialProgress,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    setSessionCookie(req, res, result.token);
    res.json({
      user: toSafeSelfUser(result.user),
      token: result.token,
    });
  });

  app.post('/api/auth/login-password', verifyCsrfHeaderOrOrigin, (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = accountStore.loginWithPassword({ email, password });
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }
    setSessionCookie(req, res, result.token);
    res.json({
      user: toSafeSelfUser(result.user),
      token: result.token,
    });
  });

  app.post('/api/auth/firebase-sync', verifyCsrfHeaderOrOrigin, async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      res.status(401).json({ error: 'Token xác thực Google không hợp lệ.' });
      return;
    }
    const initialProgress =
      req.body?.initialProgress && typeof req.body.initialProgress === 'object'
        ? req.body.initialProgress
        : undefined;
    const synced = accountStore.syncExternalAuthUser({
      uid: verified.uid,
      email: verified.email,
      displayName: verified.displayName,
      initialProgress,
    });
    setSessionCookie(req, res, synced.token);
    res.json({
      user: toSafeSelfUser(synced.user),
      token: synced.token,
    });
  });

  app.post('/api/auth/logout', verifyCsrfHeaderOrOrigin, (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const token = getRequestAuthToken(req);
    const uid = verifySessionToken(token);
    const user = uid ? accountStore.getUserById(uid) : null;
    if (!user) {
      res.json({ user: null });
      return;
    }
    res.json({ user: toSafeSelfUser(user) });
  });

  // --- Profile Progression (Points, Gems, Weapons, Skins) ---
  app.post(
    '/api/profile/sync',
    verifyCsrfHeaderOrOrigin,
    requireAuth,
    (req: AuthedRequest, res) => {
      const updated = accountStore.syncUserProgress(req.authUid!, req.body ?? {});
      if (!updated) {
        res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
        return;
      }
      res.json({ user: toSafeSelfUser(updated) });
    },
  );

  app.post(
    '/api/profile/sync-offline',
    verifyCsrfHeaderOrOrigin,
    requireAuth,
    (req: AuthedRequest, res) => {
      const updated = accountStore.reconcileOfflineProgress(
        req.authUid!,
        req.body ?? {},
      );
      if (!updated) {
        res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
        return;
      }
      res.json({ user: toSafeSelfUser(updated) });
    },
  );

  app.post(
    '/api/profile/reward-boss',
    verifyCsrfHeaderOrOrigin,
    requireAuth,
    (req: AuthedRequest, res) => {
      const gemDelta = rollBossGemReward();
      const updated = accountStore.awardGems(req.authUid!, gemDelta);
      if (!updated) {
        res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
        return;
      }
      res.json({
        gemAwarded: gemDelta,
        user: toSafeSelfUser(updated),
      });
    },
  );

  app.post(
    '/api/shop/roll-skin',
    verifyCsrfHeaderOrOrigin,
    requireAuth,
    (req: AuthedRequest, res) => {
      const result = accountStore.rollSkinGacha(req.authUid!);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json({
        wonSkin: result.wonSkin,
        isDuplicate: result.isDuplicate,
        refundedGems: result.refundedGems,
        user: toSafeSelfUser(result.user),
      });
    },
  );

  // --- Friend Search & Requests ---
  app.get('/api/friends/search', requireAuth, (req: AuthedRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const results = accountStore.searchPlayers(q, req.authUid!);
    res.json({ results });
  });

  app.get('/api/friends/list', requireAuth, (req: AuthedRequest, res) => {
    const overview = accountStore.getFriendsOverview(req.authUid!);
    const friendsWithOnline = overview.friends.map((f) => ({
      ...f,
      online: (onlineSocketsByUid.get(f.uid)?.size ?? 0) > 0,
    }));
    res.json({
      friends: friendsWithOnline,
      incomingRequests: overview.incomingRequests,
      outgoingRequests: overview.outgoingRequests,
    });
  });

  app.post(
    '/api/friends/request',
    verifyCsrfHeaderOrOrigin,
    requireAuth,
    (req: AuthedRequest, res) => {
      const target =
        typeof req.body?.target === 'string' ? req.body.target : '';
      const result = accountStore.sendFriendRequest(req.authUid!, target);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      sendToUser(result.request.toUid, {
        type: 'friends:request_received',
        request: result.request,
        fromName: result.request.fromName,
        fromTag: result.request.fromTag,
      });
      res.json({ request: result.request });
    },
  );

  app.post(
    '/api/friends/respond',
    verifyCsrfHeaderOrOrigin,
    requireAuth,
    (req: AuthedRequest, res) => {
      const requestId =
        typeof req.body?.requestId === 'string' ? req.body.requestId : '';
      const action = req.body?.action === 'accept' ? 'accept' : 'reject';
      const result = accountStore.respondFriendRequest(
        req.authUid!,
        requestId,
        action,
      );
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      sendToUser(result.request.fromUid, {
        type: 'friends:request_responded',
        request: result.request,
      });
      res.json({ request: result.request });
    },
  );

  app.get('/api/solo/rooms', requireAuth, (_req, res) => {
    res.json({ rooms: soloRooms.listPublicRooms() });
  });

  // --- WebSocket 1v1 Solo & Real-Time Presence ---
  wss.on('connection', (ws, req) => {
    const urlObj = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const queryToken = urlObj.searchParams.get('token');
    const cookies = parseCookies(req.headers.cookie);
    const uid = verifySessionToken(queryToken || cookies[SESSION_COOKIE_NAME]);
    const user = uid ? accountStore.getUserById(uid) : null;

    if (!uid || !user) {
      ws.send(JSON.stringify({ type: 'error', error: 'Chưa xác thực tài khoản.' }));
      ws.close(4001, 'Unauthorized');
      return;
    }

    socketToUid.set(ws, uid);
    let set = onlineSocketsByUid.get(uid);
    if (!set) {
      set = new Set();
      onlineSocketsByUid.set(uid, set);
    }
    set.add(ws);

    ws.send(
      JSON.stringify({
        type: 'ws:connected',
        rooms: soloRooms.listPublicRooms(),
      }),
    );

    const existingRoom = soloRooms.findRoomByPlayer(uid);
    if (existingRoom) {
      ws.send(
        JSON.stringify({
          type: 'solo:room_state',
          room: soloRooms.toSnapshot(existingRoom),
        }),
      );
    }

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }
      const latestUser = accountStore.getUserById(uid);
      if (!latestUser) return;

      const msgType = typeof msg.type === 'string' ? msg.type : '';
      if (msgType === 'solo:list' || msgType === 'solo:list_rooms') {
        ws.send(
          JSON.stringify({
            type: 'solo:rooms_list',
            rooms: soloRooms.listPublicRooms(),
          }),
        );
        return;
      }

      if (msgType === 'solo:quick_match') {
        const res = soloRooms.quickMatch({
          uid: latestUser.uid,
          displayName: latestUser.displayName,
          playerTag: latestUser.playerTag,
          unlockedWeapons: latestUser.unlockedWeapons,
          equippedWeapon: latestUser.equippedWeapon,
          equippedWeaponSkins: latestUser.equippedWeaponSkins,
        });
        if (res.matched) {
          for (const p of res.room.players) {
            sendToUser(p.uid, {
              type: 'solo:quick_match_status',
              searching: false,
              matched: true,
              queueSize: 0,
            });
          }
          broadcastRoomState(res.room);
          broadcastPublicRooms();
        } else {
          sendToUser(latestUser.uid, {
            type: 'solo:quick_match_status',
            searching: true,
            matched: false,
            queueSize: res.queueSize,
          });
        }
        return;
      }

      if (msgType === 'solo:quick_match_cancel') {
        soloRooms.cancelQuickMatch(latestUser.uid);
        sendToUser(latestUser.uid, {
          type: 'solo:quick_match_status',
          searching: false,
          matched: false,
          queueSize: soloRooms.getQuickMatchQueueSize(),
        });
        return;
      }

      if (msgType === 'solo:create') {
        const room = soloRooms.createRoom({
          hostUid: latestUser.uid,
          hostName: latestUser.displayName,
          hostTag: latestUser.playerTag,
          unlockedWeapons: latestUser.unlockedWeapons,
          equippedWeapon: latestUser.equippedWeapon,
          equippedWeaponSkins: latestUser.equippedWeaponSkins,
          roomName: typeof msg.roomName === 'string' ? msg.roomName : undefined,
          isPrivate: Boolean(msg.isPrivate),
        });
        broadcastRoomState(room);
        broadcastPublicRooms();
        return;
      }

      if (msgType === 'solo:join') {
        const code = typeof msg.code === 'string' ? msg.code : '';
        const res = soloRooms.joinRoom({
          code,
          uid: latestUser.uid,
          displayName: latestUser.displayName,
          playerTag: latestUser.playerTag,
          unlockedWeapons: latestUser.unlockedWeapons,
          equippedWeapon: latestUser.equippedWeapon,
          equippedWeaponSkins: latestUser.equippedWeaponSkins,
        });
        if (!res.ok) {
          ws.send(JSON.stringify({ type: 'solo:error', error: res.error }));
          return;
        }
        broadcastRoomState(res.room);
        broadcastPublicRooms();
        return;
      }

      if (msgType === 'solo:invite') {
        const friendUid = typeof msg.friendUid === 'string' ? msg.friendUid : '';
        const code = typeof msg.code === 'string' ? msg.code : '';
        const room = soloRooms.getRoom(code);
        if (!room || !room.players.some((p) => p.uid === uid)) return;
        sendToUser(friendUid, {
          type: 'solo:invite_received',
          code: room.code,
          roomName: room.roomName,
          fromName: latestUser.displayName,
          fromTag: latestUser.playerTag,
        });
        return;
      }

      if (msgType === 'solo:leave') {
        const code = typeof msg.code === 'string' ? msg.code : '';
        const res = soloRooms.leaveRoom(code, uid);
        if (res.forfeitWinnerUid) {
          const updatedWinner = accountStore.awardGems(
            res.forfeitWinnerUid,
            res.gemReward,
            'win',
          );
          if (res.forfeitLoserUid) {
            accountStore.awardGems(res.forfeitLoserUid, 0, 'loss');
          }
          if (updatedWinner) {
            sendToUser(res.forfeitWinnerUid, {
              type: 'auth:profile',
              user: toSafeSelfUser(updatedWinner),
            });
          }
          sendToUser(res.forfeitWinnerUid, {
            type: 'solo:match_end',
            winnerUid: res.forfeitWinnerUid,
            winnerName: updatedWinner?.displayName ?? 'Chiến Binh',
            gemReward: res.gemReward,
            reason: 'opponent_left',
          });
        }
        if (res.room) {
          broadcastRoomState(res.room);
        }
        broadcastPublicRooms();
        return;
      }

      if (msgType === 'solo:start') {
        const code = typeof msg.code === 'string' ? msg.code : '';
        const res = soloRooms.startWeaponSelect(code, uid);
        if (!res.ok) {
          ws.send(JSON.stringify({ type: 'solo:error', error: res.error }));
          return;
        }
        broadcastRoomState(res.room);
        broadcastPublicRooms();
        return;
      }

      if (msgType === 'solo:select_weapon') {
        const code = typeof msg.code === 'string' ? msg.code : '';
        const weaponId = msg.weaponId as PlayerWeaponId;
        const confirm = Boolean(msg.confirm);
        const res = soloRooms.selectWeapon({
          code,
          uid,
          weaponId,
          confirm,
        });
        if (!res.ok) {
          ws.send(JSON.stringify({ type: 'solo:error', error: res.error }));
          return;
        }
        broadcastRoomState(res.room);
        return;
      }

      if (msgType === 'solo:motion') {
        const code = typeof msg.code === 'string' ? msg.code : '';
        const room = soloRooms.updatePlayerMotion({
          code,
          uid,
          x: Number(msg.x ?? 0),
          y: Number(msg.y ?? 0),
          z: Number(msg.z ?? 0),
          yaw: Number(msg.yaw ?? 0),
          action: typeof msg.action === 'string' ? msg.action : 'idle',
          isBlocking: Boolean(msg.isBlocking),
          isParrying: Boolean(msg.isParrying),
        });
        if (!room) return;
        const me = room.players.find((p) => p.uid === uid);
        const opp = room.players.find((p) => p.uid !== uid);
        if (me && opp) {
          sendToUser(opp.uid, {
            type: 'solo:opponent_motion',
            uid: me.uid,
            x: me.x,
            y: me.y,
            z: me.z,
            yaw: me.yaw,
            action: me.action,
            isBlocking: me.isBlocking,
            isParrying: me.isParrying,
            hp: me.hp,
            maxHp: me.maxHp,
          });
        }
        return;
      }

      if (msgType === 'solo:heal') {
        const code = typeof msg.code === 'string' ? msg.code : '';
        const res = soloRooms.applyPlayerHeal({ code, uid });
        if (!res.room || !res.ok) return;
        broadcastRoomState(res.room);
        for (const p of res.room.players) {
          sendToUser(p.uid, {
            type: 'solo:heal_fx',
            healerUid: uid,
            healed: res.healed,
            hp: res.hp,
            maxHp: res.maxHp,
            flasksRemaining: res.flasksRemaining,
          });
        }
        return;
      }

      if (msgType === 'solo:attack') {
        const code = typeof msg.code === 'string' ? msg.code : '';
        const res = soloRooms.applyCombatHit({
          code,
          attackerUid: uid,
          damage: Number(msg.damage ?? 28),
          range: Number(msg.range ?? 3.2),
        });
        if (!res.room) return;
        if (res.appliedDamage > 0 || res.parried) {
          broadcastRoomState(res.room);
          for (const p of res.room.players) {
            sendToUser(p.uid, {
              type: 'solo:hit_fx',
              attackerUid: uid,
              defenderUid: res.defenderUid,
              damage: res.appliedDamage,
              blocked: res.blocked,
              parried: res.parried,
              stunMs: res.stunMs,
            });
          }
        }
        if (res.finished && res.winnerUid) {
          const winner = accountStore.awardGems(
            res.winnerUid,
            res.gemReward,
            'win',
          );
          const loser = res.loserUid
            ? accountStore.awardGems(res.loserUid, 0, 'loss')
            : null;
          if (winner) {
            sendToUser(winner.uid, {
              type: 'auth:profile',
              user: toSafeSelfUser(winner),
            });
          }
          if (loser) {
            sendToUser(loser.uid, {
              type: 'auth:profile',
              user: toSafeSelfUser(loser),
            });
          }
          for (const p of res.room.players) {
            sendToUser(p.uid, {
              type: 'solo:match_end',
              winnerUid: res.winnerUid,
              winnerName:
                winner?.displayName ??
                toPublicPlayerSummary(latestUser).displayName,
              gemReward: res.gemReward,
              reason: 'ko',
            });
          }
        }
      }
    });

    ws.on('close', () => {
      const mappedUid = socketToUid.get(ws);
      if (!mappedUid) return;
      const userSet = onlineSocketsByUid.get(mappedUid);
      if (userSet) {
        userSet.delete(ws);
        if (userSet.size === 0) {
          onlineSocketsByUid.delete(mappedUid);
          soloRooms.cancelQuickMatch(mappedUid);
          const activeRoom = soloRooms.findRoomByPlayer(mappedUid);
          if (activeRoom) {
            const res = soloRooms.leaveRoom(activeRoom.code, mappedUid);
            if (res.forfeitWinnerUid) {
              const updatedWinner = accountStore.awardGems(
                res.forfeitWinnerUid,
                res.gemReward,
                'win',
              );
              accountStore.awardGems(mappedUid, 0, 'loss');
              if (updatedWinner) {
                sendToUser(res.forfeitWinnerUid, {
                  type: 'auth:profile',
                  user: toSafeSelfUser(updatedWinner),
                });
              }
              sendToUser(res.forfeitWinnerUid, {
                type: 'solo:match_end',
                winnerUid: res.forfeitWinnerUid,
                winnerName: updatedWinner?.displayName ?? 'Chiến Binh',
                gemReward: res.gemReward,
                reason: 'disconnect',
              });
            }
            if (res.room) {
              broadcastRoomState(res.room);
            }
            broadcastPublicRooms();
          }
        }
      }
    });
  });

  // Tick 30s weapon-selection countdowns cleanly every second
  setInterval(() => {
    const transitioned = soloRooms.tickRooms(Date.now());
    for (const r of transitioned) {
      broadcastRoomState(r);
      broadcastPublicRooms();
    }
  }, 1000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.K_SERVICE || process.env.APPLET_ID);
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: disableHmr ? false : { server },
        watch: disableHmr ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.get('/version.json', (_req, res) => {
      const p = path.join(distDir, 'version.json');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      if (fs.existsSync(p)) {
        res.type('application/json').send(fs.readFileSync(p));
      } else {
        res.status(404).json({ error: 'version.json not found' });
      }
    });
    app.get('/tan-tro-thanh-dien-offline.html', (_req, res) => {
      const p = path.join(distDir, 'tan-tro-thanh-dien-offline.html');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      if (fs.existsSync(p)) {
        res.type('text/html').send(fs.readFileSync(p));
      } else {
        res.status(404).send('Not found');
      }
    });
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Tàn Tro Thánh Điện full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
