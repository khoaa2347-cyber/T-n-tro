import type { PlayerWeaponId, WeaponSkinId } from '../game/types';
import type { ShopProfile, WeaponSkinDefinition } from '../game/weaponShop';
import {
  readNativePersistedToken,
  resolveApiUrl,
  resolveWebSocketUrl,
  writeNativePersistedToken,
} from '../utils/nativeRuntime';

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
  equippedWeaponSkins?: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
  soloWins: number;
  soloLosses: number;
}

export interface PublicPlayerFriendItem {
  uid: string;
  displayName: string;
  playerTag: string;
  equippedWeapon: PlayerWeaponId;
  equippedSkin: string;
  soloWins: number;
  soloLosses: number;
  online?: boolean;
  isFriend?: boolean;
  pendingDirection?: 'none' | 'outgoing' | 'incoming';
}

export interface FriendRequestItem {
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

export interface SoloRoomPublicSummary {
  code: string;
  roomName: string;
  hostName: string;
  hostTag: string;
  playerCount: number;
  isPrivate: boolean;
  status: 'waiting' | 'weapon_select' | 'fighting' | 'finished';
}

export interface SoloRoomPlayerSnapshot {
  uid: string;
  displayName: string;
  playerTag: string;
  selectedWeapon: PlayerWeaponId;
  selectedSkin?: WeaponSkinId | null;
  weaponConfirmed: boolean;
  hp: number;
  maxHp: number;
  flasks?: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  action: string;
  isBlocking: boolean;
  isParrying?: boolean;
}

export interface SoloRoomSnapshot {
  code: string;
  roomName: string;
  hostUid: string;
  isPrivate: boolean;
  status: 'waiting' | 'weapon_select' | 'fighting' | 'finished';
  countdownSeconds: number;
  winnerUid: string | null;
  loserUid: string | null;
  gemReward: number;
  players: SoloRoomPlayerSnapshot[];
}

// Held in memory on Web (HttpOnly cookie handles reload continuity); persisted only inside Capacitor Native APK
let memorySessionToken: string | null = readNativePersistedToken();

export function setMemorySessionToken(token: string | null): void {
  memorySessionToken = token;
  writeNativePersistedToken(token);
}

export function getMemorySessionToken(): string | null {
  return memorySessionToken;
}

async function apiRequest<T>(
  url: string,
  options?: { method?: string; body?: unknown },
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'TanTroApp',
  };
  if (memorySessionToken) {
    headers.Authorization = `Bearer ${memorySessionToken}`;
  }
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    throw new Error(
      'Đang mở bản tải offline trên máy nên không kết nối được máy chủ tài khoản/OTP. Vui lòng mở bản trực tuyến để đăng nhập và chơi Solo.',
    );
  }
  const targetUrl = resolveApiUrl(url);
  const res = await fetch(targetUrl, {
    method: options?.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : 'Không kết nối được tới máy chủ. Vui lòng thử lại.',
    );
  }
  return data as T;
}

export type AccountAuthFetchResult =
  | { status: 'ok'; user: SafeSelfUser }
  | { status: 'unauthenticated' }
  | { status: 'network_error' };

export async function fetchCurrentAccountStatus(): Promise<AccountAuthFetchResult> {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return { status: 'network_error' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'network_error' };
  }
  const headers: Record<string, string> = {
    'X-Requested-With': 'TanTroApp',
  };
  if (memorySessionToken) {
    headers.Authorization = `Bearer ${memorySessionToken}`;
  }
  try {
    const res = await fetch(resolveApiUrl('/api/auth/me'), {
      method: 'GET',
      headers,
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.status === 401 || res.status === 403) {
      return { status: 'unauthenticated' };
    }
    if (!res.ok) {
      return { status: 'network_error' };
    }
    const data = (await res.json().catch(() => null)) as { user?: SafeSelfUser | null } | null;
    if (!data || !('user' in data)) {
      return { status: 'network_error' };
    }
    return data.user ? { status: 'ok', user: data.user } : { status: 'unauthenticated' };
  } catch {
    return { status: 'network_error' };
  }
}

export async function fetchCurrentAccount(): Promise<SafeSelfUser | null> {
  const res = await fetchCurrentAccountStatus();
  return res.status === 'ok' ? res.user : null;
}

export async function sendEmailVerificationCode(
  email: string,
  purpose: 'login' | 'register',
): Promise<{
  ok: boolean;
  email: string;
  sentViaSmtp: boolean;
  smtpFailed?: boolean;
  previewCode?: string;
}> {
  return apiRequest('/api/auth/send-code', {
    method: 'POST',
    body: { email, purpose },
  });
}

export async function registerAccountWithCode(params: {
  email: string;
  code: string;
  displayName: string;
  password: string;
  initialProgress?: ShopProfile;
}): Promise<SafeSelfUser> {
  const res = await apiRequest<{ user: SafeSelfUser; token: string }>(
    '/api/auth/register',
    {
      method: 'POST',
      body: params,
    },
  );
  setMemorySessionToken(res.token);
  return res.user;
}

export async function loginAccountWithCode(params: {
  email: string;
  code: string;
  displayName?: string;
  initialProgress?: ShopProfile;
}): Promise<SafeSelfUser> {
  const res = await apiRequest<{ user: SafeSelfUser; token: string }>(
    '/api/auth/login-code',
    {
      method: 'POST',
      body: params,
    },
  );
  setMemorySessionToken(res.token);
  return res.user;
}

export async function loginAccountWithPassword(params: {
  email: string;
  password: string;
}): Promise<SafeSelfUser> {
  const res = await apiRequest<{ user: SafeSelfUser; token: string }>(
    '/api/auth/login-password',
    {
      method: 'POST',
      body: params,
    },
  );
  setMemorySessionToken(res.token);
  return res.user;
}

export async function syncFirebaseGoogleLogin(
  idToken: string,
  initialProgress?: ShopProfile,
): Promise<SafeSelfUser> {
  const res = await apiRequest<{ user: SafeSelfUser; token: string }>(
    '/api/auth/firebase-sync',
    {
      method: 'POST',
      body: initialProgress ? { idToken, initialProgress } : { idToken },
    },
  );
  setMemorySessionToken(res.token);
  return res.user;
}

export async function logoutAccount(): Promise<void> {
  setMemorySessionToken(null);
  await apiRequest('/api/auth/logout', { method: 'POST', body: {} });
}

export async function syncProfileToServer(
  profile: ShopProfile,
): Promise<SafeSelfUser> {
  const res = await apiRequest<{ user: SafeSelfUser }>('/api/profile/sync', {
    method: 'POST',
    body: profile,
  });
  return res.user;
}

export async function syncOfflineProgressToServer(pending: {
  pointsDelta: number;
  bossGemsDelta: number;
  unlockedWeapons: PlayerWeaponId[];
  equippedWeapon?: PlayerWeaponId;
  equippedWeaponSkins?: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
}): Promise<SafeSelfUser> {
  const res = await apiRequest<{ user: SafeSelfUser }>('/api/profile/sync-offline', {
    method: 'POST',
    body: pending,
  });
  return res.user;
}

export async function claimBossDefeatGems(): Promise<{
  gemAwarded: number;
  user: SafeSelfUser;
}> {
  return apiRequest('/api/profile/reward-boss', {
    method: 'POST',
    body: {},
  });
}

export async function rollSkinGachaOnServer(): Promise<{
  wonSkin: WeaponSkinDefinition | null;
  isDuplicate: boolean;
  refundedGems: number;
  user: SafeSelfUser;
}> {
  return apiRequest('/api/shop/roll-skin', {
    method: 'POST',
    body: {},
  });
}

export async function searchPlayersByNameOrId(
  query: string,
): Promise<PublicPlayerFriendItem[]> {
  const res = await apiRequest<{ results: PublicPlayerFriendItem[] }>(
    `/api/friends/search?q=${encodeURIComponent(query)}`,
  );
  return res.results;
}

export async function fetchFriendsOverview(): Promise<{
  friends: PublicPlayerFriendItem[];
  incomingRequests: FriendRequestItem[];
  outgoingRequests: FriendRequestItem[];
}> {
  return apiRequest('/api/friends/list');
}

export async function sendFriendRequestToPlayer(
  target: string,
): Promise<FriendRequestItem> {
  const res = await apiRequest<{ request: FriendRequestItem }>(
    '/api/friends/request',
    {
      method: 'POST',
      body: { target },
    },
  );
  return res.request;
}

export async function respondToFriendRequest(
  requestId: string,
  action: 'accept' | 'reject',
): Promise<FriendRequestItem> {
  const res = await apiRequest<{ request: FriendRequestItem }>(
    '/api/friends/respond',
    {
      method: 'POST',
      body: { requestId, action },
    },
  );
  return res.request;
}

export function createSoloWebSocket(): WebSocket {
  return new WebSocket(resolveWebSocketUrl(memorySessionToken));
}
