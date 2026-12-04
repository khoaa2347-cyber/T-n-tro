import {
  CAMPAIGN_CHAPTERS,
  createEnemyForWave,
  ENEMY_ATTACK_SPECS,
} from './combatLogic';
import type { EnemyArchetype, EnemyAttackType } from './types';
import { BOSS_GEM_MAX, BOSS_GEM_MIN } from './weaponShop';

export interface BestiaryLootItem {
  label: string;
  amount: string;
  rarity: 'ash' | 'gem' | 'recovery' | 'milestone';
}

export interface BestiaryBossDefinition {
  archetype: EnemyArchetype;
  name: string;
  subtitle: string;
  kind: 'boss' | 'miniboss';
  chapterIndex: number;
  chapterTitle: string;
  stageTitle: string;
  hp: number;
  poise: number;
  damageRange: string;
  shielded: boolean;
  evasionChance: number;
  lore: string;
  tacticTip: string;
  traits: string[];
  lootDrops: BestiaryLootItem[];
}

export interface BestiaryEntryProgress {
  encountered: boolean;
  encounters: number;
  defeated: number;
  firstEncounteredAt: number;
  lastEncounteredAt: number;
}

export type BestiaryProgressMap = Partial<
  Record<EnemyArchetype, BestiaryEntryProgress>
>;

export interface BestiaryEntryViewModel {
  definition: BestiaryBossDefinition;
  encountered: boolean;
  encounters: number;
  defeated: number;
  firstEncounteredAt: number | null;
  lastEncounteredAt: number | null;
  stats: {
    hp: number;
    poise: number;
    damageRange: string;
    shielded: boolean;
    evasionChance: number;
  } | null;
  lore: string | null;
  tacticTip: string | null;
  traits: string[];
  lootDrops: BestiaryLootItem[];
}

interface BossNarrativeMeta {
  lore: string;
  tacticTip: string;
  traits: string[];
  attackPool: EnemyAttackType[];
  extraLoot?: BestiaryLootItem[];
}

const BOSS_NARRATIVE_META: Partial<Record<EnemyArchetype, BossNarrativeMeta>> = {
  miniboss_iron_warden: {
    lore: 'Cai ngục mặc giáp sắt rèn từ tro cốt tù nhân, canh giữ hành lang dẫn vào sâu thánh điện.',
    tacticTip: 'Giữ khiên rất chắc trước đòn chém thường — hãy dùng Đòn Nặng (K/Chuột phải) hoặc chờ cú bổ rìu để Phản Đòn (Shift/L).',
    traits: ['Khiên thiết giáp chắn đòn nhẹ', 'Cú bổ chẻ đất tạo sóng chấn động'],
    attackPool: ['overhead_slam', 'shield_bash', 'slash_combo'],
  },
  miniboss_cinder_witch: {
    lore: 'Nữ tu sa ngã tôn thờ ngọn lửa tàn, điều khiển những quả cầu tro cháy rực từ khoảng cách xa.',
    tacticTip: 'Áp sát liên tục và né ngang khi ả giơ trượng; lượng Tư Thế (Poise) của ả khá dễ vỡ khi dính chuỗi đánh dồn.',
    traits: ['Giữ khoảng cách & phóng Cầu Lửa Tro', 'Phản đòn cận chiến khi bị áp sát'],
    attackPool: ['ember_orb', 'slash_combo'],
  },
  boss_malakor: {
    lore: 'Vệ thần cổ đại từng bảo hộ Thánh Điện Tro Tàn. Sau khi ngọn lửa thánh lụi tắt, Malakor trở thành bức tượng sống không khoan nhượng.',
    tacticTip: 'Chú ý cú nhảy bổ từ trên cao gây choáng; ở Giai đoạn 2 (< 55% HP), hãy sẵn sàng nhấp nhanh QTE Đọ Kiếm để phản công!',
    traits: [
      'Giai đoạn 2 kích hoạt Đọ Kiếm QTE',
      'Nhảy bổ từ không trung & Quét kiếm diện rộng',
      'Combo 3 nhát chém liên hoàn tốc độ cao',
    ],
    attackPool: ['boss_cleave', 'malakor_triple_combo', 'malakor_sky_leap_stun', 'boss_ember_nova'],
  },
  miniboss_frost_duelist: {
    lore: 'Kiếm sĩ bị đóng băng trong hầm mộ suốt hàng thế kỷ, vẫn giữ nguyên kỹ thuật song kiếm sắc lạnh như dao cạo.',
    tacticTip: 'Chuỗi chém lướt rất nhanh nhưng tất cả các nhát đâm thẳng đều có thể Phản Đòn chuẩn nhịp.',
    traits: ['Song kiếm băng tốc độ cao', 'Áp sát nhanh bằng đòn đâm lướt'],
    attackPool: ['twin_flurry', 'lunge_thrust'],
  },
  miniboss_crimson_reaper: {
    lore: 'Đao phủ giữ tháp chuông huyết nguyệt, vung lưỡi hái khổng lồ cắt ngang tầm đánh rộng bất ngờ.',
    tacticTip: 'Không nên lùi thẳng ra sau vì tầm lưỡi hái rất dài — hãy né cuộn chéo vào sát bên hông để phản kích.',
    traits: ['Lưỡi hái quét vòng cung cực rộng', 'Sát thương phá Tư Thế cao'],
    attackPool: ['scythe_reap', 'overhead_slam'],
  },
  boss_veldris: {
    lore: 'Nữ Hoàng Băng Huyết ngự trị trung tâm hầm mộ đóng băng. Mỗi bước lướt của bà để lại những mảnh băng sắc bén chết người.',
    tacticTip: 'Cảnh giác đòn lùi lại quét lưỡi hái và loạt băng đạn. Lợi dụng lúc mặt băng trơn trượt để giữ Tư Thế phòng thủ thay vì lăn quá sớm.',
    traits: [
      'Giai đoạn 2 kích hoạt Đọ Kiếm QTE & Mưa Băng',
      'Lướt chém tốc độ cao + Giật lùi quét hái',
      'Phóng chuỗi mảnh băng tầm xa',
    ],
    attackPool: ['veldris_dash_slash', 'veldris_backstep_sweep', 'frost_barrage', 'scythe_reap'],
  },
  miniboss_magma_colossus: {
    lore: 'Khối đá bazan sống được thổi hồn bởi dung nham sôi sục dưới đáy Lò Rèn Hỗn Mang.',
    tacticTip: 'Đòn đập chùy gây sóng lửa diện rộng không thể đỡ hoàn toàn; hãy nhảy hoặc lăn ra khỏi vòng đỏ dưới chân.',
    traits: ['Đập chùy dung nham AOE cực mạnh', 'Kháng choáng cao'],
    attackPool: ['mace_crush', 'ground_eruption'],
  },
  miniboss_void_paladin: {
    lore: 'Kỵ sĩ sa vào hư vô khi tìm kiếm ngọn lửa vĩnh cửu, mang trên mình tấm khiên hấp thụ ánh sáng.',
    tacticTip: 'Kiên nhẫn dụ đòn đâm thương dài để Phản Đòn hoặc vòng ra sau lưng phá thế khiên.',
    traits: ['Khiên Hư Không chắn đòn trực diện', 'Thương đâm tầm xa tốc độ cao'],
    attackPool: ['spear_skewer', 'shield_bash', 'slash_combo'],
  },
  boss_kaelgor: {
    lore: 'Chúa Tể Lò Rèn — kẻ chế tác những thanh thánh kiếm thuở sơ khai, nay điên loạn giữa biển dung nham trên đảo đá bazan.',
    tacticTip: 'Tránh bị tóm ở cự ly gần (nhấp nhanh QTE để thoát nếu bị tóm) và lăn khỏi rìa đất nứt khi Kaelgor giơ búa gọi nham thạch.',
    traits: [
      'Cú Tóm Ném Dung Nham (QTE vùng vẫy)',
      'Phun trào nham thạch mặt đất AOE',
      'Giai đoạn 2 tăng tốc độ và Đọ Kiếm QTE',
    ],
    attackPool: ['boss_slam', 'kaelgor_grab_throw', 'kaelgor_magma_eruption', 'boss_whirlwind'],
  },
  miniboss_thorn_ranger: {
    lore: 'Thợ săn tinh nhuệ của khu rừng bị nguyền, bắn ra từng chùm mũi tên tẩm gai độc.',
    tacticTip: 'Giữ khiên hoặc dùng né ngang liên tục khi áp sát; đừng đứng yên giữa khoảng trống.',
    traits: ['Bắn quạt 3 mũi tên liên hoàn', 'Tự động lùi giữ cự ly'],
    attackPool: ['arrow_fan', 'rapid_arrow'],
  },
  miniboss_ancient_treant: {
    lore: 'Cổ thụ hộ vệ lâu đời nhất rừng thẳm, rễ cây thấm đẫm máu của những chiến binh lạc lối.',
    tacticTip: 'Chuyển động chậm nhưng rễ cây trồi lên quanh thân rất nguy hiểm — đánh 2-3 nhát rồi tách ra ngay.',
    traits: ['Triệu hồi rễ gai trồi mặt đất AOE', 'Lượng Sinh Lực dồi dào'],
    attackPool: ['ground_eruption', 'mace_crush'],
  },
  boss_sylvarok: {
    lore: 'Chúa Tể Rừng Thẳm kết hợp sức mạnh thú dữ hoang dại và tài thiện xạ chết chóc dưới tán rừng cổ thụ.',
    tacticTip: 'Khi Sylvarok bật lùi bắn tên nặng, hãy giơ khiên Đỡ đúng nhịp (Parry) để chặn hoàn toàn sát thương xuyên phá!',
    traits: [
      'Bật lùi bắn Đại Tiễn Phá Giáp',
      'Chuỗi vồ săn mồi tốc độ cao',
      'Giai đoạn 2 liên hoàn rễ cây & Đọ Kiếm QTE',
    ],
    attackPool: ['sylvarok_backflip_heavy_arrow', 'sylvarok_predator_blitz', 'ground_eruption', 'claw_pounce'],
  },
  miniboss_bog_warden: {
    lore: 'Đao phủ lầm lũi giữa đầm bùn chết, mang tấm khiên rêu phong nặng trĩu và đại đao gỉ sét.',
    tacticTip: 'Trong bùn lầy tốc độ di chuyển bị giảm 20%, hãy tận dụng né (Space) hoặc Phản Đòn thay vì chạy bộ né đòn.',
    traits: ['Khiên đầm lầy chắn đòn nhẹ', 'Đập bùn tạo sóng chấn động'],
    attackPool: ['ground_eruption', 'shield_bash', 'overhead_slam'],
  },
  miniboss_mire_hag: {
    lore: 'Phù thủy ẩn mình sau màn sương độc, ném những luồng độc tố băng lạnh làm suy kiệt chiến binh.',
    tacticTip: 'Ưu tiên cắt đứt tầm nhìn bằng cách lao thẳng vào giữa đợt hồi chiêu của mụ.',
    traits: ['Phóng chùm đạn độc tầm xa', 'Giữ khoảng cách lùi liên tục'],
    attackPool: ['frost_barrage', 'ember_orb'],
  },
  boss_kroxar: {
    lore: 'Bạo Chúa Cá Sấu Đầm Lầy — mãnh thú khổng lồ thống trị vũng lầy tội lỗi với bộ hàm nghiền nát cả giáp thép.',
    tacticTip: 'Tuyệt đối cảnh giác đòn Cú Táp Tử Thần: nếu bị ngoạm, phải nhấp QTE hết tốc lực để thoát khỏi hàm Kroxar trước khi bị xé xác!',
    traits: [
      'Cú Táp Hàm Cá Sấu (QTE sinh tử)',
      'Húc thẳng tốc độ cao & Quất đuôi 360°',
      'Giai đoạn 2 cuồng nộ đầm lầy',
    ],
    attackPool: ['croc_boss_claw_swipe', 'croc_boss_tail_whip', 'croc_boss_arm_charge', 'croc_boss_bite_grab'],
  },
  miniboss_shadow_blade: {
    lore: 'Thủ lĩnh nhóm thích khách bóng đêm, sở hữu khả năng tan biến vào sương mù trước khi tung đòn cắt chéo.',
    tacticTip: 'Nếu Phản Đòn (Shift/L) trúng đòn đánh lén từ trạng thái tàng hình, hắn sẽ bị choáng ngã ngay lập tức trong 1.6 giây!',
    traits: ['Ẩn thân tàng hình trong sương mù', 'Lướt chém chữ X tốc độ chớp nhoáng'],
    attackPool: ['shadow_x_dash', 'shuriken_fan'],
  },
  miniboss_silent_warden: {
    lore: 'Phán quan cổ tự canh giữ cổng ánh trăng, kết hợp song đoản kiếm và phi tiêu ám sát không một tiếng động.',
    tacticTip: 'Giữ chặt Khóa Mục Tiêu (Tab/Q) và sẵn sàng đỡ loạt phi tiêu hình quạt.',
    traits: ['Phi tiêu quạt 3 hướng & Song kích đoản đao', 'Ẩn thân đánh úp sau lưng'],
    attackPool: ['dagger_double_slash', 'shuriken_fan'],
  },
  boss_kage: {
    lore: 'Bóng Ma Thầm Lặng — chiến binh huyền thoại của Chương cuối, hòa làm một với sương mù cổ tự và sở hữu phản xạ né đòn siêu phàm.',
    tacticTip: 'Kage có 10% tỷ lệ né đòn đánh thường và thường xuyên tàng hình đánh lén! Hãy dụ hắn lộ diện bằng Phản Đòn chính xác rồi tung Đòn Nặng.',
    traits: [
      'Nội tại 10% né đòn đánh trực diện',
      'Ẩn thân sương mù & Ám sát sau lưng',
      'Giai đoạn 2 Đọ Kiếm QTE & X-Dash liên hoàn',
    ],
    attackPool: ['shadow_x_dash', 'dagger_double_slash', 'shuriken_fan', 'boss_whirlwind'],
    extraLoot: [
      {
        label: 'Hoàn Thành Chiến Dịch',
        amount: 'Danh hiệu Chinh Phục 6 Chương',
        rarity: 'milestone',
      },
    ],
  },
};

function computeDamageRangeLabel(attackPool: EnemyAttackType[]): string {
  if (!attackPool.length) return '20 – 45';
  let minD = Infinity;
  let maxD = 0;
  for (const atk of attackPool) {
    const spec = ENEMY_ATTACK_SPECS[atk];
    if (!spec) continue;
    minD = Math.min(minD, spec.damage);
    maxD = Math.max(maxD, spec.damage);
  }
  if (!Number.isFinite(minD) || maxD <= 0) return '20 – 45';
  return minD === maxD ? `${minD}` : `${minD} – ${maxD}`;
}

function buildBestiaryCatalog(): BestiaryBossDefinition[] {
  const entries: BestiaryBossDefinition[] = [];
  const seen = new Set<EnemyArchetype>();

  CAMPAIGN_CHAPTERS.forEach((chapter, chapterIndex) => {
    for (const stage of chapter.stages) {
      for (const sp of stage.spawns) {
        if (seen.has(sp.archetype)) continue;
        const sample = createEnemyForWave(`bestiary_${sp.archetype}`, sp.archetype, 0, 0);
        if (!sample.isBoss && !sample.isMiniBoss) continue;
        seen.add(sp.archetype);

        const meta = BOSS_NARRATIVE_META[sp.archetype];
        const kind: 'boss' | 'miniboss' = sample.isBoss ? 'boss' : 'miniboss';

        const lootDrops: BestiaryLootItem[] =
          kind === 'boss'
            ? [
                {
                  label: 'Tro Tàn (Điểm Cửa Hàng)',
                  amount: '+5.000 điểm',
                  rarity: 'ash',
                },
                {
                  label: 'Ngọc Quý (Quay Skin Vũ Khí)',
                  amount: `+${BOSS_GEM_MIN}–${BOSS_GEM_MAX} Gem`,
                  rarity: 'gem',
                },
                ...(meta?.extraLoot ?? [
                  {
                    label: 'Tiến Trình Chiến Dịch',
                    amount: `Mở khóa Chương ${Math.min(CAMPAIGN_CHAPTERS.length, chapterIndex + 2)}`,
                    rarity: 'milestone',
                  },
                ]),
              ]
            : [
                {
                  label: 'Tro Tàn (Điểm Cửa Hàng)',
                  amount: '+1.800 điểm',
                  rarity: 'ash',
                },
                {
                  label: 'Hồi Phục Vượt Ải',
                  amount: '+1 Bình Tàn Tro & +35% Sinh Lực',
                  rarity: 'recovery',
                },
              ];

        entries.push({
          archetype: sp.archetype,
          name: sample.name,
          subtitle: sample.subtitle,
          kind,
          chapterIndex,
          chapterTitle: chapter.title,
          stageTitle: stage.title,
          hp: sample.maxHp,
          poise: sample.maxPoise,
          damageRange: computeDamageRangeLabel(meta?.attackPool ?? [sample.attackType]),
          shielded: sample.shieldRaised,
          evasionChance: sample.evasionChance,
          lore: meta?.lore ?? sample.subtitle,
          tacticTip:
            meta?.tacticTip ??
            'Quan sát tín hiệu vung vũ khí để Phản Đòn (Shift/L) hoặc né ngang đúng nhịp.',
          traits: meta?.traits ?? [],
          lootDrops,
        });
      }
    }
  });

  return entries;
}

export const BESTIARY_CATALOG: readonly BestiaryBossDefinition[] =
  buildBestiaryCatalog();

export function getBestiaryCatalog(): readonly BestiaryBossDefinition[] {
  return BESTIARY_CATALOG;
}

export function getBestiaryStorageKey(uid?: string | null): string {
  const safeUid = typeof uid === 'string' ? uid.trim() : '';
  return safeUid ? `tan_tro_bestiary_v1_user_${safeUid}` : 'tan_tro_bestiary_v1_guest';
}

export function sanitizeBestiaryProgress(raw: unknown): BestiaryProgressMap {
  if (!raw || typeof raw !== 'object') return {};
  const out: BestiaryProgressMap = {};
  const validSet = new Set(BESTIARY_CATALOG.map((b) => b.archetype));

  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const archetype = k as EnemyArchetype;
    if (!validSet.has(archetype) || !v || typeof v !== 'object') continue;
    const entry = v as Record<string, unknown>;
    const encountered = Boolean(entry.encountered);
    const encounters = Math.max(
      encountered ? 1 : 0,
      Math.floor(Number(entry.encounters ?? 0)) || 0,
    );
    const defeated = Math.max(0, Math.floor(Number(entry.defeated ?? 0)) || 0);
    const firstEncounteredAt = Number(entry.firstEncounteredAt ?? 0) || 0;
    const lastEncounteredAt = Number(entry.lastEncounteredAt ?? firstEncounteredAt) || 0;
    if (encountered || encounters > 0 || defeated > 0) {
      out[archetype] = {
        encountered: true,
        encounters: Math.max(1, encounters),
        defeated,
        firstEncounteredAt,
        lastEncounteredAt,
      };
    }
  }
  return out;
}

export function loadBestiaryProgress(uid?: string | null): BestiaryProgressMap {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(getBestiaryStorageKey(uid));
    if (!raw) return {};
    return sanitizeBestiaryProgress(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveBestiaryProgress(
  progress: BestiaryProgressMap,
  uid?: string | null,
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      getBestiaryStorageKey(uid),
      JSON.stringify(sanitizeBestiaryProgress(progress)),
    );
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

export function recordBossEncounter(
  progress: BestiaryProgressMap,
  archetype: EnemyArchetype,
  now = Date.now(),
): BestiaryProgressMap {
  const isBossEntry = BESTIARY_CATALOG.some((b) => b.archetype === archetype);
  if (!isBossEntry) return progress;
  const prev = progress[archetype];
  return {
    ...progress,
    [archetype]: {
      encountered: true,
      encounters: (prev?.encounters ?? 0) + 1,
      defeated: prev?.defeated ?? 0,
      firstEncounteredAt: prev?.firstEncounteredAt || now,
      lastEncounteredAt: now,
    },
  };
}

export function recordBossDefeat(
  progress: BestiaryProgressMap,
  archetype: EnemyArchetype,
  now = Date.now(),
): BestiaryProgressMap {
  const isBossEntry = BESTIARY_CATALOG.some((b) => b.archetype === archetype);
  if (!isBossEntry) return progress;
  const prev = progress[archetype];
  return {
    ...progress,
    [archetype]: {
      encountered: true,
      encounters: Math.max(1, prev?.encounters ?? 1),
      defeated: (prev?.defeated ?? 0) + 1,
      firstEncounteredAt: prev?.firstEncounteredAt || now,
      lastEncounteredAt: now,
    },
  };
}

export function countEncounteredBosses(progress: BestiaryProgressMap): number {
  return BESTIARY_CATALOG.reduce(
    (acc, item) => acc + (progress[item.archetype]?.encountered ? 1 : 0),
    0,
  );
}

export function buildBestiaryViewModels(
  progress: BestiaryProgressMap,
): BestiaryEntryViewModel[] {
  return BESTIARY_CATALOG.map((definition) => {
    const entry = progress[definition.archetype];
    const encountered = Boolean(entry?.encountered);
    if (!encountered) {
      return {
        definition,
        encountered: false,
        encounters: 0,
        defeated: 0,
        firstEncounteredAt: null,
        lastEncounteredAt: null,
        stats: null,
        lore: null,
        tacticTip: null,
        traits: [],
        lootDrops: [],
      };
    }

    return {
      definition,
      encountered: true,
      encounters: entry?.encounters ?? 1,
      defeated: entry?.defeated ?? 0,
      firstEncounteredAt: entry?.firstEncounteredAt ?? null,
      lastEncounteredAt: entry?.lastEncounteredAt ?? null,
      stats: {
        hp: definition.hp,
        poise: definition.poise,
        damageRange: definition.damageRange,
        shielded: definition.shielded,
        evasionChance: definition.evasionChance,
      },
      lore: definition.lore,
      tacticTip: definition.tacticTip,
      traits: [...definition.traits],
      lootDrops: [...definition.lootDrops],
    };
  });
}
