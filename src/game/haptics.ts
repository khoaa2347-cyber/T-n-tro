export type HapticEvent =
  | 'attack_light'
  | 'attack_heavy'
  | 'hit_light'
  | 'hit_heavy'
  | 'hit_crit'
  | 'block'
  | 'parry'
  | 'parry_break'
  | 'dodge'
  | 'heal'
  | 'qte_mash'
  | 'damage_light'
  | 'damage_heavy'
  | 'defeat';

export interface HapticSpec {
  pattern: number | number[];
  priority: number;
}

const HAPTIC_SPECS: Record<HapticEvent, HapticSpec> = {
  qte_mash: { pattern: 12, priority: 1 },
  attack_light: { pattern: 14, priority: 1 },
  dodge: { pattern: 16, priority: 2 },
  heal: { pattern: [16, 26, 22], priority: 2 },
  attack_heavy: { pattern: [22, 16, 28], priority: 2 },
  block: { pattern: 22, priority: 3 },
  hit_light: { pattern: 24, priority: 3 },
  hit_heavy: { pattern: [34, 18, 46], priority: 4 },
  hit_crit: { pattern: [42, 20, 56], priority: 5 },
  damage_light: { pattern: [42, 22, 36], priority: 5 },
  parry: { pattern: [28, 22, 58], priority: 6 },
  parry_break: { pattern: [35, 18, 45, 18, 65], priority: 7 },
  damage_heavy: { pattern: [68, 28, 82], priority: 7 },
  defeat: { pattern: [90, 40, 65, 40, 105], priority: 8 },
};

export interface NavigatorVibrateLike {
  vibrate?: ((pattern: number | number[]) => boolean) | unknown;
}

export function isHapticsSupported(
  nav: NavigatorVibrateLike | null | undefined = typeof navigator !== 'undefined'
    ? (navigator as NavigatorVibrateLike)
    : undefined,
): boolean {
  return Boolean(nav && typeof nav.vibrate === 'function');
}

export function getHapticPattern(event: HapticEvent): number | number[] {
  const spec = HAPTIC_SPECS[event];
  return Array.isArray(spec.pattern) ? [...spec.pattern] : spec.pattern;
}

export function getHapticPriority(event: HapticEvent): number {
  return HAPTIC_SPECS[event].priority;
}

export interface SoulsHapticsOptions {
  vibrateFn?: ((pattern: number | number[]) => boolean | void) | null;
  nowFn?: () => number;
  cooldownMs?: number;
}

export class SoulsHaptics {
  private enabled = true;
  private lastTriggeredAt = -Infinity;
  private lastPriority = 0;
  private readonly customVibrateFn?: ((pattern: number | number[]) => boolean | void) | null;
  private readonly nowFn: () => number;
  private readonly cooldownMs: number;

  constructor(options: SoulsHapticsOptions = {}) {
    this.customVibrateFn = options.vibrateFn;
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.cooldownMs = Math.max(0, options.cooldownMs ?? 45);
  }

  private resolveVibrateFn(): ((pattern: number | number[]) => boolean | void) | null {
    if (this.customVibrateFn !== undefined) {
      return this.customVibrateFn;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return (pattern) => navigator.vibrate(pattern);
    }
    return null;
  }

  public isSupported(): boolean {
    return this.resolveVibrateFn() !== null;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.stop();
    }
  }

  public trigger(event: HapticEvent): boolean {
    if (!this.enabled) return false;
    const vibrate = this.resolveVibrateFn();
    if (!vibrate) return false;

    const now = this.nowFn();
    const priority = getHapticPriority(event);
    if (now - this.lastTriggeredAt < this.cooldownMs && priority <= this.lastPriority) {
      return false;
    }

    const pattern = getHapticPattern(event);
    try {
      vibrate(pattern);
      this.lastTriggeredAt = now;
      this.lastPriority = priority;
      return true;
    } catch {
      return false;
    }
  }

  public stop(): void {
    const vibrate = this.resolveVibrateFn();
    if (!vibrate) return;
    try {
      vibrate(0);
    } catch {
      // Ignore browser vibration errors
    }
  }
}

export const soulsHaptics = new SoulsHaptics();
