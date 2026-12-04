export type HudControlId =
  | 'joystick'
  | 'light'
  | 'heavy'
  | 'jump'
  | 'roll'
  | 'guard'
  | 'heal'
  | 'lockon';

export interface HudButtonConfig {
  /** Horizontal center position as percentage of viewport width (5..95) */
  x: number;
  /** Vertical center position as percentage of viewport height (15..95) */
  y: number;
  /** Uniform button scale multiplier (0.65..1.65) */
  scale: number;
}

export interface HudLayoutSettings {
  controls: Record<HudControlId, HudButtonConfig>;
  topUtilityScale: number;
  hapticsEnabled: boolean;
}

export interface HudControlMeta {
  id: HudControlId;
  label: string;
  shortLabel: string;
  baseSizePx: number;
}

export const HUD_CONTROL_ORDER: HudControlId[] = [
  'joystick',
  'light',
  'heavy',
  'jump',
  'roll',
  'guard',
  'heal',
  'lockon',
];

export const HUD_CONTROL_META: Record<HudControlId, HudControlMeta> = {
  joystick: {
    id: 'joystick',
    label: 'Cần Điều Khiển',
    shortLabel: 'Cần Ảo',
    baseSizePx: 112,
  },
  light: {
    id: 'light',
    label: 'Chém Nhanh',
    shortLabel: 'Chém',
    baseSizePx: 64,
  },
  heavy: {
    id: 'heavy',
    label: 'Chém Nặng',
    shortLabel: 'Nặng',
    baseSizePx: 54,
  },
  jump: {
    id: 'jump',
    label: 'Nhảy / Nhảy Chém',
    shortLabel: 'Nhảy',
    baseSizePx: 54,
  },
  roll: {
    id: 'roll',
    label: 'Né Tránh (Roll)',
    shortLabel: 'Né',
    baseSizePx: 56,
  },
  guard: {
    id: 'guard',
    label: 'Đỡ & Phản Đòn',
    shortLabel: 'Đỡ/Phản',
    baseSizePx: 54,
  },
  heal: {
    id: 'heal',
    label: 'Bình Tàn Tro (Hồi Máu)',
    shortLabel: 'Hồi',
    baseSizePx: 48,
  },
  lockon: {
    id: 'lockon',
    label: 'Khóa Mục Tiêu',
    shortLabel: 'Khóa',
    baseSizePx: 46,
  },
};

export const HUD_LAYOUT_STORAGE_KEY = 'tan_tro_hud_layout_v1';

export function clampHudButtonConfig(cfg: Partial<HudButtonConfig>): HudButtonConfig {
  const x = typeof cfg.x === 'number' && Number.isFinite(cfg.x) ? cfg.x : 50;
  const y = typeof cfg.y === 'number' && Number.isFinite(cfg.y) ? cfg.y : 50;
  const scale = typeof cfg.scale === 'number' && Number.isFinite(cfg.scale) ? cfg.scale : 1;
  return {
    x: Math.round(Math.max(5, Math.min(95, x)) * 10) / 10,
    y: Math.round(Math.max(14, Math.min(95, y)) * 10) / 10,
    scale: Math.round(Math.max(0.65, Math.min(1.65, scale)) * 100) / 100,
  };
}

export function createDefaultHudLayout(isPortrait = false): HudLayoutSettings {
  if (isPortrait) {
    return {
      topUtilityScale: 1.0,
      hapticsEnabled: true,
      controls: {
        joystick: { x: 18, y: 84, scale: 1.0 },
        light: { x: 87, y: 86, scale: 1.0 },
        heavy: { x: 87, y: 74, scale: 1.0 },
        jump: { x: 71, y: 75, scale: 1.0 },
        roll: { x: 69, y: 88, scale: 1.0 },
        guard: { x: 54, y: 79, scale: 1.0 },
        heal: { x: 52, y: 90, scale: 1.0 },
        lockon: { x: 87, y: 63, scale: 1.0 },
      },
    };
  }
  return {
    topUtilityScale: 1.0,
    hapticsEnabled: true,
    controls: {
      joystick: { x: 12, y: 74, scale: 1.0 },
      light: { x: 91, y: 82, scale: 1.0 },
      heavy: { x: 91, y: 58, scale: 1.0 },
      jump: { x: 81, y: 63, scale: 1.0 },
      roll: { x: 81, y: 85, scale: 1.0 },
      guard: { x: 70, y: 75, scale: 1.0 },
      heal: { x: 60, y: 86, scale: 1.0 },
      lockon: { x: 71, y: 53, scale: 1.0 },
    },
  };
}

export function sanitizeHudLayout(
  raw: unknown,
  isPortrait = false,
): HudLayoutSettings {
  const fallback = createDefaultHudLayout(isPortrait);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const rawControls =
    obj.controls && typeof obj.controls === 'object'
      ? (obj.controls as Record<string, unknown>)
      : {};

  const controls = { ...fallback.controls };
  for (const id of HUD_CONTROL_ORDER) {
    const entry = rawControls[id];
    if (entry && typeof entry === 'object') {
      const e = entry as Partial<HudButtonConfig>;
      controls[id] = clampHudButtonConfig({
        x: typeof e.x === 'number' ? e.x : fallback.controls[id].x,
        y: typeof e.y === 'number' ? e.y : fallback.controls[id].y,
        scale: typeof e.scale === 'number' ? e.scale : fallback.controls[id].scale,
      });
    }
  }

  const rawTopScale =
    typeof obj.topUtilityScale === 'number' && Number.isFinite(obj.topUtilityScale)
      ? obj.topUtilityScale
      : fallback.topUtilityScale;

  const rawHaptics =
    typeof obj.hapticsEnabled === 'boolean' ? obj.hapticsEnabled : fallback.hapticsEnabled;

  return {
    controls,
    topUtilityScale: Math.round(Math.max(0.75, Math.min(1.4, rawTopScale)) * 100) / 100,
    hapticsEnabled: rawHaptics,
  };
}

export function loadHudLayout(isPortrait = false): HudLayoutSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultHudLayout(isPortrait);
    }
    const raw = window.localStorage.getItem(HUD_LAYOUT_STORAGE_KEY);
    if (!raw) return createDefaultHudLayout(isPortrait);
    return sanitizeHudLayout(JSON.parse(raw), isPortrait);
  } catch {
    return createDefaultHudLayout(isPortrait);
  }
}

export function saveHudLayout(layout: HudLayoutSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(HUD_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}
