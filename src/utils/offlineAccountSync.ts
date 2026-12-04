import type { PlayerWeaponId, WeaponSkinId } from '../game/types';
import {
  sanitizeShopProfile,
  type ShopProfile,
} from '../game/weaponShop';
import type { SafeSelfUser } from '../services/apiClient';

export const ACTIVE_ACCOUNT_STORAGE_KEY = 'tan_tro_active_account_v1';
export const PENDING_OFFLINE_SYNC_PREFIX = 'tan_tro_pending_offline_v1_';

export interface PendingOfflineProgress {
  pointsDelta: number;
  bossGemsDelta: number;
  unlockedWeapons: PlayerWeaponId[];
  equippedWeapon?: PlayerWeaponId;
  equippedWeaponSkins?: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
  updatedAt: number;
}

export function createEmptyPendingOfflineProgress(): PendingOfflineProgress {
  return {
    pointsDelta: 0,
    bossGemsDelta: 0,
    unlockedWeapons: [],
    updatedAt: 0,
  };
}

export function getPendingOfflineSyncKey(uid: string): string {
  return `${PENDING_OFFLINE_SYNC_PREFIX}${uid.trim()}`;
}

export function hasPendingOfflineChanges(
  pending: PendingOfflineProgress | null | undefined,
): boolean {
  if (!pending) return false;
  return (
    pending.pointsDelta !== 0 ||
    pending.bossGemsDelta > 0 ||
    pending.unlockedWeapons.length > 0 ||
    pending.equippedWeapon !== undefined ||
    pending.equippedWeaponSkins !== undefined
  );
}

export function accumulateOfflinePoints(
  pending: PendingOfflineProgress,
  delta: number,
  now = Date.now(),
): PendingOfflineProgress {
  const safeDelta = Number.isFinite(delta) ? Math.floor(delta) : 0;
  return {
    ...pending,
    pointsDelta: pending.pointsDelta + safeDelta,
    updatedAt: now,
  };
}

export function accumulateOfflineBossGems(
  pending: PendingOfflineProgress,
  gemDelta: number,
  now = Date.now(),
): PendingOfflineProgress {
  const safeGems = Number.isFinite(gemDelta) ? Math.max(0, Math.floor(gemDelta)) : 0;
  return {
    ...pending,
    bossGemsDelta: pending.bossGemsDelta + safeGems,
    updatedAt: now,
  };
}

export function accumulateOfflineWeaponPurchase(
  pending: PendingOfflineProgress,
  weaponId: PlayerWeaponId,
  price: number,
  equippedWeapon: PlayerWeaponId,
  now = Date.now(),
): PendingOfflineProgress {
  const safeCost = Number.isFinite(price) ? Math.max(0, Math.floor(price)) : 0;
  const unlocked = pending.unlockedWeapons.includes(weaponId)
    ? pending.unlockedWeapons
    : [...pending.unlockedWeapons, weaponId];
  return {
    ...pending,
    pointsDelta: pending.pointsDelta - safeCost,
    unlockedWeapons: unlocked,
    equippedWeapon,
    updatedAt: now,
  };
}

export function applyOfflineLoadoutChange(
  pending: PendingOfflineProgress,
  equippedWeapon: PlayerWeaponId,
  equippedWeaponSkins: Partial<Record<PlayerWeaponId, WeaponSkinId>>,
  now = Date.now(),
): PendingOfflineProgress {
  return {
    ...pending,
    equippedWeapon,
    equippedWeaponSkins: { ...equippedWeaponSkins },
    updatedAt: now,
  };
}

export function consumeSyncedPendingDelta(
  current: PendingOfflineProgress,
  sent: PendingOfflineProgress,
): PendingOfflineProgress {
  if (current.updatedAt === sent.updatedAt) {
    return createEmptyPendingOfflineProgress();
  }
  const remPoints = current.pointsDelta - sent.pointsDelta;
  const remGems = Math.max(0, current.bossGemsDelta - sent.bossGemsDelta);
  const remWeapons = current.unlockedWeapons.filter(
    (w) => !sent.unlockedWeapons.includes(w),
  );
  const keepEquip =
    current.equippedWeapon && current.equippedWeapon !== sent.equippedWeapon
      ? current.equippedWeapon
      : undefined;
  const keepSkins =
    current.equippedWeaponSkins &&
    JSON.stringify(current.equippedWeaponSkins) !==
      JSON.stringify(sent.equippedWeaponSkins ?? {})
      ? current.equippedWeaponSkins
      : undefined;
  if (
    remPoints === 0 &&
    remGems === 0 &&
    remWeapons.length === 0 &&
    !keepEquip &&
    !keepSkins
  ) {
    return createEmptyPendingOfflineProgress();
  }
  return {
    pointsDelta: remPoints,
    bossGemsDelta: remGems,
    unlockedWeapons: remWeapons,
    equippedWeapon: keepEquip,
    equippedWeaponSkins: keepSkins,
    updatedAt: current.updatedAt,
  };
}

export function applyLocalProgressToUser(
  user: SafeSelfUser,
  profile: ShopProfile,
): SafeSelfUser {
  const clean = sanitizeShopProfile(profile);
  return {
    ...user,
    points: clean.points,
    gems: clean.gems,
    unlockedWeapons: clean.unlockedWeapons,
    equippedWeapon: clean.equippedWeapon,
    skins: clean.skins,
    equippedSkin: clean.equippedSkin,
    equippedWeaponSkins: clean.equippedWeaponSkins,
  };
}

export function mergeCachedAccountWithOfflineProfile(
  cachedUser: SafeSelfUser,
  localProfile: ShopProfile,
  pending: PendingOfflineProgress | null,
): SafeSelfUser {
  const cleanLocal = sanitizeShopProfile(localProfile);
  if (!hasPendingOfflineChanges(pending)) {
    return {
      ...cachedUser,
      points: Math.max(cachedUser.points, cleanLocal.points),
      gems: Math.max(cachedUser.gems, cleanLocal.gems),
      unlockedWeapons: Array.from(
        new Set<PlayerWeaponId>([
          ...cachedUser.unlockedWeapons,
          ...cleanLocal.unlockedWeapons,
        ]),
      ),
      skins: Array.from(new Set([...cachedUser.skins, ...cleanLocal.skins])),
      equippedWeapon: cleanLocal.unlockedWeapons.includes(cleanLocal.equippedWeapon)
        ? cleanLocal.equippedWeapon
        : cachedUser.equippedWeapon,
      equippedWeaponSkins:
        Object.keys(cleanLocal.equippedWeaponSkins).length > 0
          ? cleanLocal.equippedWeaponSkins
          : cachedUser.equippedWeaponSkins,
    };
  }
  return applyLocalProgressToUser(cachedUser, cleanLocal);
}

export function loadCachedActiveAccount(): SafeSelfUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SafeSelfUser>;
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid.trim()) {
      return null;
    }
    const cleanProfile = sanitizeShopProfile({
      points: parsed.points,
      gems: parsed.gems,
      unlockedWeapons: parsed.unlockedWeapons,
      equippedWeapon: parsed.equippedWeapon,
      skins: parsed.skins,
      equippedSkin: parsed.equippedSkin,
      equippedWeaponSkins: parsed.equippedWeaponSkins,
    });
    return {
      uid: parsed.uid.trim(),
      email: typeof parsed.email === 'string' ? parsed.email : '',
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? parsed.displayName.trim()
          : 'Chiến Binh',
      playerTag:
        typeof parsed.playerTag === 'string' && parsed.playerTag.trim()
          ? parsed.playerTag.trim()
          : 'TT0000',
      emailVerified: Boolean(parsed.emailVerified ?? true),
      points: cleanProfile.points,
      gems: cleanProfile.gems,
      unlockedWeapons: cleanProfile.unlockedWeapons,
      equippedWeapon: cleanProfile.equippedWeapon,
      skins: cleanProfile.skins,
      equippedSkin: cleanProfile.equippedSkin,
      equippedWeaponSkins: cleanProfile.equippedWeaponSkins,
      soloWins:
        typeof parsed.soloWins === 'number' && Number.isFinite(parsed.soloWins)
          ? Math.max(0, Math.floor(parsed.soloWins))
          : 0,
      soloLosses:
        typeof parsed.soloLosses === 'number' && Number.isFinite(parsed.soloLosses)
          ? Math.max(0, Math.floor(parsed.soloLosses))
          : 0,
    };
  } catch {
    return null;
  }
}

export function saveCachedActiveAccount(user: SafeSelfUser): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCachedActiveAccount(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ACTIVE_ACCOUNT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadPendingOfflineSync(uid: string): PendingOfflineProgress {
  if (typeof window === 'undefined' || !uid.trim()) {
    return createEmptyPendingOfflineProgress();
  }
  try {
    const raw = window.localStorage.getItem(getPendingOfflineSyncKey(uid));
    if (!raw) return createEmptyPendingOfflineProgress();
    const parsed = JSON.parse(raw) as Partial<PendingOfflineProgress>;
    return {
      pointsDelta:
        typeof parsed.pointsDelta === 'number' && Number.isFinite(parsed.pointsDelta)
          ? Math.floor(parsed.pointsDelta)
          : 0,
      bossGemsDelta:
        typeof parsed.bossGemsDelta === 'number' &&
        Number.isFinite(parsed.bossGemsDelta)
          ? Math.max(0, Math.floor(parsed.bossGemsDelta))
          : 0,
      unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
        ? parsed.unlockedWeapons.filter(
            (w): w is PlayerWeaponId =>
              w === 'sword' ||
              w === 'dual_blades' ||
              w === 'greathammer' ||
              w === 'bow' ||
              w === 'dagger' ||
              w === 'spear',
          )
        : [],
      equippedWeapon: parsed.equippedWeapon,
      equippedWeaponSkins: parsed.equippedWeaponSkins,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return createEmptyPendingOfflineProgress();
  }
}

export function savePendingOfflineSync(
  uid: string,
  pending: PendingOfflineProgress,
): void {
  if (typeof window === 'undefined' || !uid.trim()) return;
  try {
    window.localStorage.setItem(
      getPendingOfflineSyncKey(uid),
      JSON.stringify(pending),
    );
  } catch {
    // Ignore storage errors
  }
}

export function clearPendingOfflineSync(uid: string): void {
  if (typeof window === 'undefined' || !uid.trim()) return;
  try {
    window.localStorage.removeItem(getPendingOfflineSyncKey(uid));
  } catch {
    // Ignore storage errors
  }
}
