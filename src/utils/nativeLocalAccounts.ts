import type { PlayerWeaponId, WeaponSkinId } from '../game/types';
import {
  createDefaultShopProfile,
  rollBossGemReward,
  rollWeaponSkinGacha,
  sanitizeShopProfile,
  type ShopProfile,
  type WeaponSkinDefinition,
} from '../game/weaponShop';
import type { SafeSelfUser } from '../services/apiClient';

export interface SimpleStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface StoredLocalAccount {
  uid: string;
  email: string;
  displayName: string;
  playerTag: string;
  passwordSalt: string;
  passwordHash: string;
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
  createdAt: string;
  updatedAt: string;
}

interface LocalAccountsDb {
  version: 1;
  users: StoredLocalAccount[];
}

interface LocalOtpEntry {
  code: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
}

const DB_KEY = 'tan_tro_android_accounts_db_v1';
const ACTIVE_UID_KEY = 'tan_tro_android_active_uid_v1';
const PBKDF2_ITERATIONS = 100_000;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 2_000;
const MAX_OTP_ATTEMPTS = 5;

function getWebCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c || typeof c.getRandomValues !== 'function' || !c.subtle) {
    throw new Error('Thiết bị không hỗ trợ mã hóa mật khẩu bảo mật (Web Crypto).');
  }
  return c;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function randomIntInclusive(min: number, max: number): number {
  const c = getWebCrypto();
  const range = max - min + 1;
  const limit = Math.floor(0x1_0000_0000 / range) * range;
  const buf = new Uint32Array(1);
  let val = 0;
  do {
    c.getRandomValues(buf);
    val = buf[0];
  } while (val >= limit);
  return min + (val % range);
}

async function hashPasswordPbkdf2(
  password: string,
  saltHex?: string,
): Promise<{ salt: string; hash: string }> {
  const c = getWebCrypto();
  const saltBytes = saltHex ? hexToBytes(saltHex) : null;
  const salt = saltBytes && saltBytes.length >= 16
    ? saltBytes
    : c.getRandomValues(new Uint8Array(16));
  const keyMaterial = await c.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await c.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return {
    salt: bytesToHex(salt),
    hash: bytesToHex(new Uint8Array(derived)),
  };
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function sanitizeDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 32);
}

function normalizeOtp(raw: string): string {
  return raw.replace(/\s+/g, '').trim();
}

function toSafeUser(u: StoredLocalAccount): SafeSelfUser {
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

export class NativeLocalAccountStore {
  private storage: SimpleStorageLike | null;
  private otpMap = new Map<string, LocalOtpEntry>();

  constructor(storage?: SimpleStorageLike | null) {
    if (storage !== undefined) {
      this.storage = storage;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storage = window.localStorage;
    } else {
      this.storage = null;
    }
  }

  private loadDb(): LocalAccountsDb {
    if (!this.storage) return { version: 1, users: [] };
    try {
      const raw = this.storage.getItem(DB_KEY);
      if (!raw) return { version: 1, users: [] };
      const parsed = JSON.parse(raw) as Partial<LocalAccountsDb>;
      if (!Array.isArray(parsed.users)) return { version: 1, users: [] };
      return {
        version: 1,
        users: parsed.users.filter(
          (u): u is StoredLocalAccount =>
            Boolean(u && typeof u.uid === 'string' && typeof u.email === 'string'),
        ),
      };
    } catch {
      return { version: 1, users: [] };
    }
  }

  private saveDb(db: LocalAccountsDb): void {
    if (!this.storage) {
      throw new Error('Không thể lưu dữ liệu tài khoản trên thiết bị này.');
    }
    this.storage.setItem(DB_KEY, JSON.stringify(db));
  }

  private getActiveUid(): string | null {
    if (!this.storage) return null;
    try {
      const id = this.storage.getItem(ACTIVE_UID_KEY);
      return id && id.trim() ? id.trim() : null;
    } catch {
      return null;
    }
  }

  private setActiveUid(uid: string | null): void {
    if (!this.storage) return;
    try {
      if (uid) {
        this.storage.setItem(ACTIVE_UID_KEY, uid);
      } else {
        this.storage.removeItem(ACTIVE_UID_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  private generateUniqueTag(users: StoredLocalAccount[]): string {
    const used = new Set(users.map((u) => u.playerTag));
    for (let i = 0; i < 40; i++) {
      const tag = `TT${randomIntInclusive(1000, 9999)}`;
      if (!used.has(tag)) return tag;
    }
    return `TT${Date.now().toString().slice(-6)}`;
  }

  private generateUid(): string {
    const c = getWebCrypto();
    const bytes = c.getRandomValues(new Uint8Array(8));
    return `local_${bytesToHex(bytes)}`;
  }

  sendOtpCode(
    rawEmail: string,
    purpose: 'login' | 'register',
    now = Date.now(),
  ): {
    ok: true;
    email: string;
    sentViaSmtp: false;
    smtpFailed: false;
    previewCode: string;
    isLocalDeviceMode: true;
  } {
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) {
      throw new Error('Email không hợp lệ.');
    }
    const db = this.loadDb();
    if (purpose === 'register' && db.users.some((u) => u.email === email)) {
      throw new Error(
        'Email này đã được đăng ký trên máy. Hãy chuyển sang tab Đăng Nhập.',
      );
    }
    const key = `${email}:${purpose}`;
    const existing = this.otpMap.get(key);
    if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
      throw new Error('Vui lòng đợi vài giây trước khi lấy lại mã xác thực.');
    }

    const code = String(randomIntInclusive(100000, 999999));
    this.otpMap.set(key, {
      code,
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
      lastSentAt: now,
    });
    return {
      ok: true,
      email,
      sentViaSmtp: false,
      smtpFailed: false,
      previewCode: code,
      isLocalDeviceMode: true,
    };
  }

  private verifyOtpCode(
    email: string,
    purpose: 'login' | 'register',
    rawCode: string,
    now = Date.now(),
  ): void {
    const code = normalizeOtp(rawCode);
    const key = `${email}:${purpose}`;
    const entry = this.otpMap.get(key);
    if (!entry) {
      throw new Error('Chưa có mã xác thực hoặc mã đã hết hạn. Hãy bấm "Gửi Mã".');
    }
    if (now > entry.expiresAt) {
      this.otpMap.delete(key);
      throw new Error('Mã xác thực đã hết hạn (quá 5 phút). Hãy bấm "Gửi Mã" lại.');
    }
    if (entry.attempts >= MAX_OTP_ATTEMPTS) {
      this.otpMap.delete(key);
      throw new Error('Bạn đã nhập sai mã quá 5 lần. Hãy lấy mã mới.');
    }
    if (!constantTimeEqualHex(entry.code, code)) {
      entry.attempts += 1;
      throw new Error('Mã xác thực không chính xác.');
    }
    this.otpMap.delete(key);
  }

  async registerWithCode(
    params: {
      email: string;
      code: string;
      displayName: string;
      password: string;
      initialProgress?: ShopProfile;
    },
    now = Date.now(),
  ): Promise<SafeSelfUser> {
    const email = normalizeEmail(params.email);
    const displayName = sanitizeDisplayName(params.displayName);
    if (!isValidEmail(email)) {
      throw new Error('Email không hợp lệ.');
    }
    if (displayName.length < 2) {
      throw new Error('Tên nhân vật cần ít nhất 2 ký tự.');
    }
    if (params.password.length < 6) {
      throw new Error('Mật khẩu cần tối thiểu 6 ký tự.');
    }
    const db = this.loadDb();
    if (db.users.some((u) => u.email === email)) {
      throw new Error('Email này đã được đăng ký trước đó.');
    }
    this.verifyOtpCode(email, 'register', params.code, now);

    const { salt, hash } = await hashPasswordPbkdf2(params.password);
    const base = sanitizeShopProfile(params.initialProgress ?? createDefaultShopProfile());
    const nowIso = new Date(now).toISOString();
    const record: StoredLocalAccount = {
      uid: this.generateUid(),
      email,
      displayName,
      playerTag: this.generateUniqueTag(db.users),
      passwordSalt: salt,
      passwordHash: hash,
      emailVerified: true,
      points: base.points,
      gems: base.gems,
      unlockedWeapons: base.unlockedWeapons,
      equippedWeapon: base.equippedWeapon,
      skins: base.skins,
      equippedSkin: base.equippedSkin,
      equippedWeaponSkins: base.equippedWeaponSkins,
      soloWins: 0,
      soloLosses: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.users.push(record);
    this.saveDb(db);
    this.setActiveUid(record.uid);
    return toSafeUser(record);
  }

  loginWithCode(
    params: {
      email: string;
      code: string;
      displayName?: string;
      initialProgress?: ShopProfile;
    },
    now = Date.now(),
  ): SafeSelfUser {
    const email = normalizeEmail(params.email);
    if (!isValidEmail(email)) {
      throw new Error('Email không hợp lệ.');
    }
    this.verifyOtpCode(email, 'login', params.code, now);

    const db = this.loadDb();
    let user = db.users.find((u) => u.email === email);
    if (!user) {
      const fallbackName = sanitizeDisplayName(
        params.displayName || email.split('@')[0] || 'Chiến Binh',
      );
      const base = sanitizeShopProfile(params.initialProgress ?? createDefaultShopProfile());
      const nowIso = new Date(now).toISOString();
      user = {
        uid: this.generateUid(),
        email,
        displayName: fallbackName.length >= 2 ? fallbackName : 'Chiến Binh',
        playerTag: this.generateUniqueTag(db.users),
        passwordSalt: '',
        passwordHash: '',
        emailVerified: true,
        points: base.points,
        gems: base.gems,
        unlockedWeapons: base.unlockedWeapons,
        equippedWeapon: base.equippedWeapon,
        skins: base.skins,
        equippedSkin: base.equippedSkin,
        equippedWeaponSkins: base.equippedWeaponSkins,
        soloWins: 0,
        soloLosses: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.users.push(user);
      this.saveDb(db);
    }
    this.setActiveUid(user.uid);
    return toSafeUser(user);
  }

  async loginWithPassword(params: {
    email: string;
    password: string;
  }): Promise<SafeSelfUser> {
    const email = normalizeEmail(params.email);
    if (!isValidEmail(email) || !params.password) {
      throw new Error('Email hoặc mật khẩu không chính xác.');
    }
    const db = this.loadDb();
    const user = db.users.find((u) => u.email === email);
    if (!user || !user.passwordSalt || !user.passwordHash) {
      throw new Error(
        user
          ? 'Tài khoản này đăng ký bằng mã OTP nên chưa đặt mật khẩu. Hãy đăng nhập ở tab Mã Email (OTP).'
          : 'Email hoặc mật khẩu không chính xác.',
      );
    }
    const { hash } = await hashPasswordPbkdf2(params.password, user.passwordSalt);
    if (!constantTimeEqualHex(hash, user.passwordHash)) {
      throw new Error('Email hoặc mật khẩu không chính xác.');
    }
    this.setActiveUid(user.uid);
    return toSafeUser(user);
  }

  getCurrentUser(): SafeSelfUser | null {
    const uid = this.getActiveUid();
    if (!uid) return null;
    const db = this.loadDb();
    const user = db.users.find((u) => u.uid === uid);
    if (!user) {
      this.setActiveUid(null);
      return null;
    }
    return toSafeUser(user);
  }

  logout(): void {
    this.setActiveUid(null);
  }

  syncProfile(profile: ShopProfile): SafeSelfUser {
    const uid = this.getActiveUid();
    if (!uid) throw new Error('Vui lòng đăng nhập tài khoản trước.');
    const db = this.loadDb();
    const user = db.users.find((u) => u.uid === uid);
    if (!user) throw new Error('Không tìm thấy tài khoản.');

    const mergedSkins = Array.from(new Set([...user.skins])).slice(0, 50);
    const sanitized = sanitizeShopProfile({
      ...profile,
      gems: user.gems,
      skins: mergedSkins,
      equippedWeaponSkins:
        profile.equippedWeaponSkins !== undefined
          ? profile.equippedWeaponSkins
          : user.equippedWeaponSkins,
    });
    user.points = sanitized.points;
    user.gems = Math.max(user.gems, sanitized.gems);
    user.unlockedWeapons = sanitized.unlockedWeapons;
    user.equippedWeapon = sanitized.equippedWeapon;
    user.skins = sanitized.skins;
    user.equippedSkin = sanitized.equippedSkin;
    user.equippedWeaponSkins = sanitized.equippedWeaponSkins;
    user.updatedAt = new Date().toISOString();
    this.saveDb(db);
    return toSafeUser(user);
  }

  syncOfflineProgress(pending: {
    pointsDelta: number;
    bossGemsDelta: number;
    unlockedWeapons: PlayerWeaponId[];
    equippedWeapon?: PlayerWeaponId;
    equippedWeaponSkins?: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
  }): SafeSelfUser {
    const uid = this.getActiveUid();
    if (!uid) throw new Error('Vui lòng đăng nhập tài khoản trước.');
    const db = this.loadDb();
    const user = db.users.find((u) => u.uid === uid);
    if (!user) throw new Error('Không tìm thấy tài khoản.');

    const safePointsDelta = Number.isFinite(pending.pointsDelta)
      ? Math.max(-500_000, Math.min(500_000, Math.floor(pending.pointsDelta)))
      : 0;
    const safeGemsDelta = Number.isFinite(pending.bossGemsDelta)
      ? Math.max(0, Math.min(250, Math.floor(pending.bossGemsDelta)))
      : 0;
    const mergedWeapons = Array.from(
      new Set([...user.unlockedWeapons, ...(pending.unlockedWeapons ?? [])]),
    ) as PlayerWeaponId[];

    const normalized = sanitizeShopProfile({
      points: Math.max(0, user.points + safePointsDelta),
      gems: Math.max(0, user.gems + safeGemsDelta),
      unlockedWeapons: mergedWeapons,
      equippedWeapon: pending.equippedWeapon ?? user.equippedWeapon,
      skins: user.skins,
      equippedSkin: user.equippedSkin,
      equippedWeaponSkins: pending.equippedWeaponSkins ?? user.equippedWeaponSkins,
    });
    user.points = normalized.points;
    user.gems = normalized.gems;
    user.unlockedWeapons = normalized.unlockedWeapons;
    user.equippedWeapon = normalized.equippedWeapon;
    user.equippedWeaponSkins = normalized.equippedWeaponSkins;
    user.equippedSkin = normalized.equippedSkin;
    user.updatedAt = new Date().toISOString();
    this.saveDb(db);
    return toSafeUser(user);
  }

  claimBossDefeatGems(): { gemAwarded: number; user: SafeSelfUser } {
    const uid = this.getActiveUid();
    if (!uid) throw new Error('Vui lòng đăng nhập tài khoản trước.');
    const db = this.loadDb();
    const user = db.users.find((u) => u.uid === uid);
    if (!user) throw new Error('Không tìm thấy tài khoản.');

    const gemAwarded = rollBossGemReward();
    user.gems += gemAwarded;
    user.updatedAt = new Date().toISOString();
    this.saveDb(db);
    return { gemAwarded, user: toSafeUser(user) };
  }

  rollSkinGacha(rand = Math.random()): {
    wonSkin: WeaponSkinDefinition | null;
    isDuplicate: boolean;
    refundedGems: number;
    user: SafeSelfUser;
  } {
    const uid = this.getActiveUid();
    if (!uid) throw new Error('Vui lòng đăng nhập tài khoản trước.');
    const db = this.loadDb();
    const user = db.users.find((u) => u.uid === uid);
    if (!user) throw new Error('Không tìm thấy tài khoản.');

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
      throw new Error('Bạn cần 50 Gem để quay ngẫu nhiên Skin!');
    }
    user.gems = res.profile.gems;
    user.skins = res.profile.skins;
    user.equippedWeaponSkins = res.profile.equippedWeaponSkins;
    user.equippedSkin = res.profile.equippedSkin;
    user.updatedAt = new Date().toISOString();
    this.saveDb(db);
    return {
      wonSkin: res.wonSkin,
      isDuplicate: res.isDuplicate,
      refundedGems: res.refundedGems,
      user: toSafeUser(user),
    };
  }
}

export const nativeLocalAccountStore = new NativeLocalAccountStore();
