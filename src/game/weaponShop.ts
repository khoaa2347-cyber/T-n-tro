import type { PlayerWeaponId, WeaponSkinId } from './types';

export const SHOP_STORAGE_KEY = 'tan_tro_shop_v1';
export const GUEST_SHOP_STORAGE_KEY = 'tan_tro_shop_guest_v1';
export const USER_SHOP_STORAGE_PREFIX = 'tan_tro_shop_user_';

export function getShopStorageKey(uid?: string | null): string {
  const clean = typeof uid === 'string' ? uid.trim() : '';
  return clean ? `${USER_SHOP_STORAGE_PREFIX}${clean}` : GUEST_SHOP_STORAGE_KEY;
}

export const BOSS_GEM_MIN = 3;
export const BOSS_GEM_MAX = 5;
export const SOLO_WIN_GEM_MIN = 10;
export const SOLO_WIN_GEM_MAX = 25;
export const SKIN_GACHA_COST_GEMS = 50;
export const SKIN_DUPLICATE_REFUND_GEMS = 25;

export const BOW_MIN_DAMAGE = 25;
export const BOW_MAX_DAMAGE = 110;
export const BOW_MAX_CHARGE_SEC = 3.0;
export const BOW_MOVE_SPEED_MULTIPLIER = 1.2;
export const BOW_ARROW_SPEED = 29.0;

export interface WeaponDefinition {
  id: PlayerWeaponId;
  name: string;
  price: number;
  tagline: string;
  speedNote: string;
  damageNote: string;
  staminaNote: string;
  specialNote: string;
}

export const SPEAR_PRICE = 30000;

export const WEAPON_ORDER: PlayerWeaponId[] = [
  'sword',
  'dual_blades',
  'greathammer',
  'bow',
  'dagger',
  'spear',
];

export const WEAPON_CATALOG: Record<PlayerWeaponId, WeaponDefinition> = {
  sword: {
    id: 'sword',
    name: 'Trường Kiếm Thánh Điện',
    price: 0,
    tagline: 'Cân bằng công thủ · Kèm khiên đỡ và phản đòn',
    speedNote: 'Tốc độ chuẩn (1.0x)',
    damageNote: '28–58 Nhẹ · 62–68 Nặng · 58 Nhảy',
    staminaNote: '16 Nhẹ · 28 Nặng',
    specialNote: 'Đòn nặng xoay 360° chém ngang · Khiên đỡ & Phản đòn',
  },
  dual_blades: {
    id: 'dual_blades',
    name: 'Song Đao Huyết Vũ',
    price: 18000,
    tagline: 'Chém liên hoàn tốc độ cao bằng cả hai tay',
    speedNote: 'Tốc độ đánh nhanh gấp 1.6x',
    damageNote: '19–39 Nhẹ · 48–52 X-Chém · 36 Nhảy',
    staminaNote: '16–22 Nhẹ · 26–28 Nặng',
    specialNote: 'Đòn nặng lao tới chém hình chữ X lớn · Tầm 3/4 Kiếm',
  },
  greathammer: {
    id: 'greathammer',
    name: 'Búa Trảm Phán Quyết',
    price: 23000,
    tagline: 'Vũ khí hạng nặng nghiền nát giáp và phá thế',
    speedNote: 'Đánh chậm hơn Kiếm',
    damageNote: '40–84 Nhẹ · 86–96 Nặng · 98 Nhảy',
    staminaNote: 'Tốn gấp 2x năng lượng Kiếm',
    specialNote: 'Đòn nặng bổ búa uy lực · Phá tư thế cực cao',
  },
  bow: {
    id: 'bow',
    name: 'Cung Săn Cổ Thụ',
    price: 20000,
    tagline: 'Bắn tầm xa cơ động, giữ nút đánh để tụ lực',
    speedNote: 'Di chuyển +20% · Không có đòn nhảy',
    damageNote: '25–110 sát thương (giữ tối đa 3 giây)',
    staminaNote: '16 Bắn thường · x3 (48) Đòn nặng',
    specialNote: 'Đòn nặng: Nhảy lùi và bắn 3 mũi tên',
  },
  dagger: {
    id: 'dagger',
    name: 'Dao Găm Thích Khách',
    price: 26000,
    tagline: 'Ám sát sau lưng chí mạng · Né 3 lần tăng tốc cực hạn',
    speedNote: 'Nhanh bằng Song Đao (1.6x) · Né 3 lần buff x1.6 (3s)',
    damageNote: '17–36 Nhẹ · 42–46 Nặng · Sau lưng x1.5 / Choáng x2.5',
    staminaNote: 'Ít Stamina (13 Nhẹ · 22 Nặng · 0 khi chém địch choáng)',
    specialNote: 'Đòn nặng chém lướt qua địch · Địch choáng không tốn Stamina',
  },
  spear: {
    id: 'spear',
    name: 'Trường Thương Thánh Điện',
    price: SPEAR_PRICE,
    tagline: 'Tầm đâm xa linh hoạt · Kết liễu nhảy xoay bổ làm chậm 3s',
    speedNote: 'Đâm thẳng & Quật giáo liên hoàn (tầm xa)',
    damageNote: '28–48 Nhẹ · 32+48 Nặng 2 nhịp · 54 Nhảy',
    staminaNote: '16–22 Nhẹ · 30 Nặng (nhịp 2 miễn phí)',
    specialNote: 'Đòn nặng đâm trúng gây choáng 0.5s rồi nhảy bổ làm chậm 3s',
  },
};

export interface WeaponSkinDefinition {
  id: WeaponSkinId;
  weaponId: PlayerWeaponId;
  name: string;
  rarity: 'Hiếm' | 'Sử thi' | 'Huyền thoại' | 'Thần thoại';
  dropDenominator: number;
  rateLabel: string;
  description: string;
  accentHex: string;
}

export const WEAPON_SKIN_ORDER: WeaponSkinId[] = [
  'nature_bow',
  'gold_sword',
  'fire_sword',
  'heibai_dual',
  'lightning_dagger',
  'dancing_blade_of_ranah',
  'lion_greatbow',
  'great_stars',
  'dark_moon_greatsword',
  'black_steel_greathammer',
];

export const WEAPON_SKIN_CATALOG: Record<WeaponSkinId, WeaponSkinDefinition> = {
  gold_sword: {
    id: 'gold_sword',
    weaponId: 'sword',
    name: 'Kiếm Vàng',
    rarity: 'Sử thi',
    dropDenominator: 1000,
    rateLabel: '1/1000',
    description:
      'Lưỡi gươm mạ vàng lấp lánh, đường chém ánh sáng vàng rực rỡ. Chỉ làm đẹp, không cộng chỉ số.',
    accentHex: '#ffd84d',
  },
  fire_sword: {
    id: 'fire_sword',
    weaponId: 'sword',
    name: 'Kiếm Lửa',
    rarity: 'Huyền thoại',
    dropDenominator: 2000,
    rateLabel: '1/2000',
    description:
      'Lưỡi gươm bốc cháy ngọn lửa đỏ, đường chém họa tiết lửa cháy và bắn tia lửa khi đánh trúng địch. Chỉ làm đẹp.',
    accentHex: '#ff5124',
  },
  dark_moon_greatsword: {
    id: 'dark_moon_greatsword',
    weaponId: 'sword',
    name: 'Dark Moon Greatsword',
    rarity: 'Thần thoại',
    dropDenominator: 4000,
    rateLabel: '1/4000',
    description:
      'Đại kiếm tinh thể ánh trăng băng giá tỏa hào quang lạnh lẽo quanh thân kiếm và đường chém trăng băng. Chỉ làm đẹp, không cộng chỉ số.',
    accentHex: '#5ce8ff',
  },
  black_steel_greathammer: {
    id: 'black_steel_greathammer',
    weaponId: 'greathammer',
    name: 'Black Steel Greathammer',
    rarity: 'Thần thoại',
    dropDenominator: 5000,
    rateLabel: '1/5000',
    description:
      'Đầu búa thép đen đồ sộ khảm hoa văn vàng của Hiệp sĩ Đen; đánh trúng kẻ địch kích hoạt vụ nổ hiệu ứng sáng đen uy lực. Chỉ làm đẹp.',
    accentHex: '#eab348',
  },
  great_stars: {
    id: 'great_stars',
    weaponId: 'greathammer',
    name: 'Great Stars',
    rarity: 'Huyền thoại',
    dropDenominator: 3000,
    rateLabel: '1/3000',
    description:
      'Chùy gai rỉ máu ghép từ ba khối cầu sao sắt đẫm máu; đánh trúng kẻ địch tạo hiệu ứng máu đỏ sáng văng ra dữ dội. Chỉ làm đẹp.',
    accentHex: '#e62e35',
  },
  nature_bow: {
    id: 'nature_bow',
    weaponId: 'bow',
    name: 'Nhiên Cung',
    rarity: 'Hiếm',
    dropDenominator: 500,
    rateLabel: '1/500',
    description:
      'Cung thiên nhiên xanh ngọc, mỗi mũi tên bay để lại hiệu ứng những chiếc lá rơi. Chỉ làm đẹp, không cộng chỉ số.',
    accentHex: '#6be36b',
  },
  lion_greatbow: {
    id: 'lion_greatbow',
    weaponId: 'bow',
    name: 'Lion Greatbow',
    rarity: 'Huyền thoại',
    dropDenominator: 1500,
    rateLabel: '1/1500',
    description:
      'Đại cung sư tử đen khảm vàng; đường đạn màu vàng đen và giữ tụ lực càng lâu thì vệt đường đạn càng đen đậm hơn. Chỉ làm đẹp.',
    accentHex: '#f5b82e',
  },
  lightning_dagger: {
    id: 'lightning_dagger',
    weaponId: 'dagger',
    name: 'Dao Găm Sấm Sét',
    rarity: 'Thần thoại',
    dropDenominator: 10000,
    rateLabel: '1/10000',
    description:
      'Lưỡi dao hình tia sét tích điện lóe sáng, chém sẹt tia sét và giáng sấm sét đánh xuống khi đâm sau lưng. Chỉ làm đẹp.',
    accentHex: '#5ce1ff',
  },
  heibai_dual: {
    id: 'heibai_dual',
    weaponId: 'dual_blades',
    name: 'Hắc Bạch Vô Thường',
    rarity: 'Thần thoại',
    dropDenominator: 7000,
    rateLabel: '1/7000',
    description:
      'Một kiếm đen và một kiếm trắng khuyết; đường chém quả cầu Âm Dương, đánh trúng tạo làn khói đen hoặc trắng tương ứng. Chỉ làm đẹp.',
    accentHex: '#e2e8f0',
  },
  dancing_blade_of_ranah: {
    id: 'dancing_blade_of_ranah',
    weaponId: 'dual_blades',
    name: 'Dancing Blade of Ranah',
    rarity: 'Sử thi',
    dropDenominator: 1000,
    rateLabel: '1/1000',
    description:
      'Song đao vũ điệu quấn lụa đỏ sẫm và chạm vàng tinh xảo, đường chém hiệu ứng màu đỏ hồng đậm rực rỡ. Chỉ làm đẹp, không cộng chỉ số.',
    accentHex: '#f0296c',
  },
};

export interface SkinDefinition {
  id: string;
  name: string;
  rarity: 'Mặc định' | 'Sử thi' | 'Huyền thoại';
  description: string;
  status: 'owned' | 'coming_soon';
}

export const UPCOMING_SKINS: SkinDefinition[] = [
  {
    id: 'ash_default',
    name: 'Tro Tàn Khởi Nguyên',
    rarity: 'Mặc định',
    description: 'Chiến giáp hiệp sĩ Thánh Điện nguyên bản.',
    status: 'owned',
  },
  {
    id: 'blood_moon_ash',
    name: 'Huyết Nguyệt Tu La',
    rarity: 'Sử thi',
    description: 'Áo giáp nhuộm ánh trăng đỏ rực của Lò Rèn Hỗn Mang.',
    status: 'coming_soon',
  },
  {
    id: 'obsidian_frost',
    name: 'Hắc Băng Vệ Thần',
    rarity: 'Sử thi',
    description: 'Giáp tinh thể băng giá từ Hầm Mộ Chương II.',
    status: 'coming_soon',
  },
  {
    id: 'silent_phantom',
    name: 'Ảnh Hồn Thầm Lặng',
    rarity: 'Huyền thoại',
    description: 'Trang phục thích khách ẩn mình trong sương đêm Chương VI.',
    status: 'coming_soon',
  },
  {
    id: 'sanctum_sovereign',
    name: 'Thánh Hoàng Tro Tàn',
    rarity: 'Huyền thoại',
    description: 'Hoàng giáp mạ vàng dành cho bá chủ đấu trường Solo 1vs1.',
    status: 'coming_soon',
  },
];

export interface ShopProfile {
  points: number;
  gems: number;
  unlockedWeapons: PlayerWeaponId[];
  equippedWeapon: PlayerWeaponId;
  skins: string[];
  equippedSkin: string;
  equippedWeaponSkins: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
}

export function createDefaultShopProfile(): ShopProfile {
  return {
    points: 0,
    gems: 0,
    unlockedWeapons: ['sword'],
    equippedWeapon: 'sword',
    skins: ['ash_default'],
    equippedSkin: 'ash_default',
    equippedWeaponSkins: {},
  };
}

function isWeaponId(val: unknown): val is PlayerWeaponId {
  return (
    val === 'sword' ||
    val === 'dual_blades' ||
    val === 'greathammer' ||
    val === 'bow' ||
    val === 'dagger' ||
    val === 'spear'
  );
}

export function isWeaponSkinId(val: unknown): val is WeaponSkinId {
  return (
    val === 'gold_sword' ||
    val === 'fire_sword' ||
    val === 'nature_bow' ||
    val === 'lightning_dagger' ||
    val === 'heibai_dual' ||
    val === 'dark_moon_greatsword' ||
    val === 'black_steel_greathammer' ||
    val === 'great_stars' ||
    val === 'dancing_blade_of_ranah' ||
    val === 'lion_greatbow'
  );
}

export function sanitizeShopProfile(raw: unknown): ShopProfile {
  const def = createDefaultShopProfile();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const rawPoints = Number(obj.points);
  const points =
    Number.isFinite(rawPoints) && rawPoints > 0 ? Math.floor(rawPoints) : 0;

  const rawGems = Number(obj.gems);
  const gems =
    Number.isFinite(rawGems) && rawGems > 0 ? Math.floor(rawGems) : 0;

  const unlockedSet = new Set<PlayerWeaponId>(['sword']);
  if (Array.isArray(obj.unlockedWeapons)) {
    for (const item of obj.unlockedWeapons) {
      if (isWeaponId(item)) {
        unlockedSet.add(item);
      }
    }
  }
  const unlockedWeapons = WEAPON_ORDER.filter((id) => unlockedSet.has(id));

  const equippedWeapon =
    isWeaponId(obj.equippedWeapon) && unlockedSet.has(obj.equippedWeapon)
      ? obj.equippedWeapon
      : 'sword';

  const skinSet = new Set<string>(['ash_default']);
  if (Array.isArray(obj.skins)) {
    for (const s of obj.skins) {
      if (typeof s === 'string' && s.trim().length > 0 && s.trim().length <= 48) {
        skinSet.add(s.trim());
      }
    }
  }
  const skins = Array.from(skinSet).slice(0, 50);

  const equippedWeaponSkins: Partial<Record<PlayerWeaponId, WeaponSkinId>> = {};
  if (obj.equippedWeaponSkins && typeof obj.equippedWeaponSkins === 'object') {
    const rawMap = obj.equippedWeaponSkins as Record<string, unknown>;
    for (const wId of WEAPON_ORDER) {
      const candidate = rawMap[wId];
      if (
        isWeaponSkinId(candidate) &&
        skinSet.has(candidate) &&
        WEAPON_SKIN_CATALOG[candidate].weaponId === wId
      ) {
        equippedWeaponSkins[wId] = candidate;
      }
    }
  }

  // Backward compatibility if equippedSkin holds a valid weapon skin
  if (
    isWeaponSkinId(obj.equippedSkin) &&
    skinSet.has(obj.equippedSkin) &&
    !equippedWeaponSkins[WEAPON_SKIN_CATALOG[obj.equippedSkin].weaponId]
  ) {
    equippedWeaponSkins[WEAPON_SKIN_CATALOG[obj.equippedSkin].weaponId] =
      obj.equippedSkin;
  }

  const activeWeaponSkin = equippedWeaponSkins[equippedWeapon];
  const equippedSkin =
    activeWeaponSkin ??
    (typeof obj.equippedSkin === 'string' && skinSet.has(obj.equippedSkin)
      ? obj.equippedSkin
      : 'ash_default');

  return {
    points,
    gems,
    unlockedWeapons,
    equippedWeapon,
    skins,
    equippedSkin,
    equippedWeaponSkins,
  };
}

export function getEquippedSkinForWeapon(
  profile: Pick<ShopProfile, 'skins' | 'equippedWeaponSkins'>,
  weaponId: PlayerWeaponId,
): WeaponSkinId | null {
  const skinId = profile.equippedWeaponSkins?.[weaponId];
  if (
    skinId &&
    isWeaponSkinId(skinId) &&
    profile.skins.includes(skinId) &&
    WEAPON_SKIN_CATALOG[skinId].weaponId === weaponId
  ) {
    return skinId;
  }
  return null;
}

export function loadShopProfile(uid?: string | null): ShopProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultShopProfile();
    }
    const key = getShopStorageKey(uid);
    const raw = window.localStorage.getItem(key);
    if (raw) {
      return sanitizeShopProfile(JSON.parse(raw));
    }
    // One-time migration from legacy un-scoped key for Guest only; remove legacy key so it never bleeds into accounts
    if (!uid) {
      const legacy = window.localStorage.getItem(SHOP_STORAGE_KEY);
      if (legacy) {
        const sanitized = sanitizeShopProfile(JSON.parse(legacy));
        window.localStorage.setItem(key, JSON.stringify(sanitized));
        window.localStorage.removeItem(SHOP_STORAGE_KEY);
        return sanitized;
      }
    }
    return createDefaultShopProfile();
  } catch {
    return createDefaultShopProfile();
  }
}

export function saveShopProfile(profile: ShopProfile, uid?: string | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const key = getShopStorageKey(uid);
    window.localStorage.setItem(
      key,
      JSON.stringify(sanitizeShopProfile(profile)),
    );
  } catch {
    // Ignore storage errors inside restricted contexts
  }
}

export function addPointsToShopProfile(
  profile: ShopProfile,
  delta: number,
): ShopProfile {
  const add = Number.isFinite(delta) ? Math.max(0, Math.floor(delta)) : 0;
  return {
    ...profile,
    points: profile.points + add,
  };
}

export function purchaseWeaponInProfile(
  profile: ShopProfile,
  weaponId: PlayerWeaponId,
): {
  profile: ShopProfile;
  ok: boolean;
  reason?: 'already_owned' | 'insufficient_points';
} {
  if (profile.unlockedWeapons.includes(weaponId)) {
    const activeSkin = getEquippedSkinForWeapon(profile, weaponId);
    return {
      profile: {
        ...profile,
        equippedWeapon: weaponId,
        equippedSkin: activeSkin ?? 'ash_default',
      },
      ok: false,
      reason: 'already_owned',
    };
  }
  const price = WEAPON_CATALOG[weaponId].price;
  if (profile.points < price) {
    return {
      profile,
      ok: false,
      reason: 'insufficient_points',
    };
  }
  const unlockedSet = new Set<PlayerWeaponId>([
    ...profile.unlockedWeapons,
    weaponId,
  ]);
  const activeSkin = getEquippedSkinForWeapon(profile, weaponId);
  return {
    ok: true,
    profile: {
      ...profile,
      points: profile.points - price,
      unlockedWeapons: WEAPON_ORDER.filter((id) => unlockedSet.has(id)),
      equippedWeapon: weaponId,
      equippedSkin: activeSkin ?? 'ash_default',
    },
  };
}

export function equipWeaponInProfile(
  profile: ShopProfile,
  weaponId: PlayerWeaponId,
): { profile: ShopProfile; ok: boolean } {
  if (!profile.unlockedWeapons.includes(weaponId)) {
    return { profile, ok: false };
  }
  const activeSkin = getEquippedSkinForWeapon(profile, weaponId);
  return {
    profile: {
      ...profile,
      equippedWeapon: weaponId,
      equippedSkin: activeSkin ?? 'ash_default',
    },
    ok: true,
  };
}

export function equipWeaponSkinInProfile(
  profile: ShopProfile,
  weaponId: PlayerWeaponId,
  skinId: WeaponSkinId | null,
): {
  profile: ShopProfile;
  ok: boolean;
  reason?: 'not_owned' | 'weapon_mismatch';
} {
  if (skinId === null) {
    const nextMap = { ...profile.equippedWeaponSkins };
    delete nextMap[weaponId];
    return {
      ok: true,
      profile: {
        ...profile,
        equippedWeaponSkins: nextMap,
        equippedSkin:
          profile.equippedWeapon === weaponId ? 'ash_default' : profile.equippedSkin,
      },
    };
  }

  const def = WEAPON_SKIN_CATALOG[skinId];
  if (!def || def.weaponId !== weaponId) {
    return { profile, ok: false, reason: 'weapon_mismatch' };
  }
  if (!profile.skins.includes(skinId)) {
    return { profile, ok: false, reason: 'not_owned' };
  }

  const nextMap: Partial<Record<PlayerWeaponId, WeaponSkinId>> = {
    ...profile.equippedWeaponSkins,
    [weaponId]: skinId,
  };
  return {
    ok: true,
    profile: {
      ...profile,
      equippedWeaponSkins: nextMap,
      equippedSkin:
        profile.equippedWeapon === weaponId ? skinId : profile.equippedSkin,
    },
  };
}

export interface SkinGachaResult {
  ok: boolean;
  reason?: 'insufficient_gems';
  wonSkin: WeaponSkinDefinition | null;
  isDuplicate: boolean;
  refundedGems: number;
  profile: ShopProfile;
}

export function rollWeaponSkinGacha(
  profile: ShopProfile,
  rand = Math.random(),
): SkinGachaResult {
  if (profile.gems < SKIN_GACHA_COST_GEMS) {
    return {
      ok: false,
      reason: 'insufficient_gems',
      wonSkin: null,
      isDuplicate: false,
      refundedGems: 0,
      profile,
    };
  }

  const r = Math.max(0, Math.min(0.999999999, Number.isFinite(rand) ? rand : 0.99));
  let cursor = 0;
  let wonSkin: WeaponSkinDefinition | null = null;
  for (const skinId of WEAPON_SKIN_ORDER) {
    const def = WEAPON_SKIN_CATALOG[skinId];
    cursor += 1 / def.dropDenominator;
    if (r < cursor) {
      wonSkin = def;
      break;
    }
  }

  const remainingGems = profile.gems - SKIN_GACHA_COST_GEMS;
  if (!wonSkin) {
    return {
      ok: true,
      wonSkin: null,
      isDuplicate: false,
      refundedGems: 0,
      profile: {
        ...profile,
        gems: remainingGems,
      },
    };
  }

  const alreadyOwned = profile.skins.includes(wonSkin.id);
  const refundedGems = alreadyOwned ? SKIN_DUPLICATE_REFUND_GEMS : 0;
  const nextSkins = alreadyOwned
    ? profile.skins
    : [...profile.skins, wonSkin.id].slice(0, 50);

  const nextMap = { ...profile.equippedWeaponSkins };
  if (!nextMap[wonSkin.weaponId]) {
    nextMap[wonSkin.weaponId] = wonSkin.id;
  }

  const nextProfile: ShopProfile = {
    ...profile,
    gems: remainingGems + refundedGems,
    skins: nextSkins,
    equippedWeaponSkins: nextMap,
    equippedSkin:
      nextMap[profile.equippedWeapon] ?? profile.equippedSkin ?? 'ash_default',
  };

  return {
    ok: true,
    wonSkin,
    isDuplicate: alreadyOwned,
    refundedGems,
    profile: nextProfile,
  };
}

/**
 * Pure helper mapping Dual Blades attack steps to Hắc Kiếm (right hand = 'black'),
 * Bạch Kiếm Khuyết (left hand = 'white'), or dual finishers ('both').
 */
export function getDualBladeHandForAction(
  action: string,
): 'black' | 'white' | 'both' {
  if (action === 'light_2' || action === 'light_4' || action === 'heavy_2') {
    return 'white';
  }
  if (action === 'light_6' || action === 'jump_slam') {
    return 'both';
  }
  return 'black';
}

export function addGemsToShopProfile(
  profile: ShopProfile,
  delta: number,
): ShopProfile {
  const add = Number.isFinite(delta) ? Math.max(0, Math.floor(delta)) : 0;
  return {
    ...profile,
    gems: profile.gems + add,
  };
}

export function rollBossGemReward(rand = Math.random()): number {
  const r = Math.max(0, Math.min(0.999999, rand));
  return BOSS_GEM_MIN + Math.floor(r * (BOSS_GEM_MAX - BOSS_GEM_MIN + 1));
}

export function rollSoloWinGemReward(rand = Math.random()): number {
  const r = Math.max(0, Math.min(0.999999, rand));
  return (
    SOLO_WIN_GEM_MIN + Math.floor(r * (SOLO_WIN_GEM_MAX - SOLO_WIN_GEM_MIN + 1))
  );
}

export function computeBowChargeDamage(heldSeconds: number): number {
  const ratio = Math.max(0, Math.min(1, heldSeconds / BOW_MAX_CHARGE_SEC));
  return Math.round(BOW_MIN_DAMAGE + ratio * (BOW_MAX_DAMAGE - BOW_MIN_DAMAGE));
}

export interface LionGreatbowTrailStyle {
  chargeRatio: number;
  blackRatio: number;
  goldRatio: number;
  goldColor: { r: number; g: number; b: number };
  darkColor: { r: number; g: number; b: number };
  goldParticleCount: number;
  blackParticleCount: number;
  blackSmokeCount: number;
  arrowTipHex: number;
  arrowEmissiveHex: number;
  arrowEmissiveIntensity: number;
}

/**
 * Computes yellow-black projectile trail coloration for Lion Greatbow:
 * low charge emits bright golden-yellow with faint dark flecks; holding charge longer
 * progressively darkens the trail into dense obsidian-black threaded with dark gold.
 */
export function computeLionGreatbowTrailStyle(
  rawChargeRatio: number,
): LionGreatbowTrailStyle {
  const chargeRatio = Math.max(
    0,
    Math.min(1, Number.isFinite(rawChargeRatio) ? rawChargeRatio : 0),
  );
  const blackRatio = 0.22 + chargeRatio * 0.72; // 0.22 -> 0.94
  const goldRatio = 1 - blackRatio * 0.65;
  return {
    chargeRatio,
    blackRatio,
    goldRatio,
    goldColor: {
      r: 1.0 - chargeRatio * 0.14,
      g: 0.84 - chargeRatio * 0.3,
      b: 0.18 - chargeRatio * 0.12,
    },
    darkColor: {
      r: 0.16 - chargeRatio * 0.12,
      g: 0.12 - chargeRatio * 0.09,
      b: 0.04,
    },
    goldParticleCount: chargeRatio >= 0.65 ? 2 : 1,
    blackParticleCount: 1 + Math.round(chargeRatio * 3),
    blackSmokeCount: chargeRatio >= 0.45 ? (chargeRatio >= 0.85 ? 2 : 1) : 0,
    arrowTipHex: chargeRatio >= 0.65 ? 0x1a150c : chargeRatio >= 0.3 ? 0x735212 : 0xf7c53b,
    arrowEmissiveHex: chargeRatio >= 0.65 ? 0x8f5b08 : 0xffbe24,
    arrowEmissiveIntensity: 2.1 - chargeRatio * 0.75,
  };
}

export type CombatRunMode = 'play' | 'solo' | 'skin_test';

/**
 * Resolves which weapon and cosmetic skin are active for a given mode.
 * Unowned skins can ONLY be applied when mode === 'skin_test', and never bleed
 * into Campaign Play ('play') or Online Solo 1vs1 ('solo').
 */
export function resolveCombatLoadout(params: {
  mode: CombatRunMode;
  realProfile: Pick<ShopProfile, 'equippedWeapon' | 'skins' | 'equippedWeaponSkins'>;
  testSkinId?: WeaponSkinId | null;
  soloWeapon?: PlayerWeaponId | null;
  soloSkinId?: WeaponSkinId | null;
}): {
  weaponId: PlayerWeaponId;
  skinId: WeaponSkinId | null;
  isSkinTest: boolean;
} {
  if (params.mode === 'skin_test' && params.testSkinId && isWeaponSkinId(params.testSkinId)) {
    const def = WEAPON_SKIN_CATALOG[params.testSkinId];
    return {
      weaponId: def.weaponId,
      skinId: def.id,
      isSkinTest: true,
    };
  }

  if (params.mode === 'solo') {
    const weaponId = params.soloWeapon ?? params.realProfile.equippedWeapon;
    if (params.soloSkinId === null) {
      return { weaponId, skinId: null, isSkinTest: false };
    }
    if (
      params.soloSkinId &&
      isWeaponSkinId(params.soloSkinId) &&
      WEAPON_SKIN_CATALOG[params.soloSkinId].weaponId === weaponId
    ) {
      return {
        weaponId,
        skinId: params.soloSkinId,
        isSkinTest: false,
      };
    }
    return {
      weaponId,
      skinId: getEquippedSkinForWeapon(params.realProfile, weaponId),
      isSkinTest: false,
    };
  }

  return {
    weaponId: params.realProfile.equippedWeapon,
    skinId: getEquippedSkinForWeapon(params.realProfile, params.realProfile.equippedWeapon),
    isSkinTest: false,
  };
}

