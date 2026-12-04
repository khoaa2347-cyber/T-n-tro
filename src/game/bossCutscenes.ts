export const CH3_BOSS_LAVA_SAFE_RADIUS = 16.5;
export const CH2_CUTSCENE_ICE_SHARD_COUNT = 100;

export type BossCutscenePhase =
  | 'footsteps'
  | 'throne_sit'
  | 'sword_point'
  | 'ice_crack'
  | 'ice_shatter_kneel'
  | 'boss_stand'
  | 'eye_flare'
  | 'look_sky'
  | 'sky_drop'
  | 'hammer_slam'
  | 'bush_arrow_dodge'
  | 'bush_emerge'
  | 'arrow_point'
  | 'lake_zoom'
  | 'lake_emerge'
  | 'arch_roar'
  | 'silent_mist'
  | 'shadow_blink'
  | 'twin_dagger_cross';

export interface BossCutsceneState {
  active: boolean;
  chapterIndex: number;
  timer: number;
  duration: number;
  firedEvents: Record<string, boolean>;
}

export interface BossCutsceneBeatInfo {
  phase: BossCutscenePhase;
  phaseT: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  bossX: number;
  bossYOffset: number;
  bossZ: number;
  bossYaw: number;
  crackProgress: number;
  iceBlockVisible: boolean;
  iceShattered: boolean;
  iceShardCount: number;
  eyeGlowIntensity: number;
  bushPartAmount: number;
  cutsceneArrowVisible: boolean;
  cutsceneArrowProgress: number;
  showBossHeldArrow: boolean;
  lakeRippleIntensity: number;
}

const CUTSCENE_DURATIONS = [6.2, 6.6, 6.2, 6.2, 6.5, 6.2] as const;

const CUTSCENE_TITLES = [
  'MALAKOR · VỆ THẦN TRO TÀN',
  'VELDRIS · NỮ HOÀNG BĂNG HUYẾT',
  'KAELGOR · CHÚA TỂ LÒ RÈN',
  'SYLVAROK · CHÚA TỂ RỪNG THẲM',
  'KROXAR · BẠO CHÚA ĐẦM LẦY',
  'KAGE · BÓNG MA THẦM LẶNG',
] as const;

export function isChapterBossLavaArena(
  chapterIndex: number,
  isBossStage: boolean,
): boolean {
  return chapterIndex === 2 && isBossStage;
}

export function isPlayerInBossLavaRiver(
  chapterIndex: number,
  isBossStage: boolean,
  x: number,
  z: number,
): boolean {
  if (!isChapterBossLavaArena(chapterIndex, isBossStage)) return false;
  return Math.hypot(x, z) > CH3_BOSS_LAVA_SAFE_RADIUS;
}

export function clampBossInsideLavaEdge(
  chapterIndex: number,
  isBossStage: boolean,
  x: number,
  z: number,
  radius: number,
): { x: number; z: number } {
  if (!isChapterBossLavaArena(chapterIndex, isBossStage)) {
    return { x, z };
  }
  const safeR = Math.max(2.0, CH3_BOSS_LAVA_SAFE_RADIUS - radius - 0.35);
  const d = Math.hypot(x, z);
  if (d > safeR && d > 0.0001) {
    return {
      x: (x / d) * safeR,
      z: (z / d) * safeR,
    };
  }
  return { x, z };
}

export function getBossCutsceneDuration(chapterIndex: number): number {
  const idx = Math.max(0, Math.min(CUTSCENE_DURATIONS.length - 1, Math.floor(chapterIndex)));
  return CUTSCENE_DURATIONS[idx];
}

export function getBossCutsceneTitle(chapterIndex: number): string {
  const idx = Math.max(0, Math.min(CUTSCENE_TITLES.length - 1, Math.floor(chapterIndex)));
  return CUTSCENE_TITLES[idx];
}

export function createBossCutsceneState(chapterIndex: number): BossCutsceneState {
  const safeIdx = Math.max(0, Math.min(CUTSCENE_DURATIONS.length - 1, Math.floor(chapterIndex)));
  return {
    active: true,
    chapterIndex: safeIdx,
    timer: 0,
    duration: getBossCutsceneDuration(safeIdx),
    firedEvents: {},
  };
}

export function tickBossCutscene(state: BossCutsceneState, dt: number): boolean {
  if (!state.active) return true;
  state.timer = Math.min(state.duration, state.timer + Math.max(0, dt));
  if (state.timer >= state.duration) {
    state.active = false;
    return true;
  }
  return false;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

export function getBossCutsceneSubtitle(chapterIndex: number, timer: number): string {
  if (chapterIndex === 0) {
    if (timer < 2.1) return 'Bước chân tiến sâu vào đại sảnh lâu đài Tro Tàn...';
    if (timer < 4.3) return 'Malakor ngự trên ngai vàng, ánh mắt lạnh lẽo dõi theo kẻ thách thức.';
    return 'Hắn vung thanh đại kiếm, chĩa thẳng mũi gươm khiêu khích!';
  }
  if (chapterIndex === 1) {
    if (timer < 1.7) return 'Khối băng vĩnh cửu rạn nứt dữ dội...';
    if (timer < 3.4) return 'Tảng băng vỡ tan thành trăm mảnh, giải phóng Nữ Hoàng Băng Huyết!';
    if (timer < 4.7) return 'Veldris chậm rãi đứng dậy giữa làn sương giá.';
    return 'Đôi mắt nàng bùng sáng ánh lam rực lạnh lẽo!';
  }
  if (chapterIndex === 2) {
    if (timer < 1.7) return 'Sức nóng dung nham cuộn trào — một bóng đen giáng xuống từ bầu trời!';
    if (timer < 3.4) return 'Kaelgor nện thân xuống đảo đá, thổi bùng luồng chấn động kinh hoàng!';
    return 'Chúa Tể Lò Rèn vung búa khổng lồ dậm mạnh xuống mặt đất!';
  }
  if (chapterIndex === 3) {
    if (timer < 2.0) return 'Một mũi tên xé gió lao vút ra từ bụi rậm!';
    if (timer < 4.3) return 'Sylvarok vén tán lá bước ra từ bóng tối rừng thẳm...';
    return 'Hắn giơ cao mũi tên độc, chĩa thẳng về phía ngươi!';
  }
  if (chapterIndex === 4) {
    if (timer < 1.6) return 'Mặt hồ đầm lầy sôi sục bất thường...';
    if (timer < 3.9) return 'Kroxar chống một tay lên bờ bùn, trồi lên khỏi mặt nước đục ngầu!';
    return 'Bạo Chúa Đầm Lầy ngửa người gồng mình và gầm lên tiếng vang dội!';
  }
  if (timer < 1.8) return 'Màn sương tĩnh lặng bao trùm đền đài ánh trăng...';
  if (timer < 4.0) return 'Một bóng đen lướt qua khoảng không không một tiếng động!';
  return 'Kage rút song đoản đao, ánh thép tím lạnh lẽo chĩa thẳng về phía ngươi!';
}

export function evaluateBossCutsceneBeats(
  chapterIndex: number,
  timer: number,
): BossCutsceneBeatInfo {
  const safeIdx = Math.max(0, Math.min(CUTSCENE_DURATIONS.length - 1, Math.floor(chapterIndex)));
  const t = Math.max(0, timer);

  if (safeIdx === 0) {
    // Chương 1: Lâu đài -> Bước chân vào -> Ngồi ngai vàng gác chân chống cằm -> Đứng dậy chĩa kiếm
    if (t < 2.1) {
      const p = clamp01(t / 2.1);
      return {
        phase: 'footsteps',
        phaseT: p,
        playerX: 0,
        playerZ: lerp(16.0, 8.2, p),
        playerYaw: Math.PI,
        bossX: 0,
        bossYOffset: 1.05,
        bossZ: -15.5,
        bossYaw: 0,
        crackProgress: 0,
        iceBlockVisible: false,
        iceShattered: false,
        iceShardCount: 0,
        eyeGlowIntensity: 2.3,
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0,
      };
    }
    if (t < 4.3) {
      const p = clamp01((t - 2.1) / 2.2);
      return {
        phase: 'throne_sit',
        phaseT: p,
        playerX: 0,
        playerZ: 8.2,
        playerYaw: Math.PI,
        bossX: 0,
        bossYOffset: 1.05,
        bossZ: -15.5,
        bossYaw: 0,
        crackProgress: 0,
        iceBlockVisible: false,
        iceShattered: false,
        iceShardCount: 0,
        eyeGlowIntensity: 2.3,
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0,
      };
    }
    const p = clamp01((t - 4.3) / 1.9);
    const stepT = easeOutCubic(clamp01(p / 0.45));
    return {
      phase: 'sword_point',
      phaseT: p,
      playerX: 0,
      playerZ: 8.2,
      playerYaw: Math.PI,
      bossX: 0,
      bossYOffset: lerp(1.05, 0, stepT),
      bossZ: lerp(-15.5, -12.6, stepT),
      bossYaw: 0,
      crackProgress: 0,
      iceBlockVisible: false,
      iceShattered: false,
      iceShardCount: 0,
      eyeGlowIntensity: 2.8,
      bushPartAmount: 0,
      cutsceneArrowVisible: false,
      cutsceneArrowProgress: 0,
      showBossHeldArrow: false,
      lakeRippleIntensity: 0,
    };
  }

  if (safeIdx === 1) {
    // Chương 2: Tảng băng nứt -> Vỡ 100 mảnh & boss quỳ -> Đứng lên -> Zoom mặt mắt sáng xanh
    if (t < 1.7) {
      const p = clamp01(t / 1.7);
      return {
        phase: 'ice_crack',
        phaseT: p,
        playerX: 0,
        playerZ: 12.5,
        playerYaw: Math.PI,
        bossX: 0,
        bossYOffset: 0,
        bossZ: -11.5,
        bossYaw: 0,
        crackProgress: p,
        iceBlockVisible: true,
        iceShattered: false,
        iceShardCount: 0,
        eyeGlowIntensity: 1.2,
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0,
      };
    }
    if (t < 3.4) {
      const p = clamp01((t - 1.7) / 1.7);
      return {
        phase: 'ice_shatter_kneel',
        phaseT: p,
        playerX: 0,
        playerZ: 12.5,
        playerYaw: Math.PI,
        bossX: 0,
        bossYOffset: 0,
        bossZ: -11.5,
        bossYaw: 0,
        crackProgress: 1,
        iceBlockVisible: false,
        iceShattered: true,
        iceShardCount: CH2_CUTSCENE_ICE_SHARD_COUNT,
        eyeGlowIntensity: 1.8,
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0,
      };
    }
    if (t < 4.7) {
      const p = clamp01((t - 3.4) / 1.3);
      return {
        phase: 'boss_stand',
        phaseT: p,
        playerX: 0,
        playerZ: 12.5,
        playerYaw: Math.PI,
        bossX: 0,
        bossYOffset: 0,
        bossZ: -11.5,
        bossYaw: 0,
        crackProgress: 1,
        iceBlockVisible: false,
        iceShattered: true,
        iceShardCount: CH2_CUTSCENE_ICE_SHARD_COUNT,
        eyeGlowIntensity: lerp(2.0, 3.6, p),
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0,
      };
    }
    const p = clamp01((t - 4.7) / 1.9);
    return {
      phase: 'eye_flare',
      phaseT: p,
      playerX: 0,
      playerZ: 12.5,
      playerYaw: Math.PI,
      bossX: 0,
      bossYOffset: 0,
      bossZ: -11.5,
      bossYaw: 0,
      crackProgress: 1,
      iceBlockVisible: false,
      iceShattered: true,
      iceShardCount: CH2_CUTSCENE_ICE_SHARD_COUNT,
      eyeGlowIntensity: lerp(3.6, 12.5, easeOutCubic(clamp01((p - 0.15) / 0.55))),
      bushPartAmount: 0,
      cutsceneArrowVisible: false,
      cutsceneArrowProgress: 0,
      showBossHeldArrow: false,
      lakeRippleIntensity: 0,
    };
  }

  if (safeIdx === 2) {
    // Chương 3: Đảo giữa sông dung nham -> Nhìn lên trời -> Boss rơi xuống tạo luồng khí -> Vung búa dậm đất
    if (t < 1.7) {
      const p = clamp01(t / 1.7);
      return {
        phase: 'look_sky',
        phaseT: p,
        playerX: 0,
        playerZ: 11.5,
        playerYaw: Math.PI,
        bossX: 0,
        bossYOffset: 24,
        bossZ: -9.5,
        bossYaw: 0,
        crackProgress: 0,
        iceBlockVisible: false,
        iceShattered: false,
        iceShardCount: 0,
        eyeGlowIntensity: 2.3,
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0,
      };
    }
    if (t < 3.4) {
      const p = clamp01((t - 1.7) / 1.7);
      const dropP = clamp01(p / 0.62);
      const bossAirY = p < 0.62 ? 24 * (1 - dropP * dropP) : 0;
      return {
        phase: 'sky_drop',
        phaseT: p,
        playerX: 0,
        playerZ: 11.5,
        playerYaw: Math.PI,
        bossX: 0,
        bossYOffset: bossAirY,
        bossZ: -9.5,
        bossYaw: 0,
        crackProgress: 0,
        iceBlockVisible: false,
        iceShattered: false,
        iceShardCount: 0,
        eyeGlowIntensity: 2.8,
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0,
      };
    }
    const p = clamp01((t - 3.4) / 2.8);
    return {
      phase: 'hammer_slam',
      phaseT: p,
      playerX: 0,
      playerZ: 11.5,
      playerYaw: Math.PI,
      bossX: 0,
      bossYOffset: 0,
      bossZ: -9.5,
      bossYaw: 0,
      crackProgress: 0,
      iceBlockVisible: false,
      iceShattered: false,
      iceShardCount: 0,
      eyeGlowIntensity: 3.2,
      bushPartAmount: 0,
      cutsceneArrowVisible: false,
      cutsceneArrowProgress: 0,
      showBossHeldArrow: false,
      lakeRippleIntensity: 0,
    };
  }

  if (safeIdx === 3) {
    // Chương 4: Bụi rậm bắn tên -> Người chơi né sang bên -> Boss đẩy bụi bước ra -> Chĩa mũi tên
    if (t < 2.0) {
      const p = clamp01(t / 2.0);
      const arrowProg = clamp01((p - 0.16) / 0.48);
      const dodgeProg = easeOutCubic(clamp01((p - 0.36) / 0.42));
      return {
        phase: 'bush_arrow_dodge',
        phaseT: p,
        playerX: lerp(0, 2.75, dodgeProg),
        playerZ: 11.5,
        playerYaw: Math.PI - dodgeProg * 0.45,
        bossX: 0,
        bossYOffset: 0,
        bossZ: -14.2,
        bossYaw: 0,
        crackProgress: 0,
        iceBlockVisible: false,
        iceShattered: false,
        iceShardCount: 0,
        eyeGlowIntensity: 2.3,
        bushPartAmount: clamp01(p * 0.4),
        cutsceneArrowVisible: p >= 0.16 && p <= 0.85,
        cutsceneArrowProgress: arrowProg,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0,
      };
    }
    if (t < 4.3) {
      const p = clamp01((t - 2.0) / 2.3);
      return {
        phase: 'bush_emerge',
        phaseT: p,
        playerX: 2.75,
        playerZ: 11.5,
        playerYaw: Math.PI - 0.2,
        bossX: 0,
        bossYOffset: 0,
        bossZ: lerp(-14.2, -9.6, easeOutCubic(p)),
        bossYaw: 0,
        crackProgress: 0,
        iceBlockVisible: false,
        iceShattered: false,
        iceShardCount: 0,
        eyeGlowIntensity: 2.6,
        bushPartAmount: easeOutCubic(clamp01(p / 0.65)),
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 1,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0,
      };
    }
    const p = clamp01((t - 4.3) / 1.9);
    return {
      phase: 'arrow_point',
      phaseT: p,
      playerX: 2.75,
      playerZ: 11.5,
      playerYaw: Math.PI - 0.18,
      bossX: 0,
      bossYOffset: 0,
      bossZ: -9.6,
      bossYaw: Math.atan2(2.75, 21.1),
      crackProgress: 0,
      iceBlockVisible: false,
      iceShattered: false,
      iceShardCount: 0,
      eyeGlowIntensity: 3.0,
      bushPartAmount: 1,
      cutsceneArrowVisible: false,
      cutsceneArrowProgress: 1,
      showBossHeldArrow: true,
      lakeRippleIntensity: 0,
    };
  }

  if (safeIdx === 4) {
    // Chương 5: Zoom hồ nước đầm lầy -> Chống 1 tay trồi lên -> Ngửa người gồng & gầm vang dội
    if (t < 1.6) {
      const p = clamp01(t / 1.6);
      return {
        phase: 'lake_zoom',
        phaseT: p,
        playerX: 0,
        playerZ: 12.5,
        playerYaw: Math.PI,
        bossX: 0,
        bossYOffset: -3.4,
        bossZ: -11.5,
        bossYaw: 0,
        crackProgress: 0,
        iceBlockVisible: false,
        iceShattered: false,
        iceShardCount: 0,
        eyeGlowIntensity: 2.3,
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        showBossHeldArrow: false,
        lakeRippleIntensity: 0.35 + p * 0.55,
      };
    }
    if (t < 3.9) {
      const p = clamp01((t - 1.6) / 2.3);
      const haulT = easeOutCubic(clamp01((p - 0.18) / 0.72));
      return {
        phase: 'lake_emerge',
        phaseT: p,
        playerX: 0,
        playerZ: 12.5,
        playerYaw: Math.PI,
        bossX: 0,
        bossYOffset: lerp(-3.4, 0, haulT),
        bossZ: lerp(-11.8, -8.8, haulT),
        bossYaw: 0,
        crackProgress: 0,
        iceBlockVisible: false,
        iceShattered: false,
        iceShardCount: 0,
        eyeGlowIntensity: 2.8,
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        showBossHeldArrow: false,
        lakeRippleIntensity: 1.0,
      };
    }
    const p = clamp01((t - 3.9) / 2.6);
    return {
      phase: 'arch_roar',
      phaseT: p,
      playerX: 0,
      playerZ: 12.5,
      playerYaw: Math.PI,
      bossX: 0,
      bossYOffset: 0,
      bossZ: -8.8,
      bossYaw: 0,
      crackProgress: 0,
      iceBlockVisible: false,
      iceShattered: false,
      iceShardCount: 0,
      eyeGlowIntensity: lerp(2.8, 5.2, Math.sin(clamp01(p) * Math.PI)),
      bushPartAmount: 0,
      cutsceneArrowVisible: false,
      cutsceneArrowProgress: 0,
      showBossHeldArrow: false,
      lakeRippleIntensity: Math.max(0, 1 - p * 1.4),
    };
  }

  // Chương 6: Sương mù ánh trăng -> Kage dịch chuyển lướt bóng từ sau ra trước -> Bắt chéo song đoản đao
  if (t < 1.8) {
    const p = clamp01(t / 1.8);
    return {
      phase: 'silent_mist',
      phaseT: p,
      playerX: 0,
      playerZ: 12.2,
      playerYaw: Math.PI,
      bossX: 0,
      bossYOffset: 0,
      bossZ: -15.6,
      bossYaw: 0,
      crackProgress: 0,
      iceBlockVisible: false,
      iceShattered: false,
      iceShardCount: 0,
      eyeGlowIntensity: 2.2,
      bushPartAmount: 0,
      cutsceneArrowVisible: false,
      cutsceneArrowProgress: 0,
      showBossHeldArrow: false,
      lakeRippleIntensity: 0,
    };
  }
  if (t < 4.0) {
    const p = clamp01((t - 1.8) / 2.2);
    const dashT = easeOutCubic(p);
    return {
      phase: 'shadow_blink',
      phaseT: p,
      playerX: 0,
      playerZ: 12.2,
      playerYaw: Math.PI,
      bossX: Math.sin(dashT * Math.PI) * 3.8,
      bossYOffset: Math.sin(dashT * Math.PI) * 0.45,
      bossZ: lerp(-15.6, -8.4, dashT),
      bossYaw: 0,
      crackProgress: 0,
      iceBlockVisible: false,
      iceShattered: false,
      iceShardCount: 0,
      eyeGlowIntensity: lerp(2.2, 4.4, dashT),
      bushPartAmount: 0,
      cutsceneArrowVisible: false,
      cutsceneArrowProgress: 0,
      showBossHeldArrow: false,
      lakeRippleIntensity: 0,
    };
  }
  const p = clamp01((t - 4.0) / 2.2);
  return {
    phase: 'twin_dagger_cross',
    phaseT: p,
    playerX: 0,
    playerZ: 12.2,
    playerYaw: Math.PI,
    bossX: 0,
    bossYOffset: 0,
    bossZ: -8.4,
    bossYaw: 0,
    crackProgress: 0,
    iceBlockVisible: false,
    iceShattered: false,
    iceShardCount: 0,
    eyeGlowIntensity: lerp(3.4, 5.6, Math.sin(clamp01(p) * Math.PI)),
    bushPartAmount: 0,
    cutsceneArrowVisible: false,
    cutsceneArrowProgress: 0,
    showBossHeldArrow: false,
    lakeRippleIntensity: 0,
  };
}
