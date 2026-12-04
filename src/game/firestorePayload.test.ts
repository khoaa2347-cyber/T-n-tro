import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlayerCreatePayload,
  buildPlayerUpdatePayload,
  buildUserCreatePayload,
  buildUserUpdatePayload,
  normalizeFirestoreProfileFields,
  shouldSyncUserToFirebase,
} from './firestorePayload';
import type { SafeSelfUser } from '../services/apiClient';

function makeUser(overrides: Partial<SafeSelfUser> = {}): SafeSelfUser {
  return {
    uid: 'k2ciDmlGMXRRc5vRr1IU4E5JkOR2',
    email: 'khoaa2347@gmail.com',
    displayName: 'Khoa',
    playerTag: 'TT1024',
    emailVerified: true,
    points: 1200,
    gems: 55,
    unlockedWeapons: ['sword', 'bow'],
    equippedWeapon: 'bow',
    skins: ['ash_default', 'nature_bow'],
    equippedSkin: 'ash_default',
    equippedWeaponSkins: { bow: 'nature_bow' },
    soloWins: 3,
    soloLosses: 1,
    ...overrides,
  };
}

test('shouldSyncUserToFirebase enforces verified user and prevents cross-account overwrite', () => {
  const googleUser = makeUser();
  assert.equal(
    shouldSyncUserToFirebase(
      { uid: 'k2ciDmlGMXRRc5vRr1IU4E5JkOR2', email: 'khoaa2347@gmail.com', emailVerified: true },
      googleUser,
    ),
    true,
  );
  // Same email (case-insensitive) linking OTP account -> Google allowed
  assert.equal(
    shouldSyncUserToFirebase(
      { uid: 'k2ciDmlGMXRRc5vRr1IU4E5JkOR2', email: 'KhoaA2347@gmail.com', emailVerified: true },
      makeUser({ uid: 'u_local123', email: 'khoaa2347@gmail.com' }),
    ),
    true,
  );
  // Different email account while stale Google session exists -> blocked
  assert.equal(
    shouldSyncUserToFirebase(
      { uid: 'k2ciDmlGMXRRc5vRr1IU4E5JkOR2', email: 'khoaa2347@gmail.com', emailVerified: true },
      makeUser({ uid: 'u_other999', email: 'other@example.com' }),
    ),
    false,
  );
  // Unverified Firebase user -> blocked
  assert.equal(
    shouldSyncUserToFirebase(
      { uid: 'k2ciDmlGMXRRc5vRr1IU4E5JkOR2', email: 'khoaa2347@gmail.com', emailVerified: false },
      googleUser,
    ),
    false,
  );
});

test('buildUserCreatePayload and buildUserUpdatePayload match exact firestore.rules allowlists', () => {
  const user = makeUser({
    displayName: '  A  ',
    playerTag: 'X',
    points: -50.8,
    gems: 999999999,
    unlockedWeapons: [],
    equippedWeapon: 'bow',
    equippedSkin: '',
  });
  const norm = normalizeFirestoreProfileFields(user, 'khoaa2347@gmail.com');
  assert.equal(norm.displayName, 'Chiến Binh');
  assert.equal(norm.playerTag, 'TT0000');
  assert.equal(norm.points, 0);
  assert.equal(norm.gems, 10_000_000);
  assert.deepEqual(norm.unlockedWeapons, ['sword']);
  assert.equal(norm.equippedWeapon, 'sword');
  assert.equal(norm.equippedSkin, 'ash_default');

  const createDoc = buildUserCreatePayload('fb_123', norm, 'TS');
  assert.deepEqual(Object.keys(createDoc).sort(), [
    'createdAt',
    'displayName',
    'email',
    'equippedSkin',
    'equippedWeapon',
    'gems',
    'playerTag',
    'points',
    'skins',
    'soloLosses',
    'soloWins',
    'uid',
    'unlockedWeapons',
    'updatedAt',
  ]);

  const updateDoc = buildUserUpdatePayload(norm, 'TS');
  assert.deepEqual(Object.keys(updateDoc).sort(), [
    'displayName',
    'equippedSkin',
    'equippedWeapon',
    'gems',
    'points',
    'skins',
    'soloLosses',
    'soloWins',
    'unlockedWeapons',
    'updatedAt',
  ]);

  const playerCreate = buildPlayerCreatePayload('fb_123', norm, 'TS');
  assert.deepEqual(Object.keys(playerCreate).sort(), [
    'displayName',
    'equippedSkin',
    'equippedWeapon',
    'playerTag',
    'soloLosses',
    'soloWins',
    'uid',
    'updatedAt',
  ]);

  const playerUpdate = buildPlayerUpdatePayload(norm, 'TS');
  assert.deepEqual(Object.keys(playerUpdate).sort(), [
    'displayName',
    'equippedSkin',
    'equippedWeapon',
    'soloLosses',
    'soloWins',
    'updatedAt',
  ]);
});
