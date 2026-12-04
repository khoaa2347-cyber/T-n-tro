import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { PlayerWeaponId, WeaponSkinId } from '../game/types.ts';
import {
  createDefaultShopProfile,
  rollWeaponSkinGacha,
  sanitizeShopProfile,
  type ShopProfile,
  type WeaponSkinDefinition,
} from '../game/weaponShop.ts';

export interface StoredUserRecord {
  uid: string;
  email: string;
  displayName: string;
  playerTag: string;
  passwordHash: string;
  emailVerified: boolean;
  points: number;
  gems: number;
  unlockedWeapons: PlayerWeaponId[];
  equippedWeapon: PlayerWeaponId;
  skins: string[];
  equippedSkin: string;
  equippedWeaponSkins?: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
  soloWins: number;
  soloLosses: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicPlayerSummary {
  uid: string;
  displayName: string;
  playerTag: string;
  equippedWeapon: PlayerWeaponId;
  equippedSkin: string;
  soloWins: number;
  soloLosses: number;
}

export interface SafeSelfUser {
  uid: string;
  email: string;
  displayName: string;
  playerTag: string;
  emailVerified: boolean;
  points: number;
  gems: number;
  unlockedWeapons: PlayerWeaponId[];
  equippedWeapon: PlayerWeaponId;
  skins: string[];
  equippedSkin: string;
  equippedWeaponSkins: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
  soloWins: number;
  soloLosses: number;
}

export interface StoredFriendRequest {
  id: string;
  fromUid: string;
  fromName: string;
  fromTag: string;
  toUid: string;
  toName: string;
  toTag: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

interface OtpChallenge {
  email: string;
  purpose: 'login' | 'register';
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
}

interface AccountsDatabase {
  users: StoredUserRecord[];
  friendRequests: StoredFriendRequest[];
  friendships: Array<[string, string]>;
}

const DEFAULT_DB_FILE = path.resolve(process.cwd(), 'data/accounts-db.json');
const DEFAULT_SECRET_FILE = path.resolve(process.cwd(), 'data/session-secret.key');

function loadOrCreateSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret) return envSecret;
  try {
    if (fs.existsSync(DEFAULT_SECRET_FILE)) {
      const saved = fs.readFileSync(DEFAULT_SECRET_FILE, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const dir = path.dirname(DEFAULT_SECRET_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(DEFAULT_SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = loadOrCreateSessionSecret();

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

export function sanitizeDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 32);
}

export function normalizePlayerTag(raw: string): string {
  return raw.trim().replace(/^#/, '').toUpperCase();
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, hex] = storedHash.split(':');
  if (!salt || !hex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function hashOtpCode(email: string, purpose: 'login' | 'register', code: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${email}:${purpose}:${code}`)
    .digest('hex');
}

export function signSessionToken(uid: string, ttlMs = 1000 * 60 * 60 * 24 * 14): string {
  const payloadObj = { uid, exp: Date.now() + ttlMs };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | null | undefined): string | null {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payloadB64, sig] = token.split('.');
  if (!payloadB64 || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as { uid?: unknown; exp?: unknown };
    if (typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export function toSafeSelfUser(u: StoredUserRecord): SafeSelfUser {
  const normalized = sanitizeShopProfile({
    points: u.points,
    gems: u.gems,
    unlockedWeapons: u.unlockedWeapons,
    equippedWeapon: u.equippedWeapon,
    skins: u.skins,
    equippedSkin: u.equippedSkin,
    equippedWeaponSkins: u.equippedWeaponSkins,
  });
  return {
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    playerTag: u.playerTag,
    emailVerified: u.emailVerified,
    points: normalized.points,
    gems: normalized.gems,
    unlockedWeapons: normalized.unlockedWeapons,
    equippedWeapon: normalized.equippedWeapon,
    skins: normalized.skins,
    equippedSkin: normalized.equippedSkin,
    equippedWeaponSkins: normalized.equippedWeaponSkins,
    soloWins: u.soloWins,
    soloLosses: u.soloLosses,
  };
}

export function toPublicPlayerSummary(u: StoredUserRecord): PublicPlayerSummary {
  return {
    uid: u.uid,
    displayName: u.displayName,
    playerTag: u.playerTag,
    equippedWeapon: u.equippedWeapon,
    equippedSkin: u.equippedSkin,
    soloWins: u.soloWins,
    soloLosses: u.soloLosses,
  };
}

export class AccountStore {
  private dbPath: string;
  private db: AccountsDatabase;
  private otpMap = new Map<string, OtpChallenge>();

  constructor(dbPath = DEFAULT_DB_FILE) {
    this.dbPath = dbPath;
    this.db = this.loadFromDisk();
  }

  private loadFromDisk(): AccountsDatabase {
    try {
      if (fs.existsSync(this.dbPath)) {
        const parsed = JSON.parse(
          fs.readFileSync(this.dbPath, 'utf8'),
        ) as Partial<AccountsDatabase>;
        return {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          friendRequests: Array.isArray(parsed.friendRequests)
            ? parsed.friendRequests
            : [],
          friendships: Array.isArray(parsed.friendships) ? parsed.friendships : [],
        };
      }
    } catch {
      // Corrupt or missing file — initialize clean DB
    }
    return { users: [], friendRequests: [], friendships: [] };
  }

  private saveToDisk(): void {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), 'utf8');
    fs.renameSync(tmp, this.dbPath);
  }

  private generateUniqueTag(): string {
    const used = new Set(this.db.users.map((u) => u.playerTag));
    for (let i = 0; i < 40; i++) {
      const code = `TT${crypto.randomInt(1000, 10000)}`;
      if (!used.has(code)) return code;
    }
    return `TT${Date.now().toString().slice(-6)}`;
  }

  getUserById(uid: string): StoredUserRecord | null {
    return this.db.users.find((u) => u.uid === uid) ?? null;
  }

  getUserByEmail(email: string): StoredUserRecord | null {
    const norm = normalizeEmail(email);
    return this.db.users.find((u) => u.email === norm) ?? null;
  }

  createOtpChallenge(
    rawEmail: string,
    purpose: 'login' | 'register',
    now = Date.now(),
  ): { ok: true; code: string; email: string } | { ok: false; error: string } {
    const email = normalizeEmail(rawEmail);
    if (!isValidEmailFormat(email)) {
      return { ok: false, error: 'Email không hợp lệ.' };
    }
    if (purpose === 'register' && this.getUserByEmail(email)) {
      return {
        ok: false,
        error: 'Email này đã được đăng ký trước đó. Hãy chuyển sang tab Đăng Nhập.',
      };
    }
    const key = `${email}:${purpose}`;
    const existing = this.otpMap.get(key);
    if (existing && now - existing.lastSentAt < 8_000) {
      return {
        ok: false,
        error: 'Vui lòng đợi vài giây trước khi gửi lại mã xác thực.',
      };
    }

    const code = String(crypto.randomInt(100000, 1000000));
    this.otpMap.set(key, {
      email,
      purpose,
      codeHash: hashOtpCode(email, purpose, code),
      expiresAt: now + 5 * 60 * 1000,
      attempts: 0,
      lastSentAt: now,
    });
    return { ok: true, code, email };
  }

  verifyOtpChallenge(
    rawEmail: string,
    purpose: 'login' | 'register',
    rawCode: string,
    now = Date.now(),
  ): { ok: true } | { ok: false; error: string } {
    const email = normalizeEmail(rawEmail);
    const code = rawCode.trim();
    const key = `${email}:${purpose}`;
    const challenge = this.otpMap.get(key);
    if (!challenge) {
      return { ok: false, error: 'Chưa có mã xác thực hoặc mã đã hết hạn.' };
    }
    if (now > challenge.expiresAt) {
      this.otpMap.delete(key);
      return { ok: false, error: 'Mã xác thực đã hết hạn (quá 5 phút).' };
    }
    if (challenge.attempts >= 5) {
      this.otpMap.delete(key);
      return { ok: false, error: 'Bạn đã nhập sai mã quá 5 lần. Hãy lấy mã mới.' };
    }

    const expected = Buffer.from(challenge.codeHash, 'hex');
    const actual = Buffer.from(hashOtpCode(email, purpose, code), 'hex');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      challenge.attempts += 1;
      return { ok: false, error: 'Mã xác thực không chính xác.' };
    }

    this.otpMap.delete(key);
    return { ok: true };
  }

  registerWithOtp(params: {
    email: string;
    code: string;
    displayName: string;
    password: string;
    initialProgress?: Partial<ShopProfile>;
  }): { ok: true; user: StoredUserRecord; token: string } | { ok: false; error: string } {
    const email = normalizeEmail(params.email);
    const displayName = sanitizeDisplayName(params.displayName);
    if (!isValidEmailFormat(email)) {
      return { ok: false, error: 'Email không hợp lệ.' };
    }
    if (displayName.length < 2) {
      return { ok: false, error: 'Tên nhân vật cần ít nhất 2 ký tự.' };
    }
    if (params.password.length < 6) {
      return { ok: false, error: 'Mật khẩu cần ít nhất 6 ký tự.' };
    }
    if (this.getUserByEmail(email)) {
      return { ok: false, error: 'Email này đã được đăng ký trước đó.' };
    }

    const otpRes = this.verifyOtpChallenge(email, 'register', params.code);
    if (!otpRes.ok) return otpRes;

    const baseProfile = sanitizeShopProfile(
      params.initialProgress ?? createDefaultShopProfile(),
    );
    const nowIso = new Date().toISOString();
    const user: StoredUserRecord = {
      uid: `u_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      email,
      displayName,
      playerTag: this.generateUniqueTag(),
      passwordHash: hashPassword(params.password),
      emailVerified: true,
      points: baseProfile.points,
      gems: baseProfile.gems,
      unlockedWeapons: baseProfile.unlockedWeapons,
      equippedWeapon: baseProfile.equippedWeapon,
      skins: baseProfile.skins,
      equippedSkin: baseProfile.equippedSkin,
      equippedWeaponSkins: baseProfile.equippedWeaponSkins,
      soloWins: 0,
      soloLosses: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.db.users.push(user);
    this.saveToDisk();
    return { ok: true, user, token: signSessionToken(user.uid) };
  }

  loginWithOtp(params: {
    email: string;
    code: string;
    displayNameFallback?: string;
    initialProgress?: Partial<ShopProfile>;
  }): { ok: true; user: StoredUserRecord; token: string } | { ok: false; error: string } {
    const email = normalizeEmail(params.email);
    if (!isValidEmailFormat(email)) {
      return { ok: false, error: 'Email không hợp lệ.' };
    }
    const otpRes = this.verifyOtpChallenge(email, 'login', params.code);
    if (!otpRes.ok) return otpRes;

    let user = this.getUserByEmail(email);
    if (!user) {
      // Auto-register streamlined verified account when signing in via email OTP
      const fallbackName = sanitizeDisplayName(
        params.displayNameFallback || email.split('@')[0] || 'Chiến Binh',
      );
      const baseProfile = sanitizeShopProfile(
        params.initialProgress ?? createDefaultShopProfile(),
      );
      const nowIso = new Date().toISOString();
      user = {
        uid: `u_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
        email,
        displayName: fallbackName.length >= 2 ? fallbackName : 'Chiến Binh',
        playerTag: this.generateUniqueTag(),
        passwordHash: '',
        emailVerified: true,
        points: baseProfile.points,
        gems: baseProfile.gems,
        unlockedWeapons: baseProfile.unlockedWeapons,
        equippedWeapon: baseProfile.equippedWeapon,
        skins: baseProfile.skins,
        equippedSkin: baseProfile.equippedSkin,
        equippedWeaponSkins: baseProfile.equippedWeaponSkins,
        soloWins: 0,
        soloLosses: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.db.users.push(user);
      this.saveToDisk();
    } else if (!user.emailVerified) {
      user.emailVerified = true;
      user.updatedAt = new Date().toISOString();
      this.saveToDisk();
    }

    return { ok: true, user, token: signSessionToken(user.uid) };
  }

  loginWithPassword(params: {
    email: string;
    password: string;
  }): { ok: true; user: StoredUserRecord; token: string } | { ok: false; error: string } {
    const email = normalizeEmail(params.email);
    const user = this.getUserByEmail(email);
    if (!user || !verifyPassword(params.password, user.passwordHash)) {
      return { ok: false, error: 'Email hoặc mật khẩu không chính xác.' };
    }
    return { ok: true, user, token: signSessionToken(user.uid) };
  }

  syncExternalAuthUser(params: {
    uid: string;
    email: string;
    displayName: string;
    initialProgress?: Partial<ShopProfile>;
  }): { user: StoredUserRecord; token: string } {
    const email = normalizeEmail(params.email);
    let user = this.getUserByEmail(email) ?? this.getUserById(params.uid);
    const nowIso = new Date().toISOString();
    if (!user) {
      const baseProfile = sanitizeShopProfile(
        params.initialProgress ?? createDefaultShopProfile(),
      );
      const cleanName = sanitizeDisplayName(params.displayName || email.split('@')[0] || 'Hiệp Sĩ');
      user = {
        uid: params.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `u_${crypto.randomUUID().slice(0, 14)}`,
        email,
        displayName: cleanName.length >= 2 ? cleanName : 'Hiệp Sĩ',
        playerTag: this.generateUniqueTag(),
        passwordHash: '',
        emailVerified: true,
        points: baseProfile.points,
        gems: baseProfile.gems,
        unlockedWeapons: baseProfile.unlockedWeapons,
        equippedWeapon: baseProfile.equippedWeapon,
        skins: baseProfile.skins,
        equippedSkin: baseProfile.equippedSkin,
        equippedWeaponSkins: baseProfile.equippedWeaponSkins,
        soloWins: 0,
        soloLosses: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.db.users.push(user);
      this.saveToDisk();
    }
    return { user, token: signSessionToken(user.uid) };
  }

  syncUserProgress(
    uid: string,
    incoming: Partial<ShopProfile>,
  ): StoredUserRecord | null {
    const user = this.getUserById(uid);
    if (!user) return null;
    const sanitized = sanitizeShopProfile({
      ...incoming,
      // Never allow client sync to grant unowned skins or inflate gems directly
      gems: user.gems,
      skins: user.skins,
    });
    user.points = sanitized.points;
    user.gems = Math.max(user.gems, sanitized.gems);
    user.unlockedWeapons = sanitized.unlockedWeapons;
    user.equippedWeapon = sanitized.equippedWeapon;
    const skinUnion = new Set([...user.skins, ...sanitized.skins]);
    user.skins = Array.from(skinUnion).slice(0, 50);
    const mergedMap = sanitizeShopProfile({
      points: user.points,
      gems: user.gems,
      unlockedWeapons: user.unlockedWeapons,
      equippedWeapon: user.equippedWeapon,
      skins: user.skins,
      equippedSkin: sanitized.equippedSkin,
      equippedWeaponSkins:
        incoming.equippedWeaponSkins !== undefined
          ? incoming.equippedWeaponSkins
          : (user.equippedWeaponSkins ?? {}),
    });
    user.equippedWeaponSkins = mergedMap.equippedWeaponSkins;
    user.equippedSkin = mergedMap.equippedSkin;
    user.updatedAt = new Date().toISOString();
    this.saveToDisk();
    return user;
  }

  reconcileOfflineProgress(
    uid: string,
    incoming: {
      pointsDelta?: unknown;
      bossGemsDelta?: unknown;
      unlockedWeapons?: unknown;
      equippedWeapon?: unknown;
      equippedWeaponSkins?: unknown;
    },
  ): StoredUserRecord | null {
    const user = this.getUserById(uid);
    if (!user) return null;

    const rawPointsDelta =
      typeof incoming.pointsDelta === 'number' && Number.isFinite(incoming.pointsDelta)
        ? Math.floor(incoming.pointsDelta)
        : 0;
    const boundedPointsDelta = Math.max(-500_000, Math.min(500_000, rawPointsDelta));
    const nextPoints = Math.max(0, user.points + boundedPointsDelta);

    const rawGemsDelta =
      typeof incoming.bossGemsDelta === 'number' && Number.isFinite(incoming.bossGemsDelta)
        ? Math.floor(incoming.bossGemsDelta)
        : 0;
    const boundedGemsDelta = Math.max(0, Math.min(250, rawGemsDelta));
    const nextGems = Math.max(0, user.gems + boundedGemsDelta);

    const extraWeapons = Array.isArray(incoming.unlockedWeapons)
      ? incoming.unlockedWeapons
      : [];
    const mergedWeapons = Array.from(
      new Set([...user.unlockedWeapons, ...extraWeapons]),
    ) as PlayerWeaponId[];

    const normalized = sanitizeShopProfile({
      points: nextPoints,
      gems: nextGems,
      unlockedWeapons: mergedWeapons,
      equippedWeapon:
        typeof incoming.equippedWeapon === 'string'
          ? (incoming.equippedWeapon as PlayerWeaponId)
          : user.equippedWeapon,
      skins: user.skins,
      equippedSkin: user.equippedSkin,
      equippedWeaponSkins:
        incoming.equippedWeaponSkins && typeof incoming.equippedWeaponSkins === 'object'
          ? (incoming.equippedWeaponSkins as Partial<Record<PlayerWeaponId, WeaponSkinId>>)
          : (user.equippedWeaponSkins ?? {}),
    });

    user.points = normalized.points;
    user.gems = normalized.gems;
    user.unlockedWeapons = normalized.unlockedWeapons;
    user.equippedWeapon = normalized.equippedWeapon;
    user.equippedWeaponSkins = normalized.equippedWeaponSkins;
    user.equippedSkin = normalized.equippedSkin;
    user.updatedAt = new Date().toISOString();
    this.saveToDisk();
    return user;
  }

  rollSkinGacha(
    uid: string,
    rand = Math.random(),
  ):
    | {
        ok: true;
        wonSkin: WeaponSkinDefinition | null;
        isDuplicate: boolean;
        refundedGems: number;
        user: StoredUserRecord;
      }
    | { ok: false; error: string } {
    const user = this.getUserById(uid);
    if (!user) return { ok: false, error: 'Không tìm thấy tài khoản.' };
    const current = sanitizeShopProfile({
      points: user.points,
      gems: user.gems,
      unlockedWeapons: user.unlockedWeapons,
      equippedWeapon: user.equippedWeapon,
      skins: user.skins,
      equippedSkin: user.equippedSkin,
      equippedWeaponSkins: user.equippedWeaponSkins,
    });
    const res = rollWeaponSkinGacha(current, rand);
    if (!res.ok) {
      return { ok: false, error: 'Bạn cần 50 Gem để quay ngẫu nhiên Skin!' };
    }
    user.gems = res.profile.gems;
    user.skins = res.profile.skins;
    user.equippedWeaponSkins = res.profile.equippedWeaponSkins;
    user.equippedSkin = res.profile.equippedSkin;
    user.updatedAt = new Date().toISOString();
    this.saveToDisk();
    return {
      ok: true,
      wonSkin: res.wonSkin,
      isDuplicate: res.isDuplicate,
      refundedGems: res.refundedGems,
      user,
    };
  }

  awardGems(uid: string, gemDelta: number, soloOutcome?: 'win' | 'loss'): StoredUserRecord | null {
    const user = this.getUserById(uid);
    if (!user) return null;
    const safeDelta = Number.isFinite(gemDelta) ? Math.max(0, Math.floor(gemDelta)) : 0;
    user.gems += safeDelta;
    if (soloOutcome === 'win') user.soloWins += 1;
    if (soloOutcome === 'loss') user.soloLosses += 1;
    user.updatedAt = new Date().toISOString();
    this.saveToDisk();
    return user;
  }

  areFriends(uidA: string, uidB: string): boolean {
    return this.db.friendships.some(
      ([a, b]) => (a === uidA && b === uidB) || (a === uidB && b === uidA),
    );
  }

  searchPlayers(
    rawQuery: string,
    excludeUid: string,
  ): Array<PublicPlayerSummary & { isFriend: boolean; pendingDirection: 'none' | 'outgoing' | 'incoming' }> {
    const q = rawQuery.trim();
    if (!q) return [];
    const qTag = normalizePlayerTag(q);
    const qLower = q.toLowerCase();

    return this.db.users
      .filter((u) => {
        if (u.uid === excludeUid) return false;
        return (
          u.playerTag.includes(qTag) ||
          u.uid.toLowerCase() === qLower ||
          u.displayName.toLowerCase().includes(qLower)
        );
      })
      .slice(0, 20)
      .map((u) => {
        const isFriend = this.areFriends(excludeUid, u.uid);
        let pendingDirection: 'none' | 'outgoing' | 'incoming' = 'none';
        if (!isFriend) {
          const pending = this.db.friendRequests.find(
            (r) =>
              r.status === 'pending' &&
              ((r.fromUid === excludeUid && r.toUid === u.uid) ||
                (r.fromUid === u.uid && r.toUid === excludeUid)),
          );
          if (pending) {
            pendingDirection = pending.fromUid === excludeUid ? 'outgoing' : 'incoming';
          }
        }
        return {
          ...toPublicPlayerSummary(u),
          isFriend,
          pendingDirection,
        };
      });
  }

  sendFriendRequest(
    fromUid: string,
    targetIdentifier: string,
  ): { ok: true; request: StoredFriendRequest } | { ok: false; error: string } {
    const sender = this.getUserById(fromUid);
    if (!sender) return { ok: false, error: 'Chưa đăng nhập tài khoản.' };

    const clean = targetIdentifier.trim();
    const normTag = normalizePlayerTag(clean);
    const lower = clean.toLowerCase();
    const target = this.db.users.find(
      (u) =>
        u.uid === clean ||
        u.playerTag === normTag ||
        u.displayName.toLowerCase() === lower,
    );
    if (!target) {
      return { ok: false, error: 'Không tìm thấy người chơi theo Tên / ID này.' };
    }
    if (target.uid === sender.uid) {
      return { ok: false, error: 'Không thể gửi lời mời kết bạn cho chính mình.' };
    }
    if (this.areFriends(sender.uid, target.uid)) {
      return { ok: false, error: 'Hai bạn đã là bạn bè rồi.' };
    }

    const existing = this.db.friendRequests.find(
      (r) =>
        r.status === 'pending' &&
        ((r.fromUid === sender.uid && r.toUid === target.uid) ||
          (r.fromUid === target.uid && r.toUid === sender.uid)),
    );
    if (existing) {
      return {
        ok: false,
        error:
          existing.fromUid === sender.uid
            ? 'Đã gửi lời mời kết bạn tới người này rồi.'
            : 'Người này đã gửi lời mời kết bạn cho bạn — hãy kiểm tra danh sách chờ.',
      };
    }

    const nowIso = new Date().toISOString();
    const request: StoredFriendRequest = {
      id: `fr_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
      fromUid: sender.uid,
      fromName: sender.displayName,
      fromTag: sender.playerTag,
      toUid: target.uid,
      toName: target.displayName,
      toTag: target.playerTag,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.db.friendRequests.push(request);
    this.saveToDisk();
    return { ok: true, request };
  }

  respondFriendRequest(
    uid: string,
    requestId: string,
    action: 'accept' | 'reject',
  ): { ok: true; request: StoredFriendRequest } | { ok: false; error: string } {
    const req = this.db.friendRequests.find((r) => r.id === requestId);
    if (!req || req.status !== 'pending') {
      return { ok: false, error: 'Lời mời kết bạn không tồn tại hoặc đã xử lý.' };
    }
    if (req.toUid !== uid) {
      return { ok: false, error: 'Không có quyền phản hồi lời mời này.' };
    }

    req.status = action === 'accept' ? 'accepted' : 'rejected';
    req.updatedAt = new Date().toISOString();
    if (action === 'accept' && !this.areFriends(req.fromUid, req.toUid)) {
      this.db.friendships.push([req.fromUid, req.toUid]);
    }
    this.saveToDisk();
    return { ok: true, request: req };
  }

  getFriendsOverview(uid: string): {
    friends: PublicPlayerSummary[];
    incomingRequests: StoredFriendRequest[];
    outgoingRequests: StoredFriendRequest[];
  } {
    const friendUids = new Set<string>();
    for (const [a, b] of this.db.friendships) {
      if (a === uid) friendUids.add(b);
      if (b === uid) friendUids.add(a);
    }
    const friends = this.db.users
      .filter((u) => friendUids.has(u.uid))
      .map(toPublicPlayerSummary);
    const incomingRequests = this.db.friendRequests.filter(
      (r) => r.toUid === uid && r.status === 'pending',
    );
    const outgoingRequests = this.db.friendRequests.filter(
      (r) => r.fromUid === uid && r.status === 'pending',
    );
    return { friends, incomingRequests, outgoingRequests };
  }
}
