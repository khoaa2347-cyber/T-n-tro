import type { PlayerWeaponId } from './types';
import type { SafeSelfUser } from '../services/apiClient';

const VALID_WEAPONS: ReadonlySet<PlayerWeaponId> = new Set<PlayerWeaponId>([
  'sword',
  'dual_blades',
  'greathammer',
  'bow',
  'dagger',
  'spear',
]);

export interface NormalizedFirestoreProfileFields {
  email: string;
  displayName: string;
  playerTag: string;
  points: number;
  gems: number;
  unlockedWeapons: PlayerWeaponId[];
  equippedWeapon: PlayerWeaponId;
  skins: string[];
  equippedSkin: string;
  soloWins: number;
  soloLosses: number;
}

export function shouldSyncUserToFirebase(
  fbUser: {
    uid: string;
    email?: string | null;
    emailVerified?: boolean;
  } | null | undefined,
  appUser: SafeSelfUser,
): boolean {
  if (!fbUser || !fbUser.emailVerified || !fbUser.uid) {
    return false;
  }
  if (appUser.uid === fbUser.uid) {
    return true;
  }
  const fbEmail = (fbUser.email || '').trim().toLowerCase();
  const appEmail = (appUser.email || '').trim().toLowerCase();
  return Boolean(fbEmail && appEmail && fbEmail === appEmail);
}

export function normalizeFirestoreProfileFields(
  user: SafeSelfUser,
  firebaseEmail?: string | null,
): NormalizedFirestoreProfileFields {
  const rawEmail = (firebaseEmail || user.email || 'user@example.com').trim();
  const email = (rawEmail.length >= 3 ? rawEmail : 'user@example.com').slice(0, 160);

  const rawName = (user.displayName || '').trim().replace(/\s+/g, ' ');
  const displayName = (rawName.length >= 2 ? rawName : 'Chiến Binh').slice(0, 32);

  const rawTag = (user.playerTag || '').trim();
  const playerTag = (rawTag.length >= 4 ? rawTag : 'TT0000').slice(0, 20);

  const points = Number.isFinite(user.points)
    ? Math.max(0, Math.min(100_000_000, Math.floor(user.points)))
    : 0;
  const gems = Number.isFinite(user.gems)
    ? Math.max(0, Math.min(10_000_000, Math.floor(user.gems)))
    : 0;
  const soloWins = Number.isFinite(user.soloWins)
    ? Math.max(0, Math.min(1_000_000, Math.floor(user.soloWins)))
    : 0;
  const soloLosses = Number.isFinite(user.soloLosses)
    ? Math.max(0, Math.min(1_000_000, Math.floor(user.soloLosses)))
    : 0;

  const filteredWeapons = Array.isArray(user.unlockedWeapons)
    ? user.unlockedWeapons.filter((w): w is PlayerWeaponId => VALID_WEAPONS.has(w))
    : [];
  const unlockedWeapons: PlayerWeaponId[] = Array.from(
    new Set<PlayerWeaponId>(filteredWeapons.length > 0 ? filteredWeapons : ['sword']),
  ).slice(0, 10);

  const equippedWeapon: PlayerWeaponId =
    VALID_WEAPONS.has(user.equippedWeapon) && unlockedWeapons.includes(user.equippedWeapon)
      ? user.equippedWeapon
      : unlockedWeapons[0];

  const skins = Array.isArray(user.skins)
    ? Array.from(
        new Set(
          user.skins
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 48)),
        ),
      ).slice(0, 50)
    : ['ash_default'];

  const rawEquippedSkin = typeof user.equippedSkin === 'string' ? user.equippedSkin.trim() : '';
  const equippedSkin = (rawEquippedSkin.length >= 1 ? rawEquippedSkin : 'ash_default').slice(0, 48);

  return {
    email,
    displayName,
    playerTag,
    points,
    gems,
    unlockedWeapons,
    equippedWeapon,
    skins,
    equippedSkin,
    soloWins,
    soloLosses,
  };
}

export function buildUserCreatePayload<T>(
  uid: string,
  fields: NormalizedFirestoreProfileFields,
  timestampValue: T,
) {
  return {
    uid,
    email: fields.email,
    displayName: fields.displayName,
    playerTag: fields.playerTag,
    points: fields.points,
    gems: fields.gems,
    unlockedWeapons: fields.unlockedWeapons,
    equippedWeapon: fields.equippedWeapon,
    skins: fields.skins,
    equippedSkin: fields.equippedSkin,
    soloWins: fields.soloWins,
    soloLosses: fields.soloLosses,
    createdAt: timestampValue,
    updatedAt: timestampValue,
  };
}

export function buildUserUpdatePayload<T>(
  fields: NormalizedFirestoreProfileFields,
  timestampValue: T,
) {
  return {
    displayName: fields.displayName,
    points: fields.points,
    gems: fields.gems,
    unlockedWeapons: fields.unlockedWeapons,
    equippedWeapon: fields.equippedWeapon,
    skins: fields.skins,
    equippedSkin: fields.equippedSkin,
    soloWins: fields.soloWins,
    soloLosses: fields.soloLosses,
    updatedAt: timestampValue,
  };
}

export function buildPlayerCreatePayload<T>(
  uid: string,
  fields: NormalizedFirestoreProfileFields,
  timestampValue: T,
) {
  return {
    uid,
    displayName: fields.displayName,
    playerTag: fields.playerTag,
    equippedWeapon: fields.equippedWeapon,
    equippedSkin: fields.equippedSkin,
    soloWins: fields.soloWins,
    soloLosses: fields.soloLosses,
    updatedAt: timestampValue,
  };
}

export function buildPlayerUpdatePayload<T>(
  fields: NormalizedFirestoreProfileFields,
  timestampValue: T,
) {
  return {
    displayName: fields.displayName,
    equippedWeapon: fields.equippedWeapon,
    equippedSkin: fields.equippedSkin,
    soloWins: fields.soloWins,
    soloLosses: fields.soloLosses,
    updatedAt: timestampValue,
  };
}
