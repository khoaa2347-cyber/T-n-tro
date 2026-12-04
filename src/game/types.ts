export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type PlayerWeaponId = 'sword' | 'dual_blades' | 'greathammer' | 'bow' | 'dagger' | 'spear';

export type WeaponSkinId =
  | 'gold_sword'
  | 'fire_sword'
  | 'nature_bow'
  | 'lightning_dagger'
  | 'heibai_dual'
  | 'dark_moon_greatsword'
  | 'black_steel_greathammer'
  | 'great_stars'
  | 'dancing_blade_of_ranah'
  | 'lion_greatbow';

export type PlayerAction =
  | 'idle'
  | 'move'
  | 'jump'
  | 'jump_slam'
  | 'roll'
  | 'light_1'
  | 'light_2'
  | 'light_3'
  | 'light_4'
  | 'light_5'
  | 'light_6'
  | 'heavy'
  | 'heavy_2'
  | 'bow_charge'
  | 'bow_release'
  | 'bow_heavy_backstep'
  | 'guard'
  | 'heal'
  | 'stagger'
  | 'ragdoll'
  | 'dead';

export type EnemyArchetype =
  | 'hollow'
  | 'sentinel'
  | 'pyromancer'
  | 'ash_hound'
  | 'frost_stalker'
  | 'bone_lancer'
  | 'ember_brute'
  | 'forest_archer'
  | 'moss_stalker'
  | 'swamp_croc'
  | 'silent_assassin'
  | 'miniboss_iron_warden'
  | 'miniboss_cinder_witch'
  | 'miniboss_frost_duelist'
  | 'miniboss_crimson_reaper'
  | 'miniboss_magma_colossus'
  | 'miniboss_void_paladin'
  | 'miniboss_thorn_ranger'
  | 'miniboss_ancient_treant'
  | 'miniboss_bog_warden'
  | 'miniboss_mire_hag'
  | 'miniboss_shadow_blade'
  | 'miniboss_silent_warden'
  | 'boss_malakor'
  | 'boss_veldris'
  | 'boss_kaelgor'
  | 'boss_sylvarok'
  | 'boss_kroxar'
  | 'boss_kage';

export type EnemyAction =
  | 'idle'
  | 'approach'
  | 'strafe'
  | 'retreat'
  | 'windup'
  | 'active'
  | 'recovery'
  | 'qte_grab'
  | 'stance_broken'
  | 'hit'
  | 'dying'
  | 'dead';

export type EnemyAttackType =
  | 'slash_combo'
  | 'lunge_thrust'
  | 'overhead_slam'
  | 'shield_bash'
  | 'ember_orb'
  | 'claw_pounce'
  | 'twin_flurry'
  | 'spear_skewer'
  | 'mace_crush'
  | 'scythe_reap'
  | 'frost_barrage'
  | 'rapid_arrow'
  | 'arrow_fan'
  | 'backhand_sweep'
  | 'ground_eruption'
  | 'spin_slash'
  | 'dash_uppercut'
  | 'boss_cleave'
  | 'boss_lunge'
  | 'boss_slam'
  | 'boss_whirlwind'
  | 'boss_ember_nova'
  | 'malakor_sky_leap_stun'
  | 'malakor_triple_combo'
  | 'veldris_dash_slash'
  | 'veldris_backstep_sweep'
  | 'kaelgor_grab_throw'
  | 'kaelgor_magma_eruption'
  | 'sylvarok_backflip_heavy_arrow'
  | 'sylvarok_predator_blitz'
  | 'croc_bullet_lunge'
  | 'croc_tail_whip'
  | 'croc_boss_claw_swipe'
  | 'croc_boss_tail_whip'
  | 'croc_boss_arm_charge'
  | 'croc_boss_bite_grab'
  | 'dagger_double_slash'
  | 'shuriken_fan'
  | 'shadow_x_dash'
  | 'boss_weapon_clash';

export interface PlayerStats {
  hp: number;
  maxHp: number;
  ghostHp: number;
  stamina: number;
  maxStamina: number;
  ghostStamina: number;
  staminaRegenDelay: number;
  exhaustedTimer: number;
  poise: number;
  maxPoise: number;
  ghostPoise: number;
  poiseRegenDelay: number;
  flasks: number;
  maxFlasks: number;
  action: PlayerAction;
  actionTimer: number;
  actionDuration: number;
  comboWindow: number;
  guardHeldTime: number;
  iFrameActive: boolean;
  parryActive: boolean;
  parrySuccessTimer: number;
  hitFlashTimer: number;
  healApplied: boolean;
  attackHitSet: boolean;
  staminaWarningTimer: number;
  daggerDodgeStacks: number;
  daggerSpeedBuffTimer: number;
}

export interface EnemyState {
  id: string;
  archetype: EnemyArchetype;
  name: string;
  subtitle: string;
  isBoss: boolean;
  isMiniBoss: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  radius: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  poise: number;
  maxPoise: number;
  phase: 1 | 2;
  action: EnemyAction;
  actionTimer: number;
  actionDuration: number;
  attackType: EnemyAttackType;
  attackCooldown: number;
  hasHitPlayerThisSwing: boolean;
  hasFiredThisCast: boolean;
  strafeDir: 1 | -1;
  hitFlashTimer: number;
  shieldRaised: boolean;
  deathTimer: number;
  comboStepFired: number;
  targetX: number;
  targetZ: number;
  isInvisible: boolean;
  stealthTimer: number;
  stealthCooldown: number;
  stealthAmbushPending: boolean;
  evasionChance: number;
  slowTimer: number;
}

export interface CombatTextEvent {
  id: number;
  text: string;
  kind: 'damage' | 'crit' | 'parry' | 'blocked' | 'player_hit' | 'heal' | 'banner';
  worldX: number;
  worldY: number;
  worldZ: number;
  ttl: number;
}

export type QteMode = 'grab' | 'clash';

export interface QteState {
  active: boolean;
  mode: QteMode;
  progress: number;
  maxProgress: number;
  timeLeft: number;
  duration: number;
  promptLabel: string;
}

export interface HudSnapshot {
  screen: GameScreenState;
  outcome: 'none' | 'victory' | 'defeat';
  chapter: number;
  totalChapters: number;
  chapterTitle: string;
  wave: number;
  totalWaves: number;
  waveBanner: string;
  waveBannerTimer: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  stamina: number;
  maxStamina: number;
  ghostStamina: number;
  staminaWarning: boolean;
  staminaWarningRatio: number;
  staminaWarningCount: number;
  poise: number;
  maxPoise: number;
  ghostPoise: number;
  flasks: number;
  maxFlasks: number;
  souls: number;
  shopPoints: number;
  equippedWeapon: PlayerWeaponId;
  equippedWeaponSkin?: WeaponSkinId | null;
  daggerDodgeStacks: number;
  daggerSpeedBuffTimer: number;
  bowChargeRatio: number;
  bowChargeDamage: number;
  parryCount: number;
  perfectDodgeCount: number;
  enemiesDefeated: number;
  damageDealt: number;
  damageTaken: number;
  defeatCause?: string | null;
  elapsedTime: number;
  lockedTarget: {
    id: string;
    name: string;
    screenX: number;
    screenY: number;
    visible: boolean;
    stanceBroken: boolean;
    poise: number;
    maxPoise: number;
  } | null;
  activeBoss: {
    name: string;
    title: string;
    kind: 'boss' | 'miniboss';
    hp: number;
    maxHp: number;
    ghostHp: number;
    phase: 1 | 2;
    stanceBroken: boolean;
  } | null;
  enemiesRemaining: number;
  bossReached: boolean;
  actionCue: string;
  canRiposte: boolean;
  qte: QteState | null;
  environmentEffect: string | null;
  cutscene: {
    active: boolean;
    title: string;
    subtitle: string;
    progress: number;
  } | null;
  soloMatch?: {
    active: boolean;
    roomCode: string;
    opponentName: string;
    opponentWeapon: PlayerWeaponId;
    opponentWeaponSkin?: WeaponSkinId | null;
    opponentHp: number;
    opponentMaxHp: number;
  } | null;
  isSkinTestMode?: boolean;
  skinTestSkinId?: WeaponSkinId | null;
  parryFlashSeq?: number;
  parryFlashActive?: boolean;
  parryFlashKind?: 'parry' | 'stance_break';
}
