import * as THREE from 'three';
import { soulsAudio } from './audio';
import { soulsHaptics } from './haptics';
import {
  activateEnemyStealth,
  advanceQteMash,
  applyGrabThrowToPlayer,
  applyParryPoiseToEnemy,
  applyPlayerHitToEnemy,
  applySpearHeavyPhase1Hit,
  applySpearHeavySlowHit,
  applyStunToPlayer,
  ARENA_RADIUS,
  BOSS_CLASH_QTE_DURATION,
  BOSS_CLASH_WIN_DAMAGE,
  BOW_HEAVY_ARROW_DAMAGE,
  BOW_HEAVY_STAMINA_COST,
  BOW_LIGHT_STAMINA_COST,
  breakPlayerPoiseFromBackstab,
  CAMPAIGN_CHAPTERS,
  canEnemyUseStealth,
  canWeaponJumpAttack,
  computeCameraRelativeMoveYaw,
  computeParryLensFovOffset,
  consumeStamina,
  COSTS,
  CROC_BOSS_TAIL_RAGDOLL_SEC,
  CROC_MISS_STUN_SEC,
  createEnemyForWave,
  createInitialPlayerStats,
  createQteState,
  ENEMY_ATTACK_SPECS,
  type EnemyDamageResult,
  type EnemyProjectileElement,
  getEffectiveEnemyAttackDamage,
  getEffectivePlayerMoveSpeedMultiplier,
  getEffectiveWeaponAttackSpeedMult,
  getEnemyTimeScale,
  getPlayerAttackSpec,
  getPlayerMoveSpeedMultiplier,
  isAttackerBehindPlayer,
  isTargetInHitArc,
  normalizeAngle,
  PARRY_LENS_PULSE_DURATION,
  PARRY_POISE_DAMAGE,
  PARRY_VISUAL_FLASH_DURATION,
  QTE_FAIL_BITE_DAMAGE,
  QTE_GRAB_DURATION,
  QTE_SUCCESS_BOSS_STUN,
  QTE_SUCCESS_CLASH_STUN,
  recordDaggerDodgeSuccess,
  resolveEnemyProjectileElement,
  resolveIncomingPlayerHit,
  shortestAngleLerp,
  shouldTriggerPhase2BossClash,
  SHURIKEN_SPEED,
  SPEAR_HEAVY_SLOW_SEC,
  SPEAR_HEAVY_STUN_SEC,
  STAMINA_WARNING_DURATION,
  tickEnemySlow,
  tickEnemyStealth,
  tickQteState,
  triggerStaminaWarning,
  updateStaminaAndGhosts,
} from './combatLogic';
import {
  applyPoseToRig,
  computeCutsceneBossPose,
  computeCutscenePlayerPose,
  computeEnemyPose,
  computePlayerPose,
  createDefaultPose,
} from './animations';
import {
  type BossCutsceneState,
  clampBossInsideLavaEdge,
  createBossCutsceneState,
  evaluateBossCutsceneBeats,
  getBossCutsceneSubtitle,
  getBossCutsceneTitle,
  isChapterBossLavaArena,
  isPlayerInBossLavaRiver,
  tickBossCutscene,
} from './bossCutscenes';
import {
  type ArticulatedActorRig,
  createEnemyRig,
  createPlayerKnightRig,
  disposeObjectResources,
} from './models';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  CombatTextEvent,
  EnemyArchetype,
  EnemyAttackType,
  EnemyState,
  GameScreenState,
  HudSnapshot,
  PlayerStats,
  PlayerWeaponId,
  QteState,
  WeaponSkinId,
} from './types';
import {
  BOW_ARROW_SPEED,
  BOW_MAX_CHARGE_SEC,
  computeBowChargeDamage,
  computeLionGreatbowTrailStyle,
  createDefaultShopProfile,
  getDualBladeHandForAction,
  getEquippedSkinForWeapon,
  loadShopProfile,
  resolveCombatLoadout,
  sanitizeShopProfile,
  type ShopProfile,
  WEAPON_CATALOG,
  WEAPON_SKIN_CATALOG,
} from './weaponShop';
import { buildSanctumWorld, type SanctumWorld } from './world';
import {
  getChapterGroundHeight,
  getMapEnvironmentSpec,
  tickEnvironmentHazard,
} from './maps';
import { mapPointerDeltaForRotation } from '../utils/iosFullscreen';

// Module-scope scratch math objects (zero GC in tick loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _playerPose = createDefaultPose();
const _enemyPose = createDefaultPose();

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
  gravity: number;
}

interface ProjectileSlot {
  active: boolean;
  team: 'enemy' | 'player';
  kind: 'orb' | 'arrow' | 'heavy_arrow' | 'shuriken';
  orbElement: EnemyProjectileElement;
  skinId: WeaponSkinId | null;
  chargeRatio: number;
  group: THREE.Group;
  orbGroup: THREE.Group;
  orbMesh: THREE.Mesh;
  orbShellMesh: THREE.Mesh;
  orbShellMat: THREE.MeshBasicMaterial;
  orbRing1: THREE.Mesh;
  orbRing2: THREE.Mesh;
  orbRingMat: THREE.MeshBasicMaterial;
  orbShardsGroup: THREE.Group;
  arrowGroup: THREE.Group;
  shurikenGroup: THREE.Group;
  orbMat: THREE.MeshStandardMaterial;
  arrowTipMat: THREE.MeshStandardMaterial;
  ownerEnemyId: string | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
  poiseDamage: number;
  ownerX: number;
  ownerZ: number;
  evadedByPlayer: boolean;
}

interface ShockwaveSlot {
  active: boolean;
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface LeafSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  phase: number;
  scale: number;
  r: number;
  g: number;
  b: number;
}

interface SmokePuffSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface SkyLightningSlot {
  active: boolean;
  group: THREE.Group;
  boltMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface EnemyRuntime {
  state: EnemyState;
  rig: ArticulatedActorRig;
  walkPhase: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCombatText: (evt: CombatTextEvent) => void;
  onPointsEarned?: (delta: number) => void;
  onBossDefeated?: (chapterIndex: number) => void;
  onBestiaryBossEncountered?: (archetype: EnemyArchetype) => void;
  onBestiaryBossDefeated?: (archetype: EnemyArchetype) => void;
  onSoloLocalMotion?: (motion: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    action: string;
    isBlocking: boolean;
    isParrying: boolean;
  }) => void;
  onSoloAttackHit?: (hit: { damage: number; range: number }) => void;
  onSoloHeal?: () => void;
}

export class SoulsEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private world: SanctumWorld;
  private playerRig: ArticulatedActorRig;

  // Particle InstancedMesh Pool
  private particleCount = 180;
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Projectile, Shockwave & Skin VFX Pools
  private projectiles: ProjectileSlot[] = [];
  private shockwaves: ShockwaveSlot[] = [];
  private leafCount = 96;
  private leafMesh: THREE.InstancedMesh;
  private leaves: LeafSlot[] = [];
  private leafCursor = 0;
  private smokePuffs: SmokePuffSlot[] = [];
  private skyLightnings: SkyLightningSlot[] = [];
  private sharedTexturesSet: Set<THREE.Texture>;

  // Game State
  private screen: GameScreenState = 'title';
  private outcome: 'none' | 'victory' | 'defeat' = 'none';
  private chapterIndex = 0;
  private waveIndex = 0;
  private isBossStage = false;
  private cutsceneState: BossCutsceneState | null = null;
  private waveBanner = '';
  private waveBannerTimer = 0;
  private waveClearDelay = 0;
  private bossReached = false;

  private player: PlayerStats = createInitialPlayerStats();
  private playerX = 0;
  private playerY = 0;
  private playerZ = 14.5;
  private playerVx = 0;
  private playerVy = 0;
  private playerVz = 0;
  private playerYaw = Math.PI; // Facing North (-Z) toward the sanctum & boss arch!
  private playerWalkPhase = 0;
  private playerScaleY = 1;
  private playerScaleXZ = 1;
  private grabTimer = 0;
  private grabEnemyId: string | null = null;
  private qteState: QteState | null = null;
  private qteEnemyId: string | null = null;
  private lastComboStep: 1 | 2 | 3 | 4 | 5 | 6 = 1;
  private lastAttackKey = 'light_1';
  private lastAttackWasHeavy = false;
  private equippedWeapon: PlayerWeaponId = 'sword';
  private equippedWeaponSkin: WeaponSkinId | null = null;
  private shopPoints = 0;
  private realShopProfile: ShopProfile = createDefaultShopProfile();
  private skinTestMode = false;
  private skinTestSkinId: WeaponSkinId | null = null;
  private bowChargeHeld = false;
  private bowChargeTimer = 0;
  private releaseBowQueued = false;
  private envBurnTimer = 0;
  private staminaWarningCount = 0;
  private wasGuardHeld = false;
  private pendingDaggerHeavyStaminaRefund = 0;
  private spearHeavyFollowupReady = false;
  private spearHeavyFollowupTarget: { x: number; z: number } | null = null;

  private enemies: EnemyRuntime[] = [];
  private lockedEnemyId: string | null = null;

  // Camera
  private camYaw = Math.PI; // Camera behind player looking toward -Z
  private camPitch = 0.34;
  private baseCameraFov = 55;
  private titleOrbitAngle = 0.45;
  private trauma = 0;
  private hitstopTimer = 0;
  private gameOverDelayTimer = 0;
  private pendingOutcome: 'none' | 'victory' | 'defeat' = 'none';

  // Run Metrics
  private elapsedTime = 0;
  private souls = 0;
  private parryCount = 0;
  private parryFlashSeq = 0;
  private parryFlashTimer = 0;
  private parryFlashKind: 'parry' | 'stance_break' = 'parry';
  private parryLensPulseTimer = 0;
  private perfectDodgeCount = 0;
  private enemiesDefeated = 0;
  private damageDealt = 0;
  private damageTaken = 0;
  private defeatCause: string | null = null;
  private nextCombatTextId = 1;
  private actionCue = '';
  private actionCueTimer = 0;

  // Online 1v1 Solo PvP State
  private soloMode = false;
  private soloRoomCode = '';
  private soloOpponentUid = '';
  private soloOpponentName = 'Đối Thủ';
  private soloOpponentWeapon: PlayerWeaponId = 'sword';
  private soloOpponentWeaponSkin: WeaponSkinId | null = null;
  private soloOpponentHp = 1000;
  private soloOpponentMaxHp = 1000;
  private soloOpponentX = 0;
  private soloOpponentY = 0;
  private soloOpponentZ = -10;
  private soloOpponentPrevX = 0;
  private soloOpponentPrevZ = -10;
  private soloOpponentYaw = 0;
  private soloOpponentAction: PlayerStats['action'] = 'idle';
  private soloOpponentBlocking = false;
  private soloOpponentParrying = false;
  private soloOpponentStaggerTimer = 0;
  private soloLockedOn = false;
  private soloOpponentWalkPhase = 0;
  private soloOpponentHitFlash = 0;
  private soloOpponentRig: ArticulatedActorRig | null = null;
  private soloOpponentStats: PlayerStats = createInitialPlayerStats();
  private soloMotionEmitTimer = 0;
  private lastSoloSentAction = '';
  private lastSoloSentBlocking = false;
  private lastSoloSentParrying = false;

  // Inputs
  private keysHeld = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private touchGuardHeld = false;
  private bufferedAction: 'roll' | 'jump' | 'light' | 'heavy' | 'heal' | null = null;
  private bufferTimer = 0;
  private isDraggingMouse = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Loop
  private frameId = 0;
  private lastTime = 0;
  private hudEmitTimer = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, w / Math.max(1, h), 0.1, 180);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.sharedTexturesSet = new Set([
      this.textures.metalBump,
      this.textures.contactShadow,
    ]);
    this.world = buildSanctumWorld(
      this.scene,
      this.renderer,
      this.textures,
      this.isSoftwareGl,
    );

    const initialShop = loadShopProfile();
    this.realShopProfile = initialShop;
    this.equippedWeapon = initialShop.equippedWeapon;
    this.equippedWeaponSkin = getEquippedSkinForWeapon(
      initialShop,
      initialShop.equippedWeapon,
    );
    this.shopPoints = initialShop.points;

    // Player Rig
    this.playerRig = createPlayerKnightRig(
      this.textures.metalBump,
      this.textures.contactShadow,
      this.equippedWeapon,
      this.equippedWeaponSkin,
    );
    const startGy = getChapterGroundHeight(this.chapterIndex, this.playerX, this.playerZ);
    this.playerRig.root.position.set(this.playerX, startGy, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);

    // Pooled InstancedMesh Particles
    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCount);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.particleCount; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0,
        r: 1,
        g: 0.6,
        b: 0.2,
        gravity: 0,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setRGB(1, 0.6, 0.2));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleMesh);

    // Pooled Projectiles (Multi-part Elemental Orbs, Forest Arrows & Spinning Shurikens)
    const projGeo = new THREE.SphereGeometry(0.24, 12, 10);
    const orbShellGeo = new THREE.IcosahedronGeometry(0.36, 0);
    const orbRingGeo = new THREE.TorusGeometry(0.45, 0.032, 6, 18);
    const orbShardGeo = new THREE.OctahedronGeometry(0.085, 0);
    const arrowShaftGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.92, 6);
    arrowShaftGeo.rotateX(Math.PI / 2);
    const arrowTipGeo = new THREE.ConeGeometry(0.068, 0.22, 6);
    arrowTipGeo.rotateX(Math.PI / 2);
    const arrowFletchGeo = new THREE.BoxGeometry(0.14, 0.02, 0.22);
    const shurikenBladeGeo = new THREE.BoxGeometry(0.48, 0.025, 0.11);
    const shurikenCoreGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8);
    const arrowShaftMat = new THREE.MeshStandardMaterial({
      color: 0x4b3822,
      roughness: 0.75,
    });
    const shurikenMat = new THREE.MeshStandardMaterial({
      color: 0xd0c6f2,
      emissive: 0x8d52ff,
      emissiveIntensity: 1.9,
      metalness: 0.85,
      roughness: 0.2,
    });
    for (let i = 0; i < 16; i++) {
      const group = new THREE.Group();
      const orbGroup = new THREE.Group();
      const orbMat = new THREE.MeshStandardMaterial({
        color: 0xffdd75,
        emissive: 0xff5500,
        emissiveIntensity: 3.4,
        roughness: 0.16,
      });
      const orbMesh = new THREE.Mesh(projGeo, orbMat);
      const orbShellMat = new THREE.MeshBasicMaterial({
        color: 0xff4810,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const orbShellMesh = new THREE.Mesh(orbShellGeo, orbShellMat);
      const orbRingMat = new THREE.MeshBasicMaterial({
        color: 0xffaa22,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const orbRing1 = new THREE.Mesh(orbRingGeo, orbRingMat);
      orbRing1.rotation.x = Math.PI * 0.35;
      const orbRing2 = new THREE.Mesh(orbRingGeo, orbRingMat);
      orbRing2.rotation.y = Math.PI * 0.45;
      orbRing2.rotation.x = -Math.PI * 0.28;
      const orbShardsGroup = new THREE.Group();
      for (let s = 0; s < 3; s++) {
        const ang = (s / 3) * Math.PI * 2;
        const shard = new THREE.Mesh(orbShardGeo, orbRingMat);
        shard.position.set(Math.cos(ang) * 0.48, (s - 1) * 0.12, Math.sin(ang) * 0.48);
        orbShardsGroup.add(shard);
      }
      orbGroup.add(orbMesh, orbShellMesh, orbRing1, orbRing2, orbShardsGroup);
      group.add(orbGroup);

      const arrowTipMat = new THREE.MeshStandardMaterial({
        color: 0xaaff44,
        emissive: 0x6dff24,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      });
      const arrowGroup = new THREE.Group();
      const shaft = new THREE.Mesh(arrowShaftGeo, arrowShaftMat);
      const tip = new THREE.Mesh(arrowTipGeo, arrowTipMat);
      tip.position.z = 0.52;
      const fletch = new THREE.Mesh(arrowFletchGeo, arrowTipMat);
      fletch.position.z = -0.38;
      arrowGroup.add(shaft, tip, fletch);
      arrowGroup.visible = false;
      group.add(arrowGroup);

      const shurikenGroup = new THREE.Group();
      const sb1 = new THREE.Mesh(shurikenBladeGeo, shurikenMat);
      const sb2 = new THREE.Mesh(shurikenBladeGeo, shurikenMat);
      sb2.rotation.y = Math.PI / 2;
      const sCore = new THREE.Mesh(shurikenCoreGeo, shurikenMat);
      shurikenGroup.add(sb1, sb2, sCore);
      shurikenGroup.visible = false;
      group.add(shurikenGroup);

      group.visible = false;
      this.scene.add(group);
      this.projectiles.push({
        active: false,
        team: 'enemy',
        kind: 'orb',
        orbElement: 'fire',
        skinId: null,
        chargeRatio: 0,
        group,
        orbGroup,
        orbMesh,
        orbShellMesh,
        orbShellMat,
        orbRing1,
        orbRing2,
        orbRingMat,
        orbShardsGroup,
        arrowGroup,
        shurikenGroup,
        orbMat,
        arrowTipMat,
        ownerEnemyId: null,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        damage: 28,
        poiseDamage: 28,
        ownerX: 0,
        ownerZ: 0,
        evadedByPlayer: false,
      });
    }

    // Pooled Shockwaves
    const swGeo = new THREE.RingGeometry(0.6, 1.0, 36);
    swGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const swMat = new THREE.MeshBasicMaterial({
        color: 0xff6a24,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const m = new THREE.Mesh(swGeo, swMat);
      m.visible = false;
      this.scene.add(m);
      this.shockwaves.push({
        active: false,
        mesh: m,
        life: 0,
        maxLife: 0.45,
        maxRadius: 4.5,
      });
    }

    // Pooled Falling Leaves for Nhiên Cung
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, -0.10);
    leafShape.quadraticCurveTo(0.065, 0, 0, 0.12);
    leafShape.quadraticCurveTo(-0.065, 0, 0, -0.10);
    const leafGeo = new THREE.ShapeGeometry(leafShape);
    const leafMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    this.leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, this.leafCount);
    this.leafMesh.frustumCulled = false;
    for (let i = 0; i < this.leafCount; i++) {
      this.leaves.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        phase: 0,
        scale: 1,
        r: 0.45,
        g: 0.9,
        b: 0.35,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.leafMesh.setMatrixAt(i, _dummy.matrix);
      this.leafMesh.setColorAt(i, _color.setRGB(0.45, 0.9, 0.35));
    }
    this.leafMesh.instanceMatrix.needsUpdate = true;
    if (this.leafMesh.instanceColor) {
      this.leafMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.leafMesh);

    // Pooled Black & White Smoke Puffs for Hắc Bạch Vô Thường, Black Steel Greathammer & Lion Greatbow
    const smokeGeo = new THREE.IcosahedronGeometry(0.22, 1);
    for (let i = 0; i < 48; i++) {
      const smokeMat = new THREE.MeshBasicMaterial({
        color: 0x111218,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });
      const smokeMesh = new THREE.Mesh(smokeGeo, smokeMat);
      smokeMesh.visible = false;
      this.scene.add(smokeMesh);
      this.smokePuffs.push({
        active: false,
        mesh: smokeMesh,
        mat: smokeMat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.65,
        baseScale: 1,
      });
    }

    // Pooled Sky Lightning Strikes for Dao Găm Sấm Sét Backstabs
    for (let i = 0; i < 4; i++) {
      const boltGroup = new THREE.Group();
      const boltMat = new THREE.MeshBasicMaterial({
        color: 0x9cf4ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      let prevX = 0;
      let prevZ = 0;
      const segments = 6;
      const segH = 10.5 / segments;
      for (let s = 0; s < segments; s++) {
        const nextX = s === segments - 1 ? 0 : (s % 2 === 0 ? 0.32 : -0.32);
        const nextZ = s === segments - 1 ? 0 : (s % 2 === 0 ? -0.22 : 0.22);
        const segMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.085, segH * 1.15, 5),
          boltMat,
        );
        segMesh.position.set(
          (prevX + nextX) * 0.5,
          s * segH + segH * 0.5,
          (prevZ + nextZ) * 0.5,
        );
        segMesh.rotation.z = Math.atan2(prevX - nextX, segH);
        segMesh.rotation.x = Math.atan2(nextZ - prevZ, segH);
        boltGroup.add(segMesh);
        prevX = nextX;
        prevZ = nextZ;
      }
      boltGroup.visible = false;
      this.scene.add(boltGroup);
      this.skyLightnings.push({
        active: false,
        group: boltGroup,
        boltMat,
        life: 0,
        maxLife: 0.32,
      });
    }

    // Spawn ambient preview wave for title screen & snap camera above terrain
    this.spawnWave(0, false);
    this.snapCameraNow();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.bindInputEvents();

    document.body.dataset.state = 'title';
    this.emitHudSnapshot();

    this.lastTime = performance.now();
    this.tick();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    // Slightly wider vertical FOV in portrait so melee combat stays readable
    this.baseCameraFov = w < h ? 64 : 55;
    this.camera.fov =
      this.baseCameraFov +
      computeParryLensFovOffset(this.parryLensPulseTimer, this.parryFlashKind);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.render(this.scene, this.camera);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Tab'
    ) {
      e.preventDefault();
    }

    if (this.screen === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewRun();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'playing') {
        this.setPaused(true);
      } else if (this.screen === 'paused') {
        this.setPaused(false);
      }
      return;
    }

    if (code === 'KeyM') {
      soulsAudio.toggleMute();
      return;
    }

    if (this.screen !== 'playing') return;

    if (this.cutsceneState?.active) {
      if (code === 'Space' || code === 'Enter' || code === 'KeyE' || code === 'KeyF') {
        this.skipCutscene();
      }
      return;
    }

    const wasHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!wasHeld) {
      soulsAudio.unlock();
      if (this.qteState?.active) {
        if (
          code === 'Space' ||
          code === 'KeyJ' ||
          code === 'KeyK' ||
          code === 'KeyC' ||
          code === 'KeyF' ||
          code === 'KeyR' ||
          code === 'KeyE' ||
          code === 'KeyQ' ||
          code === 'Enter' ||
          code === 'KeyW' ||
          code === 'KeyA' ||
          code === 'KeyS' ||
          code === 'KeyD' ||
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight'
        ) {
          this.mashQte();
        }
        return;
      }
      if (code === 'Space') {
        this.queueAction('roll');
      } else if (code === 'KeyC') {
        this.queueAction('jump');
      } else if (code === 'KeyJ') {
        if (this.equippedWeapon === 'bow') {
          this.setBowChargeHeld(true);
        } else {
          this.queueAction('light');
        }
      } else if (code === 'KeyK') {
        this.queueAction('heavy');
      } else if (code === 'KeyR' || code === 'KeyF' || code === 'KeyH') {
        this.queueAction('heal');
      } else if (code === 'Tab' || code === 'KeyQ' || code === 'KeyE') {
        this.toggleLockOn();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    if (e.code === 'KeyJ' && this.equippedWeapon === 'bow') {
      this.setBowChargeHeld(false);
    }
  };

  private onWindowBlur = (): void => {
    this.keysHeld.clear();
    this.touchGuardHeld = false;
    this.bowChargeHeld = false;
    this.releaseBowQueued = false;
    this.isDraggingMouse = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
  };

  private onPointerDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing') return;
    if (this.cutsceneState?.active) return;
    soulsAudio.unlock();
    if (this.qteState?.active) {
      if (e.button === 0 || e.button === 2) {
        this.mashQte();
      }
      return;
    }
    if (e.button === 0) {
      this.isDraggingMouse = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      // Only trigger light attack / bow charge on canvas click
      if (e.target === this.renderer.domElement) {
        if (this.equippedWeapon === 'bow') {
          this.setBowChargeHeld(true);
        } else {
          this.queueAction('light');
        }
      }
    } else if (e.button === 2) {
      this.queueAction('heavy');
    } else if (e.button === 1) {
      e.preventDefault();
      this.toggleLockOn();
    }
  };

  private onPointerMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing') return;
    const rotated =
      typeof document !== 'undefined' &&
      document.documentElement.dataset.landscapeRotate === 'true';
    if (document.pointerLockElement === this.renderer.domElement) {
      const mapped = mapPointerDeltaForRotation(e.movementX, e.movementY, rotated);
      this.addCameraOrbitDelta(mapped.dx, mapped.dy);
    } else if (this.isDraggingMouse) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      const mapped = mapPointerDeltaForRotation(dx, dy, rotated);
      this.addCameraOrbitDelta(mapped.dx, mapped.dy);
    }
  };

  private onPointerUp = (e: MouseEvent): void => {
    this.isDraggingMouse = false;
    if (e.button === 0 && this.equippedWeapon === 'bow' && this.bowChargeHeld) {
      this.setBowChargeHeld(false);
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.screen === 'playing') {
      e.preventDefault();
    }
  };

  private onWindowQteMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.cutsceneState?.active) return;
    if (!this.qteState?.active) return;
    if (e.button !== 0) return;
    if (e.target === this.renderer.domElement) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button')) return;
    this.mashQte();
  };

  private bindInputEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('mousedown', this.onWindowQteMouseDown);
    document.addEventListener('visibilitychange', this.onWindowBlur);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onPointerDown);
    window.addEventListener('mousemove', this.onPointerMove);
    window.addEventListener('mouseup', this.onPointerUp);
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private unbindInputEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('mousedown', this.onWindowQteMouseDown);
    document.removeEventListener('visibilitychange', this.onWindowBlur);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onPointerDown);
    window.removeEventListener('mousemove', this.onPointerMove);
    window.removeEventListener('mouseup', this.onPointerUp);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  // Public API for React UI & Mobile Touch Overlay
  public setVirtualJoystick(nx: number, ny: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, nx));
    this.virtualMoveY = Math.max(-1, Math.min(1, ny));
  }

  public addCameraOrbitDelta(dx: number, dy: number): void {
    if (this.lockedEnemyId || this.soloLockedOn) return;
    this.camYaw = normalizeAngle(this.camYaw - dx * 0.0052);
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0038, 0.12, 0.88);
  }

  public setGuardHeld(held: boolean): void {
    if (held) soulsAudio.unlock();
    this.touchGuardHeld = held;
  }

  public setBowChargeHeld(held: boolean): void {
    if (this.screen !== 'playing' || this.cutsceneState?.active) return;
    if (held) soulsAudio.unlock();
    if (this.qteState?.active) {
      if (held) this.mashQte();
      return;
    }
    if (this.equippedWeapon !== 'bow') {
      if (held) this.queueAction('light');
      return;
    }
    if (held) {
      // Do not allow bow ground/jump attack while airborne
      if (this.playerY > 0.2 || this.player.action === 'jump') return;
      this.bowChargeHeld = true;
      this.releaseBowQueued = false;
    } else {
      if (this.bowChargeHeld || this.player.action === 'bow_charge') {
        this.bowChargeHeld = false;
        this.releaseBowQueued = true;
      }
    }
  }

  public syncShopProfile(profile: ShopProfile): void {
    const cleanProfile = sanitizeShopProfile(profile);
    this.realShopProfile = cleanProfile;
    this.shopPoints = cleanProfile.points;
    if (this.skinTestMode) {
      this.emitHudSnapshot();
      return;
    }
    const loadout = resolveCombatLoadout({
      mode: 'play',
      realProfile: this.realShopProfile,
    });
    if (
      loadout.weaponId !== this.equippedWeapon ||
      loadout.skinId !== this.equippedWeaponSkin
    ) {
      this.setEquippedWeapon(loadout.weaponId, loadout.skinId);
    } else {
      this.emitHudSnapshot();
    }
  }

  private restoreRealShopLoadout(): void {
    const loadout = resolveCombatLoadout({
      mode: 'play',
      realProfile: this.realShopProfile,
    });
    if (
      this.equippedWeapon !== loadout.weaponId ||
      this.equippedWeaponSkin !== loadout.skinId
    ) {
      this.setEquippedWeapon(loadout.weaponId, loadout.skinId);
    }
  }

  private getActiveAttackSpeedMult(): number {
    return getEffectiveWeaponAttackSpeedMult(this.player, this.equippedWeapon);
  }

  public setEquippedWeapon(
    weaponId: PlayerWeaponId,
    weaponSkinId: WeaponSkinId | null = this.equippedWeaponSkin,
  ): void {
    if (
      this.equippedWeapon === weaponId &&
      this.equippedWeaponSkin === weaponSkinId
    ) {
      return;
    }
    const weaponChanged = this.equippedWeapon !== weaponId;
    this.equippedWeapon = weaponId;
    this.equippedWeaponSkin = weaponSkinId;
    if (weaponChanged) {
      this.player.daggerDodgeStacks = 0;
      this.player.daggerSpeedBuffTimer = 0;
      this.bowChargeHeld = false;
      this.bowChargeTimer = 0;
      this.releaseBowQueued = false;
    }

    this.scene.remove(this.playerRig.root);
    disposeObjectResources(this.playerRig.root, this.sharedTexturesSet);
    this.playerRig = createPlayerKnightRig(
      this.textures.metalBump,
      this.textures.contactShadow,
      this.equippedWeapon,
      this.equippedWeaponSkin,
    );
    const eqGy = getChapterGroundHeight(
      this.chapterIndex,
      this.playerX,
      this.playerZ,
      this.isBossStage,
    );
    this.playerRig.root.position.set(this.playerX, eqGy + this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);
    this.animatePlayerRig(0.016, 0);
    this.renderer.render(this.scene, this.camera);
    this.emitHudSnapshot();
  }

  public mashQte(): void {
    if (this.screen !== 'playing' || !this.qteState || !this.qteState.active) return;
    soulsAudio.unlock();
    const completed = advanceQteMash(this.qteState);
    if (!completed) {
      soulsHaptics.trigger('qte_mash');
    }
    this.spawnParticles(this.playerX, 1.35, this.playerZ, 6, 0.9, 1.0, 0.45, 3.8);
    if (completed) {
      this.resolveQteSuccess();
    } else {
      this.emitHudSnapshot();
    }
  }

  public triggerAction(
    act: 'light' | 'heavy' | 'jump' | 'roll' | 'heal' | 'lockon',
  ): void {
    if (this.screen !== 'playing' || this.cutsceneState?.active) return;
    soulsAudio.unlock();
    if (this.qteState?.active && act !== 'lockon') {
      this.mashQte();
      return;
    }
    if (act === 'lockon') {
      this.toggleLockOn();
    } else if (act === 'light' && this.equippedWeapon === 'bow') {
      this.setBowChargeHeld(true);
      this.releaseBowQueued = true;
    } else {
      this.queueAction(act);
    }
  }

  public setPreviewChapter(chapterIdx: number): void {
    const safeIdx = Math.max(0, Math.min(CAMPAIGN_CHAPTERS.length - 1, chapterIdx));
    soulsAudio.setAmbientChapter(safeIdx);
    if (this.chapterIndex === safeIdx) return;
    this.chapterIndex = safeIdx;
    this.isBossStage = false;
    this.world.setChapterTheme(this.chapterIndex, false);
    if (this.screen === 'title') {
      this.spawnWave(0, false);
      this.emitHudSnapshot();
    }
  }

  public startSkinTest(skinId: WeaponSkinId): void {
    soulsAudio.unlock();
    soulsAudio.setAmbientChapter(0);
    soulsAudio.setAmbientContext('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (this.soloOpponentRig) {
      this.scene.remove(this.soloOpponentRig.root);
      disposeObjectResources(this.soloOpponentRig.root, this.sharedTexturesSet);
      this.soloOpponentRig = null;
    }
    this.soloMode = false;
    this.soloRoomCode = '';

    this.keysHeld.clear();
    this.touchGuardHeld = false;
    this.bowChargeHeld = false;
    this.bowChargeTimer = 0;
    this.releaseBowQueued = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.bufferedAction = null;
    this.bufferTimer = 0;

    this.skinTestMode = true;
    this.skinTestSkinId = skinId;
    this.chapterIndex = 0;

    const loadout = resolveCombatLoadout({
      mode: 'skin_test',
      realProfile: this.realShopProfile,
      testSkinId: skinId,
    });
    this.setEquippedWeapon(loadout.weaponId, loadout.skinId);

    this.player = createInitialPlayerStats();
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 14.5;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerYaw = Math.PI;
    this.grabTimer = 0;
    this.grabEnemyId = null;
    this.qteState = null;
    this.qteEnemyId = null;
    this.cutsceneState = null;
    this.lastComboStep = 1;
    this.lastAttackWasHeavy = false;
    this.camYaw = Math.PI;
    this.camPitch = 0.34;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.gameOverDelayTimer = 0;
    this.pendingOutcome = 'none';
    this.lockedEnemyId = null;
    this.envBurnTimer = 0;
    this.staminaWarningCount = 0;
    this.wasGuardHeld = false;
    this.pendingDaggerHeavyStaminaRefund = 0;
    this.spearHeavyFollowupReady = false;
    this.spearHeavyFollowupTarget = null;
    this.elapsedTime = 0;
    this.souls = 0;
    this.parryCount = 0;
    this.parryFlashTimer = 0;
    this.parryLensPulseTimer = 0;
    this.perfectDodgeCount = 0;
    this.enemiesDefeated = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;
    this.defeatCause = null;
    this.bossReached = false;

    this.screen = 'playing';
    this.outcome = 'none';
    document.body.dataset.state = 'playing';

    this.clearProjectiles();
    this.spawnWave(0, false);
    const skinDef = WEAPON_SKIN_CATALOG[skinId];
    this.waveBanner = `PHÒNG THỬ SKIN · ${skinDef.name.toUpperCase()}`;
    this.waveBannerTimer = 1.5;
    this.snapCameraNow();
    this.animatePlayerRig(0.016, 0);
    this.renderer.render(this.scene, this.camera);
    this.emitHudSnapshot();
  }

  public switchSkinTest(skinId: WeaponSkinId): void {
    if (!this.skinTestMode) {
      this.startSkinTest(skinId);
      return;
    }
    this.skinTestSkinId = skinId;
    const loadout = resolveCombatLoadout({
      mode: 'skin_test',
      realProfile: this.realShopProfile,
      testSkinId: skinId,
    });
    this.setEquippedWeapon(loadout.weaponId, loadout.skinId);
    this.player.hp = this.player.maxHp;
    this.player.ghostHp = this.player.maxHp;
    this.player.stamina = this.player.maxStamina;
    this.player.ghostStamina = this.player.maxStamina;
    this.player.flasks = this.player.maxFlasks;

    const skinDef = WEAPON_SKIN_CATALOG[skinId];
    this.waveBanner = `PHÒNG THỬ SKIN · ${skinDef.name.toUpperCase()}`;
    this.waveBannerTimer = 1.4;
    this.emitHudSnapshot();
  }

  public startNewRun(startChapter = 0, startAtStage = 0): void {
    soulsAudio.unlock();
    soulsAudio.pauseAmbient(false);

    // Clear active DOM focus so Space/Enter never re-click buttons
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    this.skinTestMode = false;
    this.skinTestSkinId = null;
    this.soloMode = false;
    this.soloRoomCode = '';
    this.soloLockedOn = false;
    this.soloOpponentStaggerTimer = 0;
    this.soloOpponentParrying = false;
    this.restoreRealShopLoadout();

    this.keysHeld.clear();
    this.touchGuardHeld = false;
    this.bowChargeHeld = false;
    this.bowChargeTimer = 0;
    this.releaseBowQueued = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.bufferedAction = null;
    this.bufferTimer = 0;

    this.chapterIndex = Math.max(0, Math.min(CAMPAIGN_CHAPTERS.length - 1, startChapter));
    soulsAudio.setAmbientChapter(this.chapterIndex);
    soulsAudio.setAmbientContext('playing');

    this.player = createInitialPlayerStats();
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 14.5;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerYaw = Math.PI;
    this.grabTimer = 0;
    this.grabEnemyId = null;
    this.qteState = null;
    this.qteEnemyId = null;
    this.cutsceneState = null;
    this.lastComboStep = 1;
    this.lastAttackWasHeavy = false;
    this.camYaw = Math.PI;
    this.camPitch = 0.34;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.parryFlashTimer = 0;
    this.parryLensPulseTimer = 0;
    this.gameOverDelayTimer = 0;
    this.pendingOutcome = 'none';
    this.lockedEnemyId = null;
    this.envBurnTimer = 0;
    this.staminaWarningCount = 0;
    this.wasGuardHeld = false;
    this.pendingDaggerHeavyStaminaRefund = 0;
    this.spearHeavyFollowupReady = false;
    this.spearHeavyFollowupTarget = null;

    this.defeatCause = null;
    if (startAtStage === 0) {
      this.elapsedTime = 0;
      this.souls = 0;
      this.parryCount = 0;
      this.perfectDodgeCount = 0;
      this.enemiesDefeated = 0;
      this.damageDealt = 0;
      this.damageTaken = 0;
      this.bossReached = false;
    }

    this.screen = 'playing';
    this.outcome = 'none';
    document.body.dataset.state = 'playing';

    this.clearProjectiles();
    this.spawnWave(startAtStage, true);
    if (!(this.cutsceneState as BossCutsceneState | null)?.active) {
      this.snapCameraNow();
    }
    this.emitHudSnapshot();
  }

  public retryBoss(): void {
    this.startNewRun(this.chapterIndex, this.waveIndex);
  }

  public setPaused(paused: boolean): void {
    if (this.screen !== 'playing' && this.screen !== 'paused') return;
    this.screen = paused ? 'paused' : 'playing';
    document.body.dataset.state = this.screen;
    soulsAudio.pauseAmbient(paused);
    if (paused) {
      soulsHaptics.stop();
      this.keysHeld.clear();
      this.touchGuardHeld = false;
      this.bowChargeHeld = false;
      this.releaseBowQueued = false;
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public returnToTitle(): void {
    soulsHaptics.stop();
    if (this.soloOpponentRig) {
      this.scene.remove(this.soloOpponentRig.root);
      this.soloOpponentRig = null;
    }
    this.soloMode = false;
    this.soloRoomCode = '';
    this.soloLockedOn = false;
    this.soloOpponentStaggerTimer = 0;
    this.soloOpponentParrying = false;
    this.skinTestMode = false;
    this.skinTestSkinId = null;
    this.parryFlashTimer = 0;
    this.parryLensPulseTimer = 0;
    this.camera.fov = this.baseCameraFov;
    this.camera.updateProjectionMatrix();
    this.restoreRealShopLoadout();
    this.screen = 'title';
    this.outcome = 'none';
    this.defeatCause = null;
    document.body.dataset.state = 'title';
    soulsAudio.setAmbientChapter(this.chapterIndex);
    soulsAudio.setAmbientContext('title');
    document.exitPointerLock?.();
    this.keysHeld.clear();
    this.touchGuardHeld = false;
    this.bowChargeHeld = false;
    this.bowChargeTimer = 0;
    this.releaseBowQueued = false;
    this.player = createInitialPlayerStats();
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 14.5;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerYaw = Math.PI;
    this.grabTimer = 0;
    this.grabEnemyId = null;
    this.qteState = null;
    this.qteEnemyId = null;
    this.cutsceneState = null;
    this.isBossStage = false;
    this.envBurnTimer = 0;
    this.pendingDaggerHeavyStaminaRefund = 0;
    this.spearHeavyFollowupReady = false;
    this.spearHeavyFollowupTarget = null;
    this.spawnWave(0, false);
    this.emitHudSnapshot();
  }

  public startSoloPvpMatch(params: {
    roomCode: string;
    localIsHost: boolean;
    localWeapon: PlayerWeaponId;
    localWeaponSkin?: WeaponSkinId | null;
    opponentUid: string;
    opponentName: string;
    opponentWeapon: PlayerWeaponId;
    opponentWeaponSkin?: WeaponSkinId | null;
    localHp: number;
    opponentHp: number;
    maxHp: number;
  }): void {
    soulsAudio.unlock();
    soulsAudio.pauseAmbient(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
    }
    this.enemies = [];
    this.lockedEnemyId = null;
    this.cutsceneState = null;
    this.qteState = null;
    this.qteEnemyId = null;
    this.grabTimer = 0;
    this.grabEnemyId = null;
    this.clearProjectiles();

    if (this.soloOpponentRig) {
      this.scene.remove(this.soloOpponentRig.root);
      disposeObjectResources(this.soloOpponentRig.root, this.sharedTexturesSet);
      this.soloOpponentRig = null;
    }

    this.skinTestMode = false;
    this.skinTestSkinId = null;
    this.soloMode = true;
    this.soloRoomCode = params.roomCode;
    this.soloOpponentUid = params.opponentUid;
    this.soloOpponentName = params.opponentName;
    this.soloOpponentWeapon = params.opponentWeapon;
    this.soloOpponentWeaponSkin = params.opponentWeaponSkin ?? null;
    this.soloOpponentHp = params.opponentHp;
    this.soloOpponentMaxHp = params.maxHp;
    this.soloOpponentX = 0;
    this.soloOpponentY = 0;
    this.soloOpponentZ = params.localIsHost ? -10 : 10;
    this.soloOpponentPrevX = this.soloOpponentX;
    this.soloOpponentPrevZ = this.soloOpponentZ;
    this.soloOpponentYaw = params.localIsHost ? 0 : Math.PI;
    this.soloOpponentAction = 'idle';
    this.soloOpponentBlocking = false;
    this.soloOpponentParrying = false;
    this.soloOpponentStaggerTimer = 0;
    this.soloLockedOn = false;
    this.soloOpponentWalkPhase = 0;
    this.soloOpponentHitFlash = 0;
    this.lastSoloSentAction = '';
    this.lastSoloSentBlocking = false;
    this.lastSoloSentParrying = false;
    this.soloOpponentStats = createInitialPlayerStats();
    this.soloOpponentStats.maxHp = params.maxHp;
    this.soloOpponentStats.hp = params.opponentHp;

    this.chapterIndex = 0;
    this.isBossStage = false;
    this.world.setChapterTheme(0, false);
    this.world.resetBossCutsceneProps();

    this.player = createInitialPlayerStats();
    this.player.maxHp = params.maxHp;
    this.player.hp = params.localHp;
    this.player.ghostHp = params.localHp;
    this.pendingDaggerHeavyStaminaRefund = 0;
    this.spearHeavyFollowupReady = false;
    this.spearHeavyFollowupTarget = null;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = params.localIsHost ? 10 : -10;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerYaw = params.localIsHost ? Math.PI : 0;
    this.camYaw = this.playerYaw;
    this.camPitch = 0.34;

    const soloLoadout = resolveCombatLoadout({
      mode: 'solo',
      realProfile: this.realShopProfile,
      soloWeapon: params.localWeapon,
      soloSkinId: params.localWeaponSkin ?? null,
    });
    if (
      this.equippedWeapon !== soloLoadout.weaponId ||
      this.equippedWeaponSkin !== soloLoadout.skinId
    ) {
      this.setEquippedWeapon(soloLoadout.weaponId, soloLoadout.skinId);
    }

    const oppRig = createPlayerKnightRig(
      this.textures.metalBump,
      this.textures.contactShadow,
      params.opponentWeapon,
      this.soloOpponentWeaponSkin,
    );
    if (oppRig.capePivot) {
      oppRig.capePivot.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          const cloned = (m.material as THREE.MeshStandardMaterial).clone();
          cloned.color.setHex(0x1f5299);
          m.material = cloned;
        }
      });
    }
    oppRig.root.position.set(this.soloOpponentX, 0, this.soloOpponentZ);
    oppRig.root.rotation.y = this.soloOpponentYaw;
    this.scene.add(oppRig.root);
    this.soloOpponentRig = oppRig;

    this.screen = 'playing';
    this.outcome = 'none';
    this.pendingOutcome = 'none';
    this.defeatCause = null;
    this.waveBanner = `SOLO 1VS1 · ${params.opponentName}`;
    this.waveBannerTimer = 2.6;
    this.setCue('TRẬN ĐẤU SOLO 1VS1 BẮT ĐẦU!', 2.2);
    document.body.dataset.state = 'playing';
    this.snapCameraNow();
    this.emitHudSnapshot();
  }

  public updateRemoteSoloOpponent(motion: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    action: string;
    isBlocking: boolean;
    isParrying?: boolean;
    hp?: number;
    maxHp?: number;
  }): void {
    if (!this.soloMode) return;
    this.soloOpponentX = motion.x;
    this.soloOpponentY = motion.y;
    this.soloOpponentZ = motion.z;
    this.soloOpponentYaw = motion.yaw;
    this.soloOpponentAction = (motion.action as PlayerStats['action']) || 'idle';
    this.soloOpponentBlocking = motion.isBlocking;
    this.soloOpponentParrying = Boolean(motion.isParrying);
    if (typeof motion.hp === 'number') {
      this.soloOpponentHp = Math.max(0, motion.hp);
      if (this.soloOpponentHp <= 0) {
        this.soloLockedOn = false;
      }
    }
    if (typeof motion.maxHp === 'number' && motion.maxHp > 0) {
      this.soloOpponentMaxHp = motion.maxHp;
    }
  }

  public syncSoloRoomHp(
    localHp: number,
    opponentHp: number,
    maxHp: number,
    localFlasks?: number,
  ): void {
    if (!this.soloMode) return;
    this.player.maxHp = maxHp;
    this.player.hp = Math.max(0, Math.min(maxHp, localHp));
    if (typeof localFlasks === 'number' && Number.isFinite(localFlasks)) {
      this.player.flasks = Math.max(0, Math.min(this.player.maxFlasks, localFlasks));
    }
    this.soloOpponentMaxHp = maxHp;
    this.soloOpponentHp = Math.max(0, Math.min(maxHp, opponentHp));
    if (this.soloOpponentHp <= 0) {
      this.soloLockedOn = false;
    }
    this.emitHudSnapshot();
  }

  public notifySoloHealFx(
    healerIsLocal: boolean,
    healed: number,
    newHp: number,
  ): void {
    if (!this.soloMode) return;
    if (healerIsLocal) {
      this.player.hp = Math.max(0, Math.min(this.player.maxHp, newHp));
    } else {
      this.soloOpponentHp = Math.max(0, Math.min(this.soloOpponentMaxHp, newHp));
      soulsAudio.playHeal();
      this.spawnParticles(
        this.soloOpponentX,
        1.0,
        this.soloOpponentZ,
        18,
        1.0,
        0.78,
        0.25,
        3.2,
        -1.5,
        0.08,
      );
      if (healed > 0) {
        this.emitCombatText(
          `+${healed}`,
          'heal',
          this.soloOpponentX,
          2.1,
          this.soloOpponentZ,
        );
      }
    }
    this.emitHudSnapshot();
  }

  public notifySoloHitFx(
    attackerIsLocal: boolean,
    damage: number,
    blocked: boolean,
    parried = false,
    stunMs = 0,
  ): void {
    if (!this.soloMode) return;
    if (parried) {
      if (attackerIsLocal) {
        // Local player got parried by the opponent!
        const stunSec = Math.max(0.45, stunMs / 1000);
        this.player.action = 'stagger';
        this.player.actionTimer = 0;
        this.player.actionDuration = stunSec;
        this.player.iFrameActive = false;
        this.player.parryActive = false;
        this.bowChargeHeld = false;
        this.releaseBowQueued = false;
        this.trauma = Math.min(1, this.trauma + 0.54);
        soulsAudio.playParry();
        soulsHaptics.trigger('damage_heavy');
        this.spawnShockwave(this.playerX, this.playerZ, 2.0, 0xffb84a);
        this.spawnParticles(this.playerX, 1.3, this.playerZ, 20, 1.0, 0.72, 0.25, 5.8);
        this.setCue('BỊ ĐỐI THỦ PHẢN ĐÒN!', 1.3);
        this.emitCombatText('BỊ PHẢN ĐÒN!', 'player_hit', this.playerX, 2.2, this.playerZ);
      } else {
        // Local player parried the opponent's attack!
        this.player.parrySuccessTimer = 0.36;
        this.parryCount += 1;
        this.hitstopTimer = 0.085;
        this.soloOpponentStaggerTimer = stunMs > 0 ? stunMs / 1000 : 1.05;
        this.triggerParryVisualFx('parry');
        soulsAudio.playParry();
        soulsHaptics.trigger('parry');
        this.trauma = Math.min(1, this.trauma + 0.26);
        this.spawnShockwave(this.soloOpponentX, this.soloOpponentZ, 2.3, 0xffd266);
        this.spawnParticles(this.soloOpponentX, 1.35, this.soloOpponentZ, 24, 1.0, 0.86, 0.32, 6.4);
        this.setCue('PHẢN ĐÒN THÀNH CÔNG!', 1.2);
        this.emitCombatText('PHẢN ĐÒN!', 'parry', this.soloOpponentX, 2.25, this.soloOpponentZ);
      }
      this.emitHudSnapshot();
      return;
    }

    if (attackerIsLocal) {
      this.soloOpponentHitFlash = 0.12;
      if (blocked) {
        soulsAudio.playBlock();
        soulsHaptics.trigger('block');
        this.spawnParticles(this.soloOpponentX, 1.25, this.soloOpponentZ, 12, 0.85, 0.9, 1.0, 5.0);
        this.emitCombatText(`${damage} (ĐỠ)`, 'blocked', this.soloOpponentX, 2.2, this.soloOpponentZ);
      } else {
        soulsAudio.playHit(damage >= 48, false);
        soulsHaptics.trigger(damage >= 48 ? 'hit_heavy' : 'hit_light');
        this.trauma = Math.min(1, this.trauma + 0.34);
        this.spawnParticles(this.soloOpponentX, 1.25, this.soloOpponentZ, 18, 1.0, 0.32, 0.16, 6.0);
        this.emitCombatText(`-${damage}`, damage >= 48 ? 'crit' : 'damage', this.soloOpponentX, 2.2, this.soloOpponentZ);
      }
    } else {
      this.player.hitFlashTimer = 0.12;
      if (blocked) {
        soulsAudio.playBlock();
        soulsHaptics.trigger('block');
        this.spawnParticles(this.playerX, 1.25, this.playerZ, 12, 0.85, 0.9, 1.0, 5.0);
        this.emitCombatText(`ĐỠ (-${damage})`, 'blocked', this.playerX, 2.1, this.playerZ);
      } else {
        soulsAudio.playPlayerHurt();
        soulsHaptics.trigger(damage >= 40 ? 'damage_heavy' : 'damage_light');
        this.trauma = Math.min(1, this.trauma + 0.48);
        this.spawnParticles(this.playerX, 1.2, this.playerZ, 16, 0.92, 0.14, 0.14, 5.4);
        this.emitCombatText(`-${damage}`, 'player_hit', this.playerX, 2.1, this.playerZ);
      }
    }
    this.emitHudSnapshot();
  }

  public exitSoloPvpMatch(): void {
    this.returnToTitle();
  }

  private clearProjectiles(): void {
    for (const p of this.projectiles) {
      p.active = false;
      p.group.visible = false;
    }
    for (const s of this.shockwaves) {
      s.active = false;
      s.mesh.visible = false;
    }
  }

  private spawnWave(idx: number, allowCutscene = false): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
    }
    this.enemies = [];
    this.lockedEnemyId = null;

    const chapter = CAMPAIGN_CHAPTERS[this.chapterIndex];
    this.waveIndex = Math.max(0, Math.min(chapter.stages.length - 1, idx));
    const waveDef = chapter.stages[this.waveIndex];
    this.isBossStage = Boolean(waveDef.isBossStage);
    this.world.setChapterTheme(this.chapterIndex, this.isBossStage);
    this.world.resetBossCutsceneProps();
    soulsAudio.setAmbientChapter(this.chapterIndex);

    if (waveDef.isBossStage || waveDef.isMiniBossStage) {
      this.bossReached = true;
    }
    this.waveBanner = `${chapter.title} · ${waveDef.title}`;
    this.waveBannerTimer = 3.0;
    this.waveClearDelay = 0;

    waveDef.spawns.forEach((sp, i) => {
      const state = createEnemyForWave(
        `c${this.chapterIndex}_w${this.waveIndex}_e${i}`,
        sp.archetype,
        sp.x,
        sp.z,
      );
      if (
        this.screen === 'playing' &&
        !this.skinTestMode &&
        !this.soloMode &&
        (state.isBoss || state.isMiniBoss)
      ) {
        this.callbacks.onBestiaryBossEncountered?.(state.archetype);
      }
      const rig = createEnemyRig(
        sp.archetype,
        this.textures.metalBump,
        this.textures.contactShadow,
      );
      const eGy = getChapterGroundHeight(
        this.chapterIndex,
        state.x,
        state.z,
        this.isBossStage,
      );
      rig.root.position.set(state.x, eGy, state.z);
      rig.root.rotation.y = state.yaw;
      this.scene.add(rig.root);
      this.enemies.push({ state, rig, walkPhase: Math.random() * 6 });
    });

    // Auto lock onto primary Boss or Mini-Boss on stage entry
    const primaryBoss = this.enemies.find((e) => e.state.isBoss || e.state.isMiniBoss);
    if (primaryBoss) {
      this.lockedEnemyId = primaryBoss.state.id;
    }

    if (allowCutscene && this.isBossStage && this.screen === 'playing') {
      this.beginBossCutscene();
    }
  }

  private setBossCutsceneArrowVisual(rig: ArticulatedActorRig, showArrow: boolean): void {
    if (!rig.cutsceneArrowMesh) return;
    for (const child of rig.weaponPivot.children) {
      child.visible = showArrow ? child === rig.cutsceneArrowMesh : child !== rig.cutsceneArrowMesh;
    }
  }

  private beginBossCutscene(): void {
    this.cutsceneState = createBossCutsceneState(this.chapterIndex);
    this.keysHeld.clear();
    this.touchGuardHeld = false;
    this.bowChargeHeld = false;
    this.releaseBowQueued = false;
    this.bufferedAction = null;
    this.bufferTimer = 0;
    this.player.action = 'idle';
    this.player.actionTimer = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerY = 0;
    this.waveBannerTimer = 0;

    const bossRuntime = this.enemies.find((e) => e.state.isBoss) ?? this.enemies[0];
    if (bossRuntime) {
      this.setBossCutsceneArrowVisual(bossRuntime.rig, false);
      if (this.chapterIndex === 1 && bossRuntime.rig.eyeMat) {
        bossRuntime.rig.eyeMat.color.setHex(0x6fe3ff);
        bossRuntime.rig.eyeMat.emissive.setHex(0x1f82b8);
        bossRuntime.rig.eyeMat.emissiveIntensity = 1.2;
      }
    }

    // Initialize frame-0 cutscene poses and camera immediately
    this.applyCutsceneFrame(0.016, true);
    this.emitHudSnapshot();
  }

  public skipCutscene(): void {
    if (!this.cutsceneState || !this.cutsceneState.active) return;
    this.finalizeBossCutscene(true);
  }

  private finalizeBossCutscene(wasSkipped: boolean): void {
    const cs = this.cutsceneState;
    if (!cs) return;
    const ch = cs.chapterIndex;
    const endBeat = evaluateBossCutsceneBeats(ch, cs.duration);
    this.cutsceneState = null;

    if (wasSkipped && ch === 1 && !cs.firedEvents.iceShatter) {
      this.world.triggerIceShatter();
    }

    const bossRuntime = this.enemies.find((e) => e.state.isBoss) ?? this.enemies[0];
    this.playerX = endBeat.playerX;
    this.playerZ = endBeat.playerZ;
    this.playerY = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerVz = 0;
    this.playerYaw = Math.PI;
    this.player.action = 'idle';
    this.player.actionTimer = 0;

    if (bossRuntime) {
      bossRuntime.state.x = endBeat.bossX;
      bossRuntime.state.z = endBeat.bossZ;
      bossRuntime.state.yaw = 0;
      bossRuntime.state.vx = 0;
      bossRuntime.state.vz = 0;
      bossRuntime.state.action = 'approach';
      bossRuntime.state.actionTimer = 0;
      bossRuntime.state.attackCooldown = 0.85;

      this.setBossCutsceneArrowVisual(bossRuntime.rig, false);
      if (ch === 1 && bossRuntime.rig.eyeMat) {
        bossRuntime.rig.eyeMat.color.setHex(0x88f7ff);
        bossRuntime.rig.eyeMat.emissive.setHex(0x22eeff);
        bossRuntime.rig.eyeMat.emissiveIntensity = 3.4;
      }
    }

    this.world.updateBossCutsceneProps({
      chapterIndex: ch,
      active: false,
      elapsedSec: this.elapsedTime,
      dt: 0.016,
      crackProgress: 1,
      iceBlockVisible: false,
      iceShattered: ch === 1,
      bushPartAmount: ch === 3 ? 1 : 0,
      cutsceneArrowVisible: false,
      cutsceneArrowProgress: 1,
      lakeRippleIntensity: 0,
      playerZ: this.playerZ,
    });

    this.camYaw = Math.PI;
    this.camPitch = 0.34;
    this.snapCameraNow();
    this.waveBannerTimer = 2.6;
    if (isChapterBossLavaArena(this.chapterIndex, this.isBossStage)) {
      this.setCue('CHÚ Ý: SÔNG DUNG NHAM QUANH ĐẢO — RƠI LÀ CHẾT!', 2.6);
    }
    this.emitHudSnapshot();
  }

  private applyCutsceneFrame(dt: number, snapCamera: boolean): void {
    const cs = this.cutsceneState;
    if (!cs) return;
    const ch = cs.chapterIndex;
    const t = cs.timer;
    const beat = evaluateBossCutsceneBeats(ch, t);

    // Player placement & articulated pose
    const prevPx = this.playerX;
    const prevPz = this.playerZ;
    this.playerX = beat.playerX;
    this.playerZ = beat.playerZ;
    this.playerY = 0;
    this.playerYaw = beat.playerYaw;
    const pMoveDist = snapCamera ? 0 : Math.hypot(this.playerX - prevPx, this.playerZ - prevPz);
    const pSpeed = pMoveDist / Math.max(0.001, dt);
    if (ch === 0 && beat.phase === 'footsteps') {
      this.playerWalkPhase += Math.max(pMoveDist, dt * 3.8) * 1.85;
    }
    const pGy = getChapterGroundHeight(ch, this.playerX, this.playerZ, true);
    this.playerRig.root.position.set(this.playerX, pGy, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.scale.set(1, 1, 1);
    const pPose = computeCutscenePlayerPose(ch, t, this.playerWalkPhase, _playerPose);
    applyPoseToRig(this.playerRig, pPose, dt, pSpeed, t);

    // Boss placement & articulated pose
    const bossRuntime = this.enemies.find((e) => e.state.isBoss) ?? this.enemies[0];
    let bossGy = 0;
    if (bossRuntime) {
      bossRuntime.state.x = beat.bossX;
      bossRuntime.state.z = beat.bossZ;
      bossRuntime.state.yaw = beat.bossYaw;
      bossGy = getChapterGroundHeight(ch, beat.bossX, beat.bossZ, true);
      bossRuntime.rig.root.position.set(beat.bossX, bossGy + beat.bossYOffset, beat.bossZ);
      bossRuntime.rig.root.rotation.y = beat.bossYaw;
      if (bossRuntime.rig.contactShadowMesh) {
        bossRuntime.rig.contactShadowMesh.position.y = Math.max(
          -6,
          0.02 - beat.bossYOffset / Math.max(0.2, bossRuntime.rig.scale),
        );
      }

      if (ch === 1 && bossRuntime.rig.eyeMat) {
        bossRuntime.rig.eyeMat.color.setHex(beat.phase === 'eye_flare' ? 0xaafbff : 0x6fe3ff);
        bossRuntime.rig.eyeMat.emissive.setHex(beat.phase === 'eye_flare' ? 0x22eeff : 0x1f82b8);
        bossRuntime.rig.eyeMat.emissiveIntensity = beat.eyeGlowIntensity;
      }

      if (ch === 3) {
        this.setBossCutsceneArrowVisual(bossRuntime.rig, beat.showBossHeldArrow);
      }

      const bPose = computeCutsceneBossPose(ch, t, _enemyPose);
      applyPoseToRig(bossRuntime.rig, bPose, dt, ch === 3 && beat.phase === 'bush_emerge' ? 2.2 : 0, t);
    }

    // One-shot Cutscene Audio & VFX Beats
    if (!snapCamera) {
      if (ch === 0 && beat.phase === 'sword_point' && !cs.firedEvents.swordPoint) {
        cs.firedEvents.swordPoint = true;
        soulsAudio.playSwing(true);
      } else if (ch === 1) {
        if (t >= 0.45 && !cs.firedEvents.iceCrack1) {
          cs.firedEvents.iceCrack1 = true;
          soulsAudio.playIceCrack();
        }
        if (t >= 1.1 && !cs.firedEvents.iceCrack2) {
          cs.firedEvents.iceCrack2 = true;
          soulsAudio.playIceCrack();
        }
        if (t >= 1.7 && !cs.firedEvents.iceShatter) {
          cs.firedEvents.iceShatter = true;
          this.world.triggerIceShatter();
          soulsAudio.playIceShatter();
          this.spawnShockwave(0, -11.5, 6.8, 0x72e2ff);
          this.spawnParticles(0, bossGy + 1.8, -11.5, 30, 0.72, 0.94, 1.0, 7.6);
          this.trauma = Math.min(1, this.trauma + 0.65);
        }
        if (t >= 4.95 && !cs.firedEvents.eyeFlare) {
          cs.firedEvents.eyeFlare = true;
          soulsAudio.playTelegraph();
        }
      } else if (ch === 2) {
        if (t >= 2.75 && !cs.firedEvents.skyImpact) {
          cs.firedEvents.skyImpact = true;
          soulsAudio.playSlam();
          this.spawnShockwave(0, -9.5, 11.5, 0xffcaa0);
          this.spawnShockwave(0, -9.5, 7.5, 0xff5a14);
          this.spawnParticles(0, bossGy + 0.45, -9.5, 36, 1.0, 0.62, 0.24, 9.2);
          this.trauma = Math.min(1, this.trauma + 0.9);
        }
        if (t >= 4.95 && !cs.firedEvents.hammerSlam) {
          cs.firedEvents.hammerSlam = true;
          soulsAudio.playSlam();
          this.spawnShockwave(0, -8.2, 6.8, 0xff4510);
          this.spawnParticles(0, bossGy + 0.4, -8.2, 26, 1.0, 0.45, 0.14, 7.8);
          this.trauma = Math.min(1, this.trauma + 0.72);
        }
      } else if (ch === 3) {
        if (t >= 0.32 && !cs.firedEvents.bushArrow) {
          cs.firedEvents.bushArrow = true;
          soulsAudio.playSwing(false);
        }
        if (t >= 4.3 && !cs.firedEvents.arrowPoint) {
          cs.firedEvents.arrowPoint = true;
          soulsAudio.playTelegraph();
        }
      } else if (ch === 4) {
        if (t >= 1.8 && !cs.firedEvents.lakeSplash) {
          cs.firedEvents.lakeSplash = true;
          soulsAudio.playRoll();
          this.spawnParticles(0, bossGy + 0.35, -10.5, 22, 0.56, 0.95, 0.44, 5.2);
        }
        if (t >= 4.72 && !cs.firedEvents.bossRoar) {
          cs.firedEvents.bossRoar = true;
          soulsAudio.playBossRoar();
          this.spawnShockwave(0, -8.8, 9.2, 0x7dff5e);
          this.spawnParticles(0, bossGy + 2.2, -8.8, 28, 0.65, 1.0, 0.4, 6.8);
          this.trauma = Math.min(1, this.trauma + 0.75);
        }
      } else if (ch === 5) {
        if (t >= 1.85 && !cs.firedEvents.shadowBlink) {
          cs.firedEvents.shadowBlink = true;
          soulsAudio.playRoll();
          this.spawnParticles(0, bossGy + 1.0, -14.2, 24, 0.65, 0.42, 1.0, 6.4);
        }
        if (t >= 4.05 && !cs.firedEvents.twinDaggerCross) {
          cs.firedEvents.twinDaggerCross = true;
          soulsAudio.playSwing(true);
          this.spawnShockwave(0, -8.4, 7.6, 0x9c6bff);
          this.spawnParticles(0, bossGy + 1.5, -8.4, 24, 0.78, 0.52, 1.0, 6.0);
          this.trauma = Math.min(1, this.trauma + 0.55);
        }
      }
    }

    // Update Chapter-Specific Cutscene World Props
    this.world.updateBossCutsceneProps({
      chapterIndex: ch,
      active: true,
      elapsedSec: t,
      dt,
      crackProgress: beat.crackProgress,
      iceBlockVisible: beat.iceBlockVisible,
      iceShattered: beat.iceShattered,
      bushPartAmount: beat.bushPartAmount,
      cutsceneArrowVisible: beat.cutsceneArrowVisible,
      cutsceneArrowProgress: beat.cutsceneArrowProgress,
      lakeRippleIntensity: beat.lakeRippleIntensity,
      playerZ: this.playerZ,
    });

    // Cinematic Camera Choreography per Chapter & Beat
    const throneGy = getChapterGroundHeight(ch, 0, -15.5, true);
    const bushGy = getChapterGroundHeight(ch, 0, -12.6, true);
    const lakeGy = getChapterGroundHeight(ch, 0, -11.6, true);

    if (ch === 0) {
      if (t < 2.1) {
        // Low camera focusing closely on knight's walking boots along the crimson castle carpet
        _camDesired.set(1.32, pGy + 0.22, this.playerZ - 1.05);
        _camLook.set(0, pGy + 0.14, this.playerZ + 0.35);
      } else if (t < 4.3) {
        // Pan up to Malakor seated arrogantly on Royal Throne (leg propped + hand propping chin)
        _camDesired.set(2.15, throneGy + 2.35, -9.8);
        _camLook.set(0, throneGy + 2.05, -15.3);
      } else {
        // Malakor rises & points greatsword straight at player
        _camDesired.set(1.9, throneGy + 2.2, -7.2);
        _camLook.set(0, bossGy + 2.15, beat.bossZ + 0.8);
      }
    } else if (ch === 1) {
      if (t < 4.7) {
        // Front medium-wide shot of massive Ice Monolith -> shatter -> Veldris standing
        _camDesired.set(1.25, bossGy + 2.45, -3.6);
        _camLook.set(0, bossGy + 2.05, -11.5);
      } else {
        // Zoom straight into Veldris's face as cyan eyes ignite
        const zp = Math.min(1, (t - 4.7) / 0.85);
        _camDesired.set(
          THREE.MathUtils.lerp(1.25, 0, zp),
          THREE.MathUtils.lerp(bossGy + 2.45, bossGy + 2.74, zp),
          THREE.MathUtils.lerp(-3.6, -8.85, zp),
        );
        _camLook.set(0, bossGy + 2.68, -11.5);
      }
    } else if (ch === 2) {
      if (t < 1.7) {
        // Camera looks at player gazing up at sky over volcanic island
        _camDesired.set(-1.9, pGy + 1.25, this.playerZ - 2.85);
        _camLook.set(0, pGy + 2.2, this.playerZ);
      } else {
        // Wide low angle tracking Kaelgor plummeting from sky + air blast + hammer slam
        _camDesired.set(4.9, bossGy + 2.25, -1.6);
        _camLook.set(0, bossGy + 1.55 + beat.bossYOffset * 0.52, -9.5);
      }
    } else if (ch === 3) {
      if (t < 2.0) {
        if (t < 0.72) {
          // Focus on dense ambush bush as arrow flies out
          _camDesired.set(1.5, bushGy + 1.95, -5.2);
          _camLook.set(0, bushGy + 1.35, -12.2);
        } else {
          // Cut to knight dodging arrow to the side
          _camDesired.set(3.4, pGy + 1.85, this.playerZ - 4.2);
          _camLook.set(beat.playerX * 0.6, pGy + 1.25, this.playerZ);
        }
      } else {
        // Frame Sylvarok pushing bush apart and aiming glowing arrow at player
        _camDesired.set(1.65, bushGy + 2.15, -4.1);
        _camLook.set(0, bushGy + 1.95, beat.bossZ);
      }
    } else if (ch === 4) {
      // Chương 5: Zoom into swamp lake -> Kroxar braces one hand on mud bank & hauls out -> arches back & roars
      if (t < 1.6) {
        const zp = Math.min(1, t / 1.6);
        _camDesired.set(
          THREE.MathUtils.lerp(1.4, 0.25, zp),
          THREE.MathUtils.lerp(lakeGy + 3.2, lakeGy + 1.55, zp),
          THREE.MathUtils.lerp(-2.2, -5.4, zp),
        );
        _camLook.set(0, lakeGy + 0.55, -11.4);
      } else {
        _camDesired.set(-3.1, lakeGy + 2.15, -3.2);
        _camLook.set(0, lakeGy + 2.05, beat.bossZ);
      }
    } else {
      // Chương 6: Sương mù ánh trăng -> Kage dịch chuyển lướt bóng -> Bắt chéo song đoản đao
      if (t < 1.8) {
        _camDesired.set(-2.4, pGy + 1.65, 5.2);
        _camLook.set(0, bossGy + 1.45, -14.2);
      } else if (t < 4.0) {
        _camDesired.set(3.6, bossGy + 1.95, -2.5);
        _camLook.set(beat.bossX * 0.55, bossGy + 1.4, beat.bossZ);
      } else {
        _camDesired.set(1.45, bossGy + 1.68, -3.8);
        _camLook.set(0, bossGy + 1.52, beat.bossZ);
      }
    }

    if (snapCamera) {
      this.camera.position.copy(_camDesired);
    } else {
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-8.5 * dt));
    }
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma;
      _camLook.x += (Math.random() * 2 - 1) * shake * 0.42;
      _camLook.y += (Math.random() * 2 - 1) * shake * 0.32;
      _camLook.z += (Math.random() * 2 - 1) * shake * 0.42;
    }
    this.camera.lookAt(_camLook);
  }

  private updateBossCutscene(dt: number): void {
    const cs = this.cutsceneState;
    if (!cs || !cs.active) return;
    const finished = tickBossCutscene(cs, dt);
    this.applyCutsceneFrame(dt, false);
    this.updateParticles(dt);
    this.updateShockwaves(dt);
    if (finished) {
      this.finalizeBossCutscene(false);
    }
  }

  private queueAction(act: 'roll' | 'jump' | 'light' | 'heavy' | 'heal'): void {
    if (act !== 'heal' && (this.player.exhaustedTimer > 0 || this.player.stamina <= 0)) {
      this.bufferedAction = null;
      this.bufferTimer = 0;
      this.markStaminaWarning();
      return;
    }
    this.bufferedAction = act;
    this.bufferTimer = 0.17;
  }

  private isGuardInputHeld(): boolean {
    return (
      this.touchGuardHeld ||
      this.keysHeld.has('ShiftLeft') ||
      this.keysHeld.has('ShiftRight') ||
      this.keysHeld.has('KeyL')
    );
  }

  private toggleLockOn(): void {
    if (this.soloMode) {
      if (!this.soloOpponentRig || this.soloOpponentHp <= 0) {
        this.soloLockedOn = false;
      } else {
        this.soloLockedOn = !this.soloLockedOn;
      }
      this.emitHudSnapshot();
      return;
    }

    const alive = this.enemies.filter(
      (e) =>
        e.state.action !== 'dying' &&
        e.state.action !== 'dead' &&
        !e.state.isInvisible,
    );
    if (alive.length === 0) {
      this.lockedEnemyId = null;
      return;
    }
    if (this.lockedEnemyId) {
      this.lockedEnemyId = null;
      return;
    }
    // Find nearest visible enemy
    let bestId: string | null = null;
    let bestDistSq = Infinity;
    for (const e of alive) {
      const dx = e.state.x - this.playerX;
      const dz = e.state.z - this.playerZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestId = e.state.id;
      }
    }
    this.lockedEnemyId = bestId;
    this.emitHudSnapshot();
  }

  private markStaminaWarning(): void {
    triggerStaminaWarning(this.player);
    this.staminaWarningCount++;
    this.emitHudSnapshot();
  }

  private getLockedEnemy(): EnemyRuntime | null {
    if (!this.lockedEnemyId) return null;
    const found = this.enemies.find(
      (e) =>
        e.state.id === this.lockedEnemyId &&
        e.state.action !== 'dying' &&
        e.state.action !== 'dead' &&
        !e.state.isInvisible,
    );
    if (!found) {
      this.lockedEnemyId = null;
      return null;
    }
    return found;
  }

  private getLockedTarget(): {
    id: string;
    name: string;
    x: number;
    z: number;
    poise: number;
    maxPoise: number;
    stanceBroken: boolean;
    isBoss: boolean;
    isMiniBoss: boolean;
  } | null {
    if (this.soloMode) {
      if (!this.soloLockedOn || !this.soloOpponentRig || this.soloOpponentHp <= 0) {
        this.soloLockedOn = false;
        return null;
      }
      return {
        id: this.soloOpponentUid || 'solo_opponent',
        name: this.soloOpponentName,
        x: this.soloOpponentX,
        z: this.soloOpponentZ,
        poise: this.soloOpponentStaggerTimer > 0 ? 0 : 100,
        maxPoise: 100,
        stanceBroken: this.soloOpponentStaggerTimer > 0,
        isBoss: false,
        isMiniBoss: false,
      };
    }
    const enemy = this.getLockedEnemy();
    if (!enemy) return null;
    return {
      id: enemy.state.id,
      name: enemy.state.name,
      x: enemy.state.x,
      z: enemy.state.z,
      poise: enemy.state.poise,
      maxPoise: enemy.state.maxPoise,
      stanceBroken: enemy.state.action === 'stance_broken',
      isBoss: enemy.state.isBoss,
      isMiniBoss: enemy.state.isMiniBoss,
    };
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    r: number,
    g: number,
    b: number,
    speed: number,
    gravity = 9.8,
    size = 0.09,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;
      const theta = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 0.9;
      const spd = speed * (0.45 + Math.random() * 0.8);
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(theta) * spd;
      slot.vy = up * spd;
      slot.vz = Math.sin(theta) * spd;
      slot.life = 0;
      slot.maxLife = 0.28 + Math.random() * 0.35;
      slot.size = size * (0.65 + Math.random() * 0.7);
      slot.r = r;
      slot.g = g;
      slot.b = b;
      slot.gravity = gravity;
    }
  }

  private spawnFallingLeaves(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const slot = this.leaves[this.leafCursor];
      this.leafCursor = (this.leafCursor + 1) % this.leafCount;
      const isAutumnGold = i % 3 === 0;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.35;
      slot.y = y + (Math.random() - 0.5) * 0.2;
      slot.z = z + (Math.random() - 0.5) * 0.35;
      slot.vx = (Math.random() - 0.5) * 1.6;
      slot.vy = -(0.7 + Math.random() * 1.1);
      slot.vz = (Math.random() - 0.5) * 1.6;
      slot.life = 0;
      slot.maxLife = 0.95 + Math.random() * 0.65;
      slot.phase = Math.random() * Math.PI * 2;
      slot.scale = 0.85 + Math.random() * 0.65;
      if (isAutumnGold) {
        slot.r = 0.92;
        slot.g = 0.78;
        slot.b = 0.25;
      } else {
        slot.r = 0.38;
        slot.g = 0.92;
        slot.b = 0.34;
      }
    }
  }

  private spawnSmokePuffs(
    x: number,
    y: number,
    z: number,
    tone: 'black' | 'white',
    count = 6,
  ): void {
    const colorHex = tone === 'black' ? 0x121319 : 0xf4f7ff;
    for (let i = 0; i < count; i++) {
      const slot = this.smokePuffs.find((s) => !s.active) ?? this.smokePuffs[i % this.smokePuffs.length];
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.52 + Math.random() * 0.24;
      slot.baseScale = 0.65 + Math.random() * 0.55;
      const theta = Math.random() * Math.PI * 2;
      const spd = 0.7 + Math.random() * 1.3;
      slot.vx = Math.cos(theta) * spd;
      slot.vy = 0.9 + Math.random() * 1.1;
      slot.vz = Math.sin(theta) * spd;
      slot.mesh.position.set(
        x + (Math.random() - 0.5) * 0.35,
        y + (Math.random() - 0.5) * 0.25,
        z + (Math.random() - 0.5) * 0.35,
      );
      slot.mesh.scale.setScalar(slot.baseScale);
      slot.mat.color.setHex(colorHex);
      slot.mat.opacity = tone === 'black' ? 0.78 : 0.72;
      slot.mesh.visible = true;
    }
  }

  private spawnSkyLightningStrike(x: number, groundY: number, z: number): void {
    const slot = this.skyLightnings.find((s) => !s.active) ?? this.skyLightnings[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.34;
    slot.group.position.set(x, groundY, z);
    slot.group.rotation.y = Math.random() * Math.PI * 2;
    slot.group.scale.set(1.15, 1, 1.15);
    slot.boltMat.opacity = 1;
    slot.group.visible = true;
    this.spawnShockwave(x, z, 2.7, 0x62e8ff);
    this.spawnParticles(x, groundY + 1.15, z, 22, 0.52, 0.92, 1.0, 7.6, 5.5, 0.085);
  }

  private spawnShockwave(x: number, z: number, maxRadius: number, colorHex = 0xff6a24): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    const gy = getChapterGroundHeight(this.chapterIndex, x, z, this.isBossStage);
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.45;
    slot.maxRadius = maxRadius;
    slot.mesh.position.set(x, gy + 0.06, z);
    slot.mesh.scale.setScalar(0.3);
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85;
    slot.mesh.visible = true;
  }

  private emitCombatText(
    text: string,
    kind: CombatTextEvent['kind'],
    x: number,
    y: number,
    z: number,
  ): void {
    const gy = getChapterGroundHeight(this.chapterIndex, x, z, this.isBossStage);
    this.callbacks.onCombatText({
      id: this.nextCombatTextId++,
      text,
      kind,
      worldX: x,
      worldY: gy + y,
      worldZ: z,
      ttl: 1.05,
    });
  }

  private setCue(cue: string, duration = 1.4): void {
    this.actionCue = cue;
    this.actionCueTimer = duration;
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const maxStep = this.cutsceneState?.active ? 0.25 : this.isSoftwareGl ? 0.12 : 0.05;
    const dt = Math.min(Math.max(rawDt, 0.001), maxStep);

    this.updateAmbientVisuals(dt, now * 0.001);

    if (this.screen === 'title') {
      this.updateTitleCamera(dt);
      this.animatePlayerRig(dt, 0);
      this.animateAllEnemyRigs(dt);
      this.updateParticles(dt);
    } else if (this.screen === 'playing') {
      this.updatePlaying(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateAmbientVisuals(dt: number, elapsedSec: number): void {
    // Flicker Site of Ember flame & light
    const flicker = 1 + Math.sin(elapsedSec * 9.5) * 0.14 + Math.cos(elapsedSec * 15.2) * 0.08;
    this.world.bonfireLight.intensity = 9.2 * flicker;
    this.world.bonfireFlameMesh.scale.set(1, 0.9 + flicker * 0.25, 1);
    this.world.bonfireFlameMesh.rotation.y += dt * 1.8;
    this.world.altarLight.intensity = 11 + Math.sin(elapsedSec * 3.1) * 1.4;

    if (this.isBossStage && !this.cutsceneState?.active && this.chapterIndex === 2) {
      this.world.updateBossCutsceneProps({
        chapterIndex: 2,
        active: false,
        elapsedSec,
        dt,
        crackProgress: 0,
        iceBlockVisible: false,
        iceShattered: false,
        bushPartAmount: 0,
        cutsceneArrowVisible: false,
        cutsceneArrowProgress: 0,
        lakeRippleIntensity: 0,
        playerZ: this.playerZ,
      });
    }

    // Gentle floating biome particles in the arena air
    if (Math.random() < dt * 14) {
      const a = Math.random() * Math.PI * 2;
      const r = 2 + Math.random() * 20;
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;
      slot.active = true;
      slot.x = Math.cos(a) * r;
      slot.z = Math.sin(a) * r;
      const groundY = getChapterGroundHeight(
        this.chapterIndex,
        slot.x,
        slot.z,
        this.isBossStage,
      );
      slot.life = 0;
      slot.maxLife = 1.6 + Math.random() * 1.2;
      if (this.chapterIndex === 1) {
        // Drifting snowflakes
        slot.y = groundY + 4.5 + Math.random() * 2.5;
        slot.vx = (Math.random() - 0.5) * 0.9;
        slot.vy = -0.8 - Math.random() * 0.6;
        slot.vz = (Math.random() - 0.5) * 0.9;
        slot.size = 0.05;
        slot.r = 0.78;
        slot.g = 0.92;
        slot.b = 1.0;
        slot.gravity = 0.05;
      } else if (this.chapterIndex === 3 || this.chapterIndex === 4) {
        // Bioluminescent forest / swamp spores
        slot.y = groundY + 0.25 + Math.random() * 1.4;
        slot.vx = (Math.random() - 0.5) * 0.75;
        slot.vy = 0.45 + Math.random() * 0.7;
        slot.vz = (Math.random() - 0.5) * 0.75;
        slot.size = 0.048;
        slot.r = this.chapterIndex === 4 ? 0.5 : 0.42;
        slot.g = 0.98;
        slot.b = this.chapterIndex === 4 ? 0.32 : 0.48;
        slot.gravity = -0.08;
      } else {
        // Rising embers / ash sparks
        slot.y = groundY + 0.2 + Math.random() * 1.2;
        slot.vx = (Math.random() - 0.5) * 0.6;
        slot.vy = (this.chapterIndex === 2 ? 1.1 : 0.7) + Math.random() * 0.9;
        slot.vz = (Math.random() - 0.5) * 0.6;
        slot.size = 0.045;
        slot.r = 1.0;
        slot.g = this.chapterIndex === 2 ? 0.38 : 0.48;
        slot.b = 0.14;
        slot.gravity = -0.15;
      }
    }
  }

  private snapCameraNow(): void {
    const baseGy = getChapterGroundHeight(
      this.chapterIndex,
      this.playerX,
      this.playerZ,
      this.isBossStage,
    );
    if (this.screen === 'playing') {
      const camDist = 5.8;
      const backX = -Math.sin(this.camYaw) * Math.cos(this.camPitch) * camDist;
      const backZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch) * camDist;
      const height = 2.0 + Math.sin(this.camPitch) * camDist;
      this.camera.position.set(
        this.playerX + backX,
        Math.max(baseGy + 0.85, baseGy + height),
        this.playerZ + backZ,
      );
      _camLook.set(
        this.playerX + Math.sin(this.camYaw) * 1.4,
        baseGy + 1.65,
        this.playerZ + Math.cos(this.camYaw) * 1.4,
      );
      this.camera.lookAt(_camLook);
    } else {
      const radius = 9.2;
      const cx = this.playerX + Math.sin(this.titleOrbitAngle) * radius;
      const cz = this.playerZ + Math.cos(this.titleOrbitAngle) * radius * 0.78;
      this.camera.position.set(
        cx,
        baseGy + 3.4 + Math.sin(this.titleOrbitAngle * 0.6) * 0.35,
        cz,
      );
      _camLook.set(-2.6, baseGy + 1.75, 4.5);
      this.camera.lookAt(_camLook);
    }
  }

  private updateTitleCamera(dt: number): void {
    this.titleOrbitAngle += dt * 0.12;
    const radius = 9.2;
    const cx = this.playerX + Math.sin(this.titleOrbitAngle) * radius;
    const cz = this.playerZ + Math.cos(this.titleOrbitAngle) * radius * 0.78;
    const baseGy = getChapterGroundHeight(
      this.chapterIndex,
      this.playerX,
      this.playerZ,
      this.isBossStage,
    );
    _camDesired.set(cx, baseGy + 3.4 + Math.sin(this.titleOrbitAngle * 0.6) * 0.35, cz);
    this.camera.position.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
    _camLook.set(-2.6, baseGy + 1.75, 4.5);
    this.camera.lookAt(_camLook);
  }

  private updatePlaying(dt: number): void {
    if (this.cutsceneState?.active) {
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
      this.updateBossCutscene(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.05) {
        this.hudEmitTimer = 0;
        this.emitHudSnapshot();
      }
      return;
    }

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    }
    if (this.actionCueTimer > 0) {
      this.actionCueTimer = Math.max(0, this.actionCueTimer - dt);
      if (this.actionCueTimer === 0) this.actionCue = '';
    }

    // Handle Victory / Defeat beat delay before showing modal
    if (this.pendingOutcome !== 'none') {
      this.gameOverDelayTimer -= dt;
      this.updateParticles(dt);
      this.updateShockwaves(dt);
      this.updateGameplayCamera(dt);
      if (this.gameOverDelayTimer <= 0) {
        this.outcome = this.pendingOutcome;
        this.pendingOutcome = 'none';
        this.screen = 'gameover';
        document.body.dataset.state = 'gameover';
        document.exitPointerLock?.();
        this.emitHudSnapshot();
      }
      return;
    }

    this.elapsedTime += dt;

    // Camera shake trauma, hit flash & parry bloom timers always tick in real dt
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    if (this.player.hitFlashTimer > 0) {
      this.player.hitFlashTimer = Math.max(0, this.player.hitFlashTimer - dt);
    }
    if (this.parryFlashTimer > 0) {
      this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt);
    }
    if (this.parryLensPulseTimer > 0) {
      this.parryLensPulseTimer = Math.max(0, this.parryLensPulseTimer - dt);
    }

    // Hitstop freeze for heavy impacts / parries
    let simDt = dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      simDt = dt * 0.04;
    }

    this.updatePlayer(simDt);
    if (this.soloMode) {
      this.animateSoloOpponentRig(dt);
      this.soloMotionEmitTimer += dt;
      const isBlockingNow = this.player.action === 'guard';
      const isParryingNow = this.player.parryActive;
      const stateChanged =
        this.player.action !== this.lastSoloSentAction ||
        isBlockingNow !== this.lastSoloSentBlocking ||
        isParryingNow !== this.lastSoloSentParrying;
      if (stateChanged || this.soloMotionEmitTimer >= 0.05) {
        this.soloMotionEmitTimer = 0;
        this.lastSoloSentAction = this.player.action;
        this.lastSoloSentBlocking = isBlockingNow;
        this.lastSoloSentParrying = isParryingNow;
        this.callbacks.onSoloLocalMotion?.({
          x: Number(this.playerX.toFixed(3)),
          y: Number(this.playerY.toFixed(3)),
          z: Number(this.playerZ.toFixed(3)),
          yaw: Number(this.playerYaw.toFixed(3)),
          action: this.player.action,
          isBlocking: isBlockingNow,
          isParrying: isParryingNow,
        });
      }
      this.updateProjectiles(simDt);
      this.updateShockwaves(dt);
      this.updateParticles(dt);
    } else {
      this.updateEnemies(simDt);
      this.updateProjectiles(simDt);
      this.updateShockwaves(dt);
      this.updateParticles(dt);
      this.checkWaveProgression(simDt);

      // Map Environment Hazard (e.g., Chapter 3 Chaos Forge periodic fire burn: -1 HP every 4s)
      if (this.player.action !== 'dead' && this.pendingOutcome === 'none') {
        const hz = tickEnvironmentHazard(this.envBurnTimer, dt, this.chapterIndex);
        this.envBurnTimer = hz.nextTimer;
        if (hz.damageTriggered > 0) {
          this.player.hp = Math.max(0, this.player.hp - hz.damageTriggered);
          this.damageTaken += hz.damageTriggered;
          this.player.hitFlashTimer = 0.08;
          const pGy = getChapterGroundHeight(
            this.chapterIndex,
            this.playerX,
            this.playerZ,
            this.isBossStage,
          );
          this.spawnParticles(this.playerX, pGy + 0.55 + this.playerY, this.playerZ, 8, 1.0, 0.42, 0.12, 3.2);
          this.emitCombatText(
            `-${hz.damageTriggered} LỬA`,
            'player_hit',
            this.playerX,
            2.0 + this.playerY,
            this.playerZ,
          );
          if (this.player.hp <= 0 && this.pendingOutcome === 'none') {
            this.defeatCause = 'Thiêu đốt bởi Lò Rèn Hỗn Mang';
            this.pendingOutcome = 'defeat';
            this.gameOverDelayTimer = 0.75;
            soulsAudio.playDefeat();
            soulsHaptics.trigger('defeat');
          } else {
            soulsHaptics.trigger('damage_light');
          }
          this.emitHudSnapshot();
        }
      }
    }

    this.updateGameplayCamera(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHudSnapshot();
    }
  }

  private getMovementInput(): { ix: number; iz: number; mag: number } {
    let kx = 0;
    let kz = 0;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) kx -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) kx += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) kz -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) kz += 1;

    const ix = Math.max(-1, Math.min(1, kx + this.virtualMoveX));
    const iz = Math.max(-1, Math.min(1, kz + this.virtualMoveY));
    const mag = Math.min(1, Math.hypot(ix, iz));
    return { ix, iz, mag };
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    if (this.bufferTimer > 0) {
      this.bufferTimer = Math.max(0, this.bufferTimer - dt);
      if (this.bufferTimer === 0) this.bufferedAction = null;
    }
    if (p.comboWindow > 0) {
      p.comboWindow = Math.max(0, p.comboWindow - dt);
    }

    const move = this.getMovementInput();
    const guardHeld = this.isGuardInputHeld();

    updateStaminaAndGhosts(p, dt, p.action === 'guard', false);

    // Check buffered action execution when in free state, jumping, or late recovery
    const canActFromIdle =
      (p.action === 'idle' || p.action === 'move' || p.action === 'guard') &&
      this.playerY <= 0.05;
    const isAirborneJump =
      p.action === 'jump' ||
      (this.playerY > 0.2 &&
        p.action !== 'jump_slam' &&
        p.action !== 'bow_heavy_backstep' &&
        p.action !== 'ragdoll' &&
        p.action !== 'dead');
    const atkSpeedMult = this.getActiveAttackSpeedMult();
    const canChainLight =
      this.equippedWeapon !== 'bow' &&
      (p.action === 'light_1' ||
        p.action === 'light_2' ||
        p.action === 'light_3' ||
        p.action === 'light_4' ||
        p.action === 'light_5') &&
      p.actionTimer >= getPlayerAttackSpec(this.equippedWeapon, p.action, atkSpeedMult).activeEnd;
    const canChainHeavy =
      this.equippedWeapon !== 'bow' &&
      (p.action === 'light_1' ||
        p.action === 'light_2' ||
        p.action === 'light_3' ||
        p.action === 'light_4' ||
        p.action === 'light_5' ||
        p.action === 'heavy') &&
      p.actionTimer >= getPlayerAttackSpec(this.equippedWeapon, p.action, atkSpeedMult).activeEnd;

    // Enter Bow Charge immediately when held on ground
    if (
      this.equippedWeapon === 'bow' &&
      canActFromIdle &&
      (this.bowChargeHeld || this.releaseBowQueued)
    ) {
      if (p.exhaustedTimer <= 0 && p.stamina > 0) {
        p.action = 'bow_charge';
        p.actionTimer = 0;
        p.actionDuration = BOW_MAX_CHARGE_SEC;
        p.iFrameActive = false;
        p.parryActive = false;
        this.bowChargeTimer = 0;
        this.bufferedAction = null;
        this.bufferTimer = 0;
      } else {
        this.bowChargeHeld = false;
        this.releaseBowQueued = false;
        this.markStaminaWarning();
      }
    }

    const allowJumpAttack = isAirborneJump && canWeaponJumpAttack(this.equippedWeapon);
    const canCancelBowChargeWithHeavy =
      this.equippedWeapon === 'bow' &&
      p.action === 'bow_charge' &&
      this.bufferedAction === 'heavy';

    if (
      this.bufferedAction &&
      (canActFromIdle ||
        canCancelBowChargeWithHeavy ||
        (allowJumpAttack && (this.bufferedAction === 'light' || this.bufferedAction === 'heavy')) ||
        (canChainLight && this.bufferedAction === 'light') ||
        (canChainHeavy && this.bufferedAction === 'heavy'))
    ) {
      const act = this.bufferedAction;
      let executed = false;

      if (act === 'jump' && canActFromIdle && consumeStamina(p, COSTS.jump)) {
        p.action = 'jump';
        p.actionTimer = 0;
        p.actionDuration = 0.74;
        p.iFrameActive = false;
        p.parryActive = false;
        p.guardHeldTime = 0;
        this.playerVy = 8.9;
        const speedMult = getEffectivePlayerMoveSpeedMultiplier(
          this.equippedWeapon,
          this.chapterIndex,
        );
        if (move.mag > 0.12) {
          this.playerYaw = computeCameraRelativeMoveYaw(this.camYaw, move.ix, move.iz);
          const airSpd = Math.max(5.6 * speedMult, Math.hypot(this.playerVx, this.playerVz));
          this.playerVx = Math.sin(this.playerYaw) * airSpd;
          this.playerVz = Math.cos(this.playerYaw) * airSpd;
        }
        this.playerScaleY = 1.18;
        this.playerScaleXZ = 0.86;
        soulsAudio.playJump();
        const jGy = getChapterGroundHeight(
          this.chapterIndex,
          this.playerX,
          this.playerZ,
          this.isBossStage,
        );
        this.spawnParticles(this.playerX, jGy + 0.1, this.playerZ, 6, 0.55, 0.5, 0.45, 2.2);
        executed = true;
      } else if (allowJumpAttack && (act === 'light' || act === 'heavy')) {
        const spec = getPlayerAttackSpec(this.equippedWeapon, 'jump_slam', atkSpeedMult);
        if (consumeStamina(p, spec.staminaCost)) {
          this.startPlayerAttack('jump_slam', move);
          this.playerVy = Math.min(this.playerVy, 2.2);
          executed = true;
        }
      } else if (act === 'roll' && canActFromIdle && consumeStamina(p, COSTS.roll)) {
        p.action = 'roll';
        p.actionTimer = 0;
        p.actionDuration = 0.50;
        p.iFrameActive = true;
        p.parryActive = false;
        if (move.mag > 0.12) {
          this.playerYaw = computeCameraRelativeMoveYaw(this.camYaw, move.ix, move.iz);
        }
        this.playerVx = Math.sin(this.playerYaw) * 12.8;
        this.playerVz = Math.cos(this.playerYaw) * 12.8;
        this.playerScaleY = 0.78;
        this.playerScaleXZ = 1.18;
        soulsAudio.playRoll();
        this.spawnParticles(this.playerX, 0.15, this.playerZ, 6, 0.55, 0.5, 0.45, 2.5);
        executed = true;
      } else if (act === 'light' && this.equippedWeapon !== 'bow') {
        let nextCombo: 'light_1' | 'light_2' | 'light_3' | 'light_4' | 'light_5' | 'light_6' = 'light_1';
        if (p.action === 'light_1' || (p.action === 'idle' && p.comboWindow > 0 && this.lastComboStep === 1)) {
          nextCombo = 'light_2';
        } else if (p.action === 'light_2' || (p.action === 'idle' && p.comboWindow > 0 && this.lastComboStep === 2)) {
          nextCombo = 'light_3';
        } else if (p.action === 'light_3' || (p.action === 'idle' && p.comboWindow > 0 && this.lastComboStep === 3)) {
          nextCombo = 'light_4';
        } else if (p.action === 'light_4' || (p.action === 'idle' && p.comboWindow > 0 && this.lastComboStep === 4)) {
          nextCombo = 'light_5';
        } else if (p.action === 'light_5' || (p.action === 'idle' && p.comboWindow > 0 && this.lastComboStep === 5)) {
          nextCombo = 'light_6';
        }
        const spec = getPlayerAttackSpec(this.equippedWeapon, nextCombo, atkSpeedMult);
        if (consumeStamina(p, spec.staminaCost)) {
          this.startPlayerAttack(nextCombo, move);
          executed = true;
        }
      } else if (act === 'heavy') {
        if (this.equippedWeapon === 'bow') {
          if (consumeStamina(p, BOW_HEAVY_STAMINA_COST)) {
            const locked = this.getLockedTarget();
            if (locked) {
              this.playerYaw = Math.atan2(
                locked.x - this.playerX,
                locked.z - this.playerZ,
              );
            } else if (move.mag > 0.15) {
              this.playerYaw = computeCameraRelativeMoveYaw(this.camYaw, move.ix, move.iz);
            } else {
              this.playerYaw = this.camYaw;
            }
            p.action = 'bow_heavy_backstep';
            p.actionTimer = 0;
            p.actionDuration = 0.46;
            p.iFrameActive = false;
            p.parryActive = false;
            p.attackHitSet = false;
            p.comboWindow = 0;
            this.playerVy = 5.6;
            this.playerVx = -Math.sin(this.playerYaw) * 12.2;
            this.playerVz = -Math.cos(this.playerYaw) * 12.2;
            soulsAudio.playJump();
            this.spawnParticles(this.playerX, 0.15, this.playerZ, 8, 0.6, 0.95, 0.4, 3.2);
            executed = true;
          }
        } else {
          this.pendingDaggerHeavyStaminaRefund = 0;
          if (this.equippedWeapon === 'spear') {
            this.spearHeavyFollowupReady = false;
            this.spearHeavyFollowupTarget = null;
            const spec = getPlayerAttackSpec('spear', 'heavy', atkSpeedMult);
            if (consumeStamina(p, spec.staminaCost)) {
              this.startPlayerAttack('heavy', move);
              executed = true;
            }
          } else {
            const useFollowupHeavy =
              canChainHeavy ||
              (p.comboWindow > 0 && (!this.lastAttackWasHeavy || p.action === 'idle'));
            const heavyKey: 'heavy' | 'heavy_2' =
              useFollowupHeavy && (canChainHeavy || this.lastAttackWasHeavy || p.comboWindow > 0)
                ? 'heavy_2'
                : 'heavy';
            const spec = getPlayerAttackSpec(this.equippedWeapon, heavyKey, atkSpeedMult);
            if (consumeStamina(p, spec.staminaCost)) {
              if (this.equippedWeapon === 'dagger') {
                this.pendingDaggerHeavyStaminaRefund = spec.staminaCost;
              }
              this.startPlayerAttack(heavyKey, move);
              executed = true;
            }
          }
        }
      } else if (act === 'heal' && canActFromIdle && p.flasks > 0 && p.hp < p.maxHp) {
        p.flasks -= 1;
        p.action = 'heal';
        p.actionTimer = 0;
        p.actionDuration = 0.72;
        p.healApplied = false;
        p.iFrameActive = false;
        p.parryActive = false;
        executed = true;
      }

      if (executed) {
        this.bufferedAction = null;
        this.bufferTimer = 0;
      } else if (act !== 'heal' && (p.exhaustedTimer > 0 || p.stamina <= 0)) {
        this.bufferedAction = null;
        this.bufferTimer = 0;
        this.markStaminaWarning();
      }
    }

    // Handle active 5s Boss Grab or Blade-Clash QTE Minigame
    if (this.qteState && this.qteState.active) {
      const grabber = this.enemies.find((er) => er.state.id === this.qteEnemyId);
      if (
        !grabber ||
        grabber.state.action === 'dead' ||
        grabber.state.action === 'dying' ||
        p.action === 'dead'
      ) {
        this.qteState = null;
        this.qteEnemyId = null;
        this.playerY = 0;
        this.playerVy = 0;
      } else {
        const gs = grabber.state;
        const isClash = this.qteState.mode === 'clash';
        const distOffset = isClash ? 1.95 : 1.56;
        let holdPos = this.resolveWorldCollision(
          gs.x + Math.sin(gs.yaw) * distOffset,
          gs.z + Math.cos(gs.yaw) * distOffset,
          0.55,
        );
        if (isChapterBossLavaArena(this.chapterIndex, this.isBossStage)) {
          holdPos = clampBossInsideLavaEdge(
            this.chapterIndex,
            this.isBossStage,
            holdPos.x,
            holdPos.z,
            0.55,
          );
        }
        this.playerX = holdPos.x;
        this.playerZ = holdPos.z;
        this.playerY = isClash ? 0 : 1.38;
        this.playerYaw = normalizeAngle(gs.yaw + Math.PI);
        this.playerVx = 0;
        this.playerVz = 0;
        this.playerVy = 0;
        p.action = 'stagger';
        p.actionTimer = 0;
        p.actionDuration = 0.25;

        if (isClash && Math.random() < dt * 10) {
          const sparkX = (this.playerX + gs.x) * 0.5;
          const sparkZ = (this.playerZ + gs.z) * 0.5;
          const sparkGy = getChapterGroundHeight(this.chapterIndex, sparkX, sparkZ, this.isBossStage);
          this.spawnParticles(sparkX, sparkGy + 1.32, sparkZ, 4, 1.0, 0.85, 0.35, 5.2);
        }

        const qteResult = tickQteState(this.qteState, dt);
        if (qteResult === 'success') {
          this.resolveQteSuccess();
        } else if (qteResult === 'timeout') {
          this.resolveQteFail();
        }
        this.animatePlayerRig(dt, 0);
        return;
      }
    }

    // Handle brief Boss Grab-Hoist before launching player into 1.3s Ragdoll
    if (this.grabTimer > 0) {
      const grabber = this.enemies.find((er) => er.state.id === this.grabEnemyId);
      if (
        !grabber ||
        grabber.state.action === 'dead' ||
        grabber.state.action === 'dying' ||
        grabber.state.action === 'stance_broken' ||
        p.action === 'dead'
      ) {
        this.grabTimer = 0;
        this.grabEnemyId = null;
        this.playerY = 0;
        this.playerVy = 0;
      } else {
        this.grabTimer -= dt;
        const gs = grabber.state;
        const holdPos = this.resolveWorldCollision(
          gs.x + Math.sin(gs.yaw) * 1.48,
          gs.z + Math.cos(gs.yaw) * 1.48,
          0.55,
        );
        this.playerX = holdPos.x;
        this.playerZ = holdPos.z;
        this.playerY = 1.18;
        this.playerYaw = normalizeAngle(gs.yaw + Math.PI);
        this.playerVx = 0;
        this.playerVz = 0;
        this.playerVy = 0;
        if (this.grabTimer <= 0) {
          this.grabTimer = 0;
          this.grabEnemyId = null;
          const throwYaw = gs.yaw;
          this.playerVx = Math.sin(throwYaw) * 16.5;
          this.playerVz = Math.cos(throwYaw) * 16.5;
          this.playerVy = 7.4;
          p.action = 'ragdoll';
          p.actionTimer = 0;
          p.actionDuration = 1.3;
          soulsAudio.playSlam();
          this.trauma = Math.min(1, this.trauma + 0.72);
          this.spawnShockwave(this.playerX, this.playerZ, 3.2, 0xff5518);
          this.spawnParticles(this.playerX, 1.2, this.playerZ, 22, 1.0, 0.42, 0.12, 7.2);
          this.setCue('BỊ NÉM XA — RAGDOLL 1.3s!', 1.6);
          this.emitCombatText('BỊ NÉM!', 'player_hit', this.playerX, 2.35, this.playerZ);
        }
        this.animatePlayerRig(dt, 0);
        return;
      }
    }

    // Advance active player state
    p.actionTimer += dt;

    if (p.action === 'dead') {
      this.playerY = Math.max(0, this.playerY - 12 * dt);
      this.playerVx *= Math.exp(-8 * dt);
      this.playerVz *= Math.exp(-8 * dt);
    } else if (p.action === 'ragdoll') {
      this.playerVy -= 22 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        if (this.playerVy < -3.0) {
          this.playerVy = -this.playerVy * 0.34;
          this.spawnParticles(this.playerX, 0.12, this.playerZ, 9, 0.65, 0.55, 0.45, 3.4);
          this.trauma = Math.min(1, this.trauma + 0.24);
        } else {
          this.playerVy = 0;
        }
        this.playerY = 0;
        this.playerVx *= Math.exp(-5.0 * dt);
        this.playerVz *= Math.exp(-5.0 * dt);
      } else {
        this.playerVx *= Math.exp(-0.85 * dt);
        this.playerVz *= Math.exp(-0.85 * dt);
      }
      if (p.actionTimer >= p.actionDuration) {
        p.action = 'idle';
        this.playerY = 0;
        this.playerVy = 0;
      }
    } else if (p.action === 'stagger') {
      this.playerY = 0;
      this.playerVy = 0;
      this.playerVx *= Math.exp(-8 * dt);
      this.playerVz *= Math.exp(-8 * dt);
      if (p.actionTimer >= p.actionDuration) {
        p.action = 'idle';
      }
    } else if (p.action === 'jump') {
      this.playerVy -= 24 * dt;
      this.playerY += this.playerVy * dt;
      const speedMult = getEffectivePlayerMoveSpeedMultiplier(
        this.equippedWeapon,
        this.chapterIndex,
      );
      if (move.mag > 0.08) {
        const airYaw = computeCameraRelativeMoveYaw(this.camYaw, move.ix, move.iz);
        const airTargetVx = Math.sin(airYaw) * 5.8 * speedMult * move.mag;
        const airTargetVz = Math.cos(airYaw) * 5.8 * speedMult * move.mag;
        const airDamp = 1 - Math.exp(-3.8 * dt);
        this.playerVx = THREE.MathUtils.lerp(this.playerVx, airTargetVx, airDamp);
        this.playerVz = THREE.MathUtils.lerp(this.playerVz, airTargetVz, airDamp);
        if (!this.getLockedTarget()) {
          this.playerYaw = shortestAngleLerp(this.playerYaw, airYaw, 1 - Math.exp(-8 * dt));
        }
      }
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        p.action = 'idle';
        this.playerScaleY = 0.8;
        this.playerScaleXZ = 1.2;
        const lGy = getChapterGroundHeight(
          this.chapterIndex,
          this.playerX,
          this.playerZ,
          this.isBossStage,
        );
        this.spawnParticles(this.playerX, lGy + 0.1, this.playerZ, 5, 0.55, 0.5, 0.45, 2.0);
      }
    } else if (p.action === 'roll') {
      p.iFrameActive = p.actionTimer >= 0.02 && p.actionTimer <= 0.34;
      const decay = Math.exp(-3.4 * dt);
      this.playerVx *= decay;
      this.playerVz *= decay;
      if (p.actionTimer >= p.actionDuration) {
        p.iFrameActive = false;
        p.action = 'idle';
      }
    } else if (p.action === 'bow_charge') {
      this.bowChargeTimer = Math.min(BOW_MAX_CHARGE_SEC, this.bowChargeTimer + dt);
      const chargeRatio = Math.min(1, this.bowChargeTimer / BOW_MAX_CHARGE_SEC);
      if (this.equippedWeaponSkin === 'lion_greatbow' && Math.random() < dt * 20) {
        const style = computeLionGreatbowTrailStyle(chargeRatio);
        const ax = this.playerX + Math.sin(this.playerYaw) * 0.72;
        const az = this.playerZ + Math.cos(this.playerYaw) * 0.72;
        const ay =
          getChapterGroundHeight(this.chapterIndex, ax, az, this.isBossStage) +
          1.38 +
          this.playerY;
        this.spawnParticles(
          ax,
          ay,
          az,
          1,
          style.goldColor.r,
          style.goldColor.g,
          style.goldColor.b,
          1.45,
          -0.6,
          0.058,
        );
        if (Math.random() < style.blackRatio) {
          this.spawnParticles(
            ax,
            ay,
            az,
            1,
            style.darkColor.r,
            style.darkColor.g,
            style.darkColor.b,
            1.75,
            -0.5,
            0.070 + chargeRatio * 0.028,
          );
          if (chargeRatio > 0.45 && Math.random() < dt * 10) {
            this.spawnSmokePuffs(ax, ay, az, 'black', 1);
          }
        }
      } else if (this.equippedWeaponSkin === 'nature_bow' && Math.random() < dt * 16) {
        const ax = this.playerX + Math.sin(this.playerYaw) * 0.72;
        const az = this.playerZ + Math.cos(this.playerYaw) * 0.72;
        const ay =
          getChapterGroundHeight(this.chapterIndex, ax, az, this.isBossStage) +
          1.38 +
          this.playerY;
        this.spawnParticles(ax, ay, az, 1, 0.48, 0.98, 0.44, 1.35, -0.7, 0.056);
        if (Math.random() < 0.35 + chargeRatio * 0.4) {
          this.spawnFallingLeaves(ax, ay, az, 1);
        }
      }
      const locked = this.getLockedTarget();
      if (locked) {
        const faceYaw = Math.atan2(
          locked.x - this.playerX,
          locked.z - this.playerZ,
        );
        this.playerYaw = shortestAngleLerp(this.playerYaw, faceYaw, 1 - Math.exp(-16 * dt));
      } else if (move.mag > 0.08) {
        const aimYaw = computeCameraRelativeMoveYaw(this.camYaw, move.ix, move.iz);
        this.playerYaw = shortestAngleLerp(this.playerYaw, aimYaw, 1 - Math.exp(-12 * dt));
      } else {
        this.playerYaw = shortestAngleLerp(this.playerYaw, this.camYaw, 1 - Math.exp(-10 * dt));
      }
      const envSpec = getMapEnvironmentSpec(this.chapterIndex);
      const aimMoveSpeed = 3.6 * envSpec.moveSpeedMultiplier;
      if (move.mag > 0.08) {
        const worldMoveYaw = computeCameraRelativeMoveYaw(this.camYaw, move.ix, move.iz);
        this.playerVx = THREE.MathUtils.lerp(
          this.playerVx,
          Math.sin(worldMoveYaw) * aimMoveSpeed * move.mag,
          1 - Math.exp(-envSpec.accelDamping * dt),
        );
        this.playerVz = THREE.MathUtils.lerp(
          this.playerVz,
          Math.cos(worldMoveYaw) * aimMoveSpeed * move.mag,
          1 - Math.exp(-envSpec.accelDamping * dt),
        );
      } else {
        const stopFactor = Math.exp(-envSpec.stopDamping * dt);
        this.playerVx *= stopFactor;
        this.playerVz *= stopFactor;
      }
      if (!this.bowChargeHeld || this.releaseBowQueued) {
        this.releaseBowQueued = false;
        this.bowChargeHeld = false;
        const heldSec = this.bowChargeTimer;
        this.bowChargeTimer = 0;
        if (consumeStamina(p, BOW_LIGHT_STAMINA_COST)) {
          const dmg = computeBowChargeDamage(heldSec);
          const poiseDmg = Math.round(18 + (heldSec / BOW_MAX_CHARGE_SEC) * 44);
          const chargeRatio = Math.max(0, Math.min(1, heldSec / BOW_MAX_CHARGE_SEC));
          this.spawnPlayerArrows([0], dmg, poiseDmg, BOW_ARROW_SPEED, heldSec >= 2.0, chargeRatio);
          p.action = 'bow_release';
          p.actionTimer = 0;
          p.actionDuration = 0.24;
        } else {
          p.action = 'idle';
          this.markStaminaWarning();
        }
      }
    } else if (p.action === 'bow_release') {
      this.playerVx *= Math.exp(-12 * dt);
      this.playerVz *= Math.exp(-12 * dt);
      if (p.actionTimer >= p.actionDuration) {
        p.action = 'idle';
      }
    } else if (p.action === 'bow_heavy_backstep') {
      this.playerVy -= 22 * dt;
      this.playerY = Math.max(0, this.playerY + this.playerVy * dt);
      this.playerVx *= Math.exp(-2.8 * dt);
      this.playerVz *= Math.exp(-2.8 * dt);
      if (!p.attackHitSet && p.actionTimer >= 0.08) {
        p.attackHitSet = true;
        this.spawnPlayerArrows([-0.18, 0, 0.18], BOW_HEAVY_ARROW_DAMAGE, 24, BOW_ARROW_SPEED, true, 0.78);
      }
      if (p.actionTimer >= p.actionDuration && this.playerY <= 0.02) {
        this.playerY = 0;
        this.playerVy = 0;
        p.action = 'idle';
      }
    } else if (
      p.action === 'light_1' ||
      p.action === 'light_2' ||
      p.action === 'light_3' ||
      p.action === 'light_4' ||
      p.action === 'light_5' ||
      p.action === 'light_6' ||
      p.action === 'heavy' ||
      p.action === 'heavy_2' ||
      p.action === 'jump_slam'
    ) {
      const spec = getPlayerAttackSpec(this.equippedWeapon, p.action, this.getActiveAttackSpeedMult());
      const isHeavySwing =
        p.action === 'heavy' || p.action === 'heavy_2' || p.action === 'jump_slam';
      if (p.action === 'jump_slam' || (this.equippedWeapon === 'spear' && p.action === 'heavy_2')) {
        // Plunge down during overhead slam / spear airborne 360 plunge
        const isSpearPlunge = this.equippedWeapon === 'spear' && p.action === 'heavy_2';
        this.playerVy -= (isSpearPlunge ? 26 : 34) * dt;
        if (p.actionTimer >= spec.windupEnd * 0.65 && this.playerY > 0 && (!isSpearPlunge || this.playerVy < 0)) {
          this.playerVy = Math.min(this.playerVy, isSpearPlunge ? -14.2 : -15.5);
        }
        const prevY = this.playerY;
        this.playerY = Math.max(0, this.playerY + this.playerVy * dt);
        if (prevY > 0 && this.playerY === 0) {
          this.playerVy = 0;
          this.playerScaleY = 0.78;
          this.playerScaleXZ = 1.22;
          soulsAudio.playSlam();
          soulsHaptics.trigger('attack_heavy');
          this.spawnShockwave(
            this.playerX + Math.sin(this.playerYaw) * 1.1,
            this.playerZ + Math.cos(this.playerYaw) * 1.1,
            isSpearPlunge ? 3.2 : this.equippedWeapon === 'greathammer' ? 3.2 : 2.6,
            isSpearPlunge ? 0x4edcff : 0xffc259,
          );
          this.spawnParticles(
            this.playerX,
            0.18,
            this.playerZ,
            14,
            isSpearPlunge ? 0.45 : 1.0,
            isSpearPlunge ? 0.88 : 0.68,
            isSpearPlunge ? 1.0 : 0.28,
            5.2,
          );
          this.trauma = Math.min(1, this.trauma + 0.34);
        }
      }
      if (p.actionTimer < spec.windupEnd) {
        // Gentle tracking toward locked enemy during windup
        const locked = this.getLockedTarget();
        if (locked) {
          const targetYaw = Math.atan2(
            locked.x - this.playerX,
            locked.z - this.playerZ,
          );
          this.playerYaw = shortestAngleLerp(this.playerYaw, targetYaw, 1 - Math.exp(-16 * dt));
        }
        if (p.action === 'jump_slam') {
          this.playerVx = Math.sin(this.playerYaw) * 6.4;
          this.playerVz = Math.cos(this.playerYaw) * 6.4;
        } else {
          this.playerVx *= Math.exp(-10 * dt);
          this.playerVz *= Math.exp(-10 * dt);
        }
      } else if (p.actionTimer <= spec.activeEnd) {
        if (!p.attackHitSet) {
          this.playerVx = Math.sin(this.playerYaw) * spec.lungeSpeed;
          this.playerVz = Math.cos(this.playerYaw) * spec.lungeSpeed;
          soulsAudio.playSwing(isHeavySwing || p.action === 'light_4' || p.action === 'light_6');
          soulsHaptics.trigger(
            isHeavySwing || p.action === 'light_4' || p.action === 'light_6'
              ? 'attack_heavy'
              : 'attack_light',
          );
          if (isHeavySwing || p.action === 'light_6' || this.equippedWeapon === 'greathammer') {
            const swingWaveColor =
              this.equippedWeaponSkin === 'dark_moon_greatsword'
                ? 0x6ce8ff
                : this.equippedWeaponSkin === 'gold_sword'
                  ? 0xffe066
                  : this.equippedWeaponSkin === 'fire_sword'
                    ? 0xff4e16
                    : this.equippedWeaponSkin === 'black_steel_greathammer'
                      ? 0xe8b548
                      : this.equippedWeaponSkin === 'great_stars'
                        ? 0xd91c24
                        : this.equippedWeaponSkin === 'dancing_blade_of_ranah'
                          ? 0xf0246b
                          : this.equippedWeaponSkin === 'heibai_dual'
                            ? 0xdce6f5
                            : this.equippedWeaponSkin === 'lightning_dagger'
                              ? 0x62e8ff
                              : 0xffb24a;
            this.spawnShockwave(
              this.playerX + Math.sin(this.playerYaw) * 1.4,
              this.playerZ + Math.cos(this.playerYaw) * 1.4,
              p.action === 'heavy_2' || p.action === 'jump_slam' ? 2.6 : 2.2,
              swingWaveColor,
            );
          }
          const swingX = this.playerX + Math.sin(this.playerYaw) * 1.25;
          const swingZ = this.playerZ + Math.cos(this.playerYaw) * 1.25;
          const swingGy = getChapterGroundHeight(
            this.chapterIndex,
            swingX,
            swingZ,
            this.isBossStage,
          );
          if (this.equippedWeaponSkin === 'gold_sword') {
            this.spawnParticles(swingX, swingGy + 1.15, swingZ, 10, 1.0, 0.90, 0.32, 4.8, -0.5, 0.064);
          } else if (this.equippedWeaponSkin === 'fire_sword') {
            this.spawnParticles(swingX, swingGy + 1.15, swingZ, 12, 1.0, 0.42, 0.06, 5.4, -1.8, 0.072);
            this.spawnParticles(swingX, swingGy + 1.18, swingZ, 6, 1.0, 0.82, 0.22, 4.2, -1.2, 0.055);
          } else if (this.equippedWeaponSkin === 'dark_moon_greatsword') {
            this.spawnParticles(swingX, swingGy + 1.15, swingZ, 14, 0.40, 0.92, 1.0, 5.4, -0.8, 0.075);
            this.spawnParticles(swingX, swingGy + 1.25, swingZ, 6, 0.88, 0.98, 1.0, 4.2, -1.2, 0.058);
          } else if (this.equippedWeaponSkin === 'dancing_blade_of_ranah') {
            this.spawnParticles(swingX, swingGy + 1.12, swingZ, 14, 0.95, 0.14, 0.44, 5.6, 1.5, 0.072);
            this.spawnParticles(swingX, swingGy + 1.18, swingZ, 6, 1.0, 0.56, 0.74, 4.4, 0.8, 0.052);
          } else if (this.equippedWeaponSkin === 'heibai_dual') {
            const hand = getDualBladeHandForAction(this.lastAttackKey);
            if (hand === 'black') {
              this.spawnSmokePuffs(swingX, swingGy + 1.05, swingZ, 'black', 2);
              this.spawnParticles(swingX, swingGy + 1.12, swingZ, 8, 0.09, 0.09, 0.13, 4.5, 1.0, 0.068);
            } else if (hand === 'white') {
              this.spawnSmokePuffs(swingX, swingGy + 1.05, swingZ, 'white', 2);
              this.spawnParticles(swingX, swingGy + 1.12, swingZ, 8, 0.94, 0.96, 1.0, 4.5, 1.0, 0.068);
            } else {
              this.spawnSmokePuffs(swingX, swingGy + 1.05, swingZ, 'black', 1);
              this.spawnSmokePuffs(swingX, swingGy + 1.05, swingZ, 'white', 1);
              this.spawnParticles(swingX, swingGy + 1.12, swingZ, 8, 0.94, 0.96, 1.0, 4.8, 1.0, 0.065);
            }
          } else if (this.equippedWeaponSkin === 'lightning_dagger') {
            this.spawnParticles(swingX, swingGy + 1.08, swingZ, 10, 0.52, 0.94, 1.0, 6.2, 1.0, 0.058);
          } else if (this.equippedWeaponSkin === 'black_steel_greathammer') {
            this.spawnSmokePuffs(swingX, swingGy + 0.95, swingZ, 'black', 3);
            this.spawnParticles(swingX, swingGy + 1.05, swingZ, 10, 0.96, 0.80, 0.30, 5.2, 1.5, 0.072);
          } else if (this.equippedWeaponSkin === 'great_stars') {
            this.spawnParticles(swingX, swingGy + 1.05, swingZ, 12, 0.96, 0.08, 0.10, 5.6, 8.5, 0.068);
          }
        }
        this.playerVx *= Math.exp(-6 * dt);
        this.playerVz *= Math.exp(-6 * dt);

        if (!p.attackHitSet) {
          p.attackHitSet = true;
          this.evaluatePlayerAttackHits(spec.damage, spec.poiseDamage, spec.range, spec.arcCos, isHeavySwing);
        }
      } else {
        // Spear Phase 1 thrust hit -> launch automatically into airborne 360-spin slam (heavy_2)
        if (
          this.equippedWeapon === 'spear' &&
          p.action === 'heavy' &&
          this.spearHeavyFollowupReady
        ) {
          this.spearHeavyFollowupReady = false;
          const followSpec = getPlayerAttackSpec(
            'spear',
            'heavy_2',
            this.getActiveAttackSpeedMult(),
          );
          if (this.spearHeavyFollowupTarget) {
            this.playerYaw = Math.atan2(
              this.spearHeavyFollowupTarget.x - this.playerX,
              this.spearHeavyFollowupTarget.z - this.playerZ,
            );
          }
          p.action = 'heavy_2';
          p.actionTimer = 0;
          p.actionDuration = followSpec.duration;
          p.attackHitSet = false;
          p.comboWindow = 0;
          this.lastAttackKey = 'heavy_2';
          this.lastAttackWasHeavy = false;
          this.playerVy = 11.2;
          this.playerVx = Math.sin(this.playerYaw) * 5.6;
          this.playerVz = Math.cos(this.playerYaw) * 5.6;
          this.playerScaleY = 1.16;
          this.playerScaleXZ = 0.88;
          soulsAudio.playJump();
          this.spawnParticles(this.playerX, 0.2, this.playerZ, 12, 0.48, 0.88, 1.0, 4.4);
          this.spearHeavyFollowupTarget = null;
        } else {
          this.playerVx *= Math.exp(-12 * dt);
          this.playerVz *= Math.exp(-12 * dt);
          if (p.actionTimer >= spec.duration) {
            this.playerY = 0;
            this.playerVy = 0;
            this.pendingDaggerHeavyStaminaRefund = 0;
            this.spearHeavyFollowupReady = false;
            this.spearHeavyFollowupTarget = null;
            p.comboWindow =
              p.action === 'light_1' ||
              p.action === 'light_2' ||
              p.action === 'light_3' ||
              p.action === 'light_4' ||
              p.action === 'light_5' ||
              p.action === 'heavy'
                ? 0.30
                : 0;
            p.action = 'idle';
          }
        }
      }
    } else if (p.action === 'heal') {
      this.playerVx *= Math.exp(-10 * dt);
      this.playerVz *= Math.exp(-10 * dt);
      if (!p.healApplied && p.actionTimer >= 0.34) {
        p.healApplied = true;
        const healAmt = this.soloMode ? 200 : Math.round(p.maxHp * 0.55);
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        if (this.soloMode) {
          this.callbacks.onSoloHeal?.();
        }
        soulsAudio.playHeal();
        soulsHaptics.trigger('heal');
        this.spawnParticles(this.playerX, 1.0, this.playerZ, 18, 1.0, 0.78, 0.25, 3.2, -1.5, 0.08);
        this.emitCombatText(`+${healAmt}`, 'heal', this.playerX, 2.0, this.playerZ);
      }
      if (p.actionTimer >= p.actionDuration) {
        p.action = 'idle';
      }
    } else {
      // Idle, Move, or Guard
      const guardPressedFresh = guardHeld && !this.wasGuardHeld;
      this.wasGuardHeld = guardHeld;
      if (guardHeld && p.exhaustedTimer <= 0) {
        if (p.action !== 'guard') {
          p.action = 'guard';
          p.guardHeldTime = 0;
        }
        p.guardHeldTime += dt;
        p.parryActive = p.guardHeldTime <= 0.22;
      } else {
        if (guardPressedFresh && p.exhaustedTimer > 0) {
          this.markStaminaWarning();
        }
        p.parryActive = false;
        p.guardHeldTime = 0;
        p.action = move.mag > 0.08 ? 'move' : 'idle';
      }

      const envSpec = getMapEnvironmentSpec(this.chapterIndex);
      const speedMult = getEffectivePlayerMoveSpeedMultiplier(
        this.equippedWeapon,
        this.chapterIndex,
      );
      const moveSpeed = (p.action === 'guard' ? 3.2 : 6.1) * speedMult;
      if (move.mag > 0.08) {
        const worldMoveYaw = computeCameraRelativeMoveYaw(this.camYaw, move.ix, move.iz);
        const targetVx = Math.sin(worldMoveYaw) * moveSpeed * move.mag;
        const targetVz = Math.cos(worldMoveYaw) * moveSpeed * move.mag;
        const damp = 1 - Math.exp(-envSpec.accelDamping * dt);
        this.playerVx = THREE.MathUtils.lerp(this.playerVx, targetVx, damp);
        this.playerVz = THREE.MathUtils.lerp(this.playerVz, targetVz, damp);

        const locked = this.getLockedTarget();
        if (locked) {
          const faceYaw = Math.atan2(
            locked.x - this.playerX,
            locked.z - this.playerZ,
          );
          this.playerYaw = shortestAngleLerp(this.playerYaw, faceYaw, 1 - Math.exp(-14 * dt));
        } else {
          this.playerYaw = shortestAngleLerp(this.playerYaw, worldMoveYaw, 1 - Math.exp(-13 * dt));
        }
      } else {
        const stopDamp = 1 - Math.exp(-envSpec.stopDamping * dt);
        this.playerVx *= 1 - stopDamp;
        this.playerVz *= 1 - stopDamp;
        if (envSpec.isSlippery && Math.hypot(this.playerVx, this.playerVz) > 1.75 && Math.random() < dt * 18) {
          const sGy = getChapterGroundHeight(
            this.chapterIndex,
            this.playerX,
            this.playerZ,
            this.isBossStage,
          );
          this.spawnParticles(this.playerX, sGy + 0.08, this.playerZ, 1, 0.8, 0.94, 1.0, 1.2, 4.0, 0.055);
        }
        const locked = this.getLockedTarget();
        if (locked) {
          const faceYaw = Math.atan2(
            locked.x - this.playerX,
            locked.z - this.playerZ,
          );
          this.playerYaw = shortestAngleLerp(this.playerYaw, faceYaw, 1 - Math.exp(-12 * dt));
        }
      }
    }

    // Integrate & resolve arena + pillar collision
    this.playerX += this.playerVx * dt;
    this.playerZ += this.playerVz * dt;
    const clamped = this.resolveWorldCollision(this.playerX, this.playerZ, 0.55);
    this.playerX = clamped.x;
    this.playerZ = clamped.z;

    // Chapter 3 Boss Arena: stepping off the volcanic island into the molten lava river kills instantly
    if (
      p.action !== 'dead' &&
      this.pendingOutcome === 'none' &&
      isPlayerInBossLavaRiver(this.chapterIndex, this.isBossStage, this.playerX, this.playerZ)
    ) {
      this.damageTaken += p.hp;
      p.hp = 0;
      p.action = 'dead';
      p.actionTimer = 0;
      this.playerY = -0.75;
      this.playerVx *= 0.2;
      this.playerVz *= 0.2;
      this.trauma = Math.min(1, this.trauma + 0.8);
      soulsAudio.playSlam();
      soulsAudio.playDefeat();
      soulsHaptics.trigger('defeat');
      const lavaGy = getChapterGroundHeight(
        this.chapterIndex,
        this.playerX,
        this.playerZ,
        this.isBossStage,
      );
      this.spawnShockwave(this.playerX, this.playerZ, 3.0, 0xff4510);
      this.spawnParticles(this.playerX, lavaGy + 0.35, this.playerZ, 26, 1.0, 0.36, 0.08, 6.4);
      this.setCue('RƠI XUỐNG SÔNG DUNG NHAM — TỬ VONG!', 2.2);
      this.emitCombatText('RƠI DUNG NHAM!', 'player_hit', this.playerX, 1.8, this.playerZ);
      this.defeatCause = 'Rơi xuống sông dung nham';
      this.pendingOutcome = 'defeat';
      this.gameOverDelayTimer = 0.85;
      this.emitHudSnapshot();
    }

    // Exponentially damp squash-and-stretch back to 1
    const sDamp = 1 - Math.exp(-14 * dt);
    this.playerScaleY = THREE.MathUtils.lerp(this.playerScaleY, 1, sDamp);
    this.playerScaleXZ = THREE.MathUtils.lerp(this.playerScaleXZ, 1, sDamp);

    const speed = Math.hypot(this.playerVx, this.playerVz);
    this.animatePlayerRig(dt, speed);
  }

  private startPlayerAttack(
    attackKey: 'light_1' | 'light_2' | 'light_3' | 'light_4' | 'light_5' | 'light_6' | 'heavy' | 'heavy_2' | 'jump_slam',
    move: { ix: number; iz: number; mag: number },
  ): void {
    const p = this.player;
    const spec = getPlayerAttackSpec(this.equippedWeapon, attackKey, this.getActiveAttackSpeedMult());
    p.action = attackKey;
    p.actionTimer = 0;
    p.actionDuration = spec.duration;
    p.iFrameActive = false;
    p.parryActive = false;
    p.attackHitSet = false;
    p.comboWindow = 0;
    this.lastAttackKey = attackKey;
    if (attackKey === 'light_1') this.lastComboStep = 1;
    else if (attackKey === 'light_2') this.lastComboStep = 2;
    else if (attackKey === 'light_3') this.lastComboStep = 3;
    else if (attackKey === 'light_4') this.lastComboStep = 4;
    else if (attackKey === 'light_5') this.lastComboStep = 5;
    else if (attackKey === 'light_6') this.lastComboStep = 6;
    this.lastAttackWasHeavy = attackKey === 'heavy';

    const locked = this.getLockedTarget();
    if (locked) {
      this.playerYaw = Math.atan2(
        locked.x - this.playerX,
        locked.z - this.playerZ,
      );
    } else if (move.mag > 0.15) {
      this.playerYaw = computeCameraRelativeMoveYaw(this.camYaw, move.ix, move.iz);
    }
  }

  private spawnPlayerArrows(
    yawOffsets: number[],
    dmg: number,
    poiseDmg: number,
    speed: number,
    isPowered: boolean,
    chargeRatio = 0,
  ): void {
    const locked = this.getLockedTarget();
    const baseYaw = locked
      ? Math.atan2(locked.x - this.playerX, locked.z - this.playerZ)
      : this.playerYaw;
    const isLionBow = this.equippedWeaponSkin === 'lion_greatbow';
    const lionStyle = isLionBow ? computeLionGreatbowTrailStyle(chargeRatio) : null;
    for (const offset of yawOffsets) {
      const slot = this.projectiles.find((p) => !p.active);
      if (!slot) break;
      const yaw = baseYaw + offset;
      const dirX = Math.sin(yaw);
      const dirZ = Math.cos(yaw);
      slot.active = true;
      slot.team = 'player';
      slot.kind = isPowered ? 'heavy_arrow' : 'arrow';
      slot.skinId = this.equippedWeaponSkin;
      slot.chargeRatio = chargeRatio;
      slot.x = this.playerX + dirX * 0.9;
      const pArrowGy = getChapterGroundHeight(
        this.chapterIndex,
        slot.x,
        this.playerZ + dirZ * 0.9,
        this.isBossStage,
      );
      slot.y = pArrowGy + 1.38 + this.playerY;
      slot.z = this.playerZ + dirZ * 0.9;
      slot.vx = dirX * speed;
      slot.vy = 0;
      slot.vz = dirZ * speed;
      slot.life = 1.85;
      slot.damage = dmg;
      slot.poiseDamage = poiseDmg;
      slot.ownerX = this.playerX;
      slot.ownerZ = this.playerZ;
      slot.orbGroup.visible = false;
      slot.orbMesh.visible = true;
      slot.arrowGroup.visible = true;
      slot.shurikenGroup.visible = false;
      slot.ownerEnemyId = null;
      slot.evadedByPlayer = false;
      if (lionStyle) {
        slot.arrowTipMat.color.setHex(lionStyle.arrowTipHex);
        slot.arrowTipMat.emissive.setHex(lionStyle.arrowEmissiveHex);
        slot.arrowTipMat.emissiveIntensity = lionStyle.arrowEmissiveIntensity;
      } else {
        slot.arrowTipMat.color.setHex(0xaaff44);
        slot.arrowTipMat.emissive.setHex(0x6dff24);
        slot.arrowTipMat.emissiveIntensity = 2.2;
      }
      slot.group.scale.setScalar(isPowered ? 1.45 : 1.05);
      slot.group.rotation.set(0, yaw, 0);
      slot.group.position.set(slot.x, slot.y, slot.z);
      slot.group.visible = true;
    }
    if (isPowered) {
      this.spawnShockwave(
        this.playerX,
        this.playerZ,
        1.9,
        isLionBow ? 0xf5b82e : 0x9bff4d,
      );
    }
    if (this.equippedWeaponSkin === 'nature_bow') {
      this.spawnFallingLeaves(
        this.playerX + Math.sin(baseYaw) * 0.9,
        1.42 + this.playerY,
        this.playerZ + Math.cos(baseYaw) * 0.9,
        isPowered ? 7 : 4,
      );
    }
    soulsAudio.playSwing(isPowered);
    soulsHaptics.trigger(isPowered ? 'attack_heavy' : 'attack_light');
    if (lionStyle) {
      const mx = this.playerX + Math.sin(baseYaw) * 0.85;
      const mz = this.playerZ + Math.cos(baseYaw) * 0.85;
      const my = 1.36 + this.playerY;
      this.spawnParticles(
        mx,
        my,
        mz,
        isPowered ? 10 : 5,
        lionStyle.goldColor.r,
        lionStyle.goldColor.g,
        lionStyle.goldColor.b,
        3.6,
      );
      this.spawnParticles(
        mx,
        my,
        mz,
        Math.max(3, Math.round(4 + chargeRatio * 8)),
        lionStyle.darkColor.r,
        lionStyle.darkColor.g,
        lionStyle.darkColor.b,
        4.0,
        1.5,
        0.095,
      );
      if (lionStyle.blackSmokeCount > 0) {
        this.spawnSmokePuffs(mx, my, mz, 'black', lionStyle.blackSmokeCount + 1);
      }
    } else {
      this.spawnParticles(
        this.playerX + Math.sin(baseYaw) * 0.8,
        1.35 + this.playerY,
        this.playerZ + Math.cos(baseYaw) * 0.8,
        isPowered ? 12 : 6,
        0.65,
        1.0,
        0.35,
        3.5,
      );
    }
  }

  private spawnWeaponSkinImpactVfx(
    x: number,
    hitGy: number,
    z: number,
    big: boolean,
    backstab: boolean,
    chargeRatio = 0.5,
  ): void {
    const skin = this.equippedWeaponSkin;
    if (!skin) return;

    if (skin === 'gold_sword' && this.equippedWeapon === 'sword') {
      this.spawnParticles(x, hitGy + 1.25, z, 18, 1.0, 0.90, 0.34, 7.6, 2.2, 0.076);
      this.spawnParticles(x, hitGy + 1.32, z, 10, 1.0, 0.98, 0.78, 5.2, -1.0, 0.056);
      if (big) {
        this.spawnShockwave(x, z, 2.5, 0xffe066);
      }
    } else if (skin === 'fire_sword' && this.equippedWeapon === 'sword') {
      this.spawnParticles(x, hitGy + 1.25, z, 20, 1.0, 0.42, 0.06, 8.8, 7.5, 0.082);
      this.spawnParticles(x, hitGy + 1.15, z, 12, 1.0, 0.80, 0.18, 6.4, 3.8, 0.062);
      if (big) {
        this.spawnShockwave(x, z, 2.6, 0xff4c12);
      }
    } else if (skin === 'dark_moon_greatsword' && this.equippedWeapon === 'sword') {
      this.spawnParticles(x, hitGy + 1.25, z, 20, 0.40, 0.90, 1.0, 7.8, 2.0, 0.086);
      this.spawnParticles(x, hitGy + 1.35, z, 12, 0.88, 0.98, 1.0, 5.6, -1.2, 0.072);
      this.spawnShockwave(x, z, big ? 2.8 : 2.1, 0x5ee8ff);
    } else if (skin === 'black_steel_greathammer' && this.equippedWeapon === 'greathammer') {
      // Vụ nổ hiệu ứng sáng đen (Bright + Dark Obsidian-Gold Explosion)
      this.spawnShockwave(x, z, big ? 3.6 : 2.9, 0xfff0a0);
      this.spawnShockwave(x, z, big ? 2.7 : 2.1, 0x111218);
      this.spawnSmokePuffs(x, hitGy + 1.15, z, 'black', 8);
      this.spawnParticles(x, hitGy + 1.25, z, 24, 1.0, 0.92, 0.56, 9.4, 3.0, 0.095);
      this.spawnParticles(x, hitGy + 1.20, z, 20, 0.07, 0.07, 0.10, 7.8, 4.5, 0.115);
    } else if (skin === 'great_stars' && this.equippedWeapon === 'greathammer') {
      // Hiệu ứng máu đỏ sáng văng ra từ kẻ địch
      this.spawnParticles(x, hitGy + 1.25, z, 26, 0.98, 0.07, 0.08, 9.4, 12.0, 0.095);
      this.spawnParticles(x, hitGy + 1.30, z, 14, 1.0, 0.24, 0.18, 7.0, 9.5, 0.074);
      this.spawnShockwave(x, z, big ? 2.6 : 2.0, 0xe61c24);
    } else if (skin === 'lightning_dagger' && this.equippedWeapon === 'dagger') {
      if (backstab) {
        this.spawnSkyLightningStrike(x, hitGy, z);
      } else {
        this.spawnParticles(x, hitGy + 1.20, z, 16, 0.52, 0.94, 1.0, 7.8, 3.0, 0.070);
        this.spawnParticles(x, hitGy + 1.25, z, 8, 0.92, 0.99, 1.0, 5.5, 1.5, 0.055);
      }
    } else if (skin === 'heibai_dual' && this.equippedWeapon === 'dual_blades') {
      const hand = getDualBladeHandForAction(this.lastAttackKey);
      if (hand === 'black') {
        this.spawnSmokePuffs(x, hitGy + 1.15, z, 'black', 6);
        this.spawnParticles(x, hitGy + 1.22, z, 12, 0.08, 0.09, 0.12, 6.2, 2.0, 0.082);
        if (big) this.spawnShockwave(x, z, 2.2, 0x161822);
      } else if (hand === 'white') {
        this.spawnSmokePuffs(x, hitGy + 1.15, z, 'white', 6);
        this.spawnParticles(x, hitGy + 1.22, z, 12, 0.94, 0.97, 1.0, 6.2, 2.0, 0.082);
        if (big) this.spawnShockwave(x, z, 2.2, 0xf2f7ff);
      } else {
        this.spawnSmokePuffs(x, hitGy + 1.15, z, 'black', 4);
        this.spawnSmokePuffs(x, hitGy + 1.15, z, 'white', 4);
        this.spawnShockwave(x, z, 2.4, 0xe8effa);
      }
    } else if (skin === 'dancing_blade_of_ranah' && this.equippedWeapon === 'dual_blades') {
      this.spawnParticles(x, hitGy + 1.22, z, 18, 0.96, 0.12, 0.44, 7.6, 3.2, 0.082);
      this.spawnParticles(x, hitGy + 1.28, z, 10, 1.0, 0.56, 0.78, 5.8, 1.8, 0.062);
      if (big) {
        this.spawnShockwave(x, z, 2.3, 0xf0246b);
      }
    } else if (skin === 'nature_bow' && this.equippedWeapon === 'bow') {
      this.spawnFallingLeaves(x, hitGy + 1.32, z, big ? 9 : 5);
      this.spawnParticles(x, hitGy + 1.22, z, 14, 0.44, 0.96, 0.42, 6.4, 2.5, 0.072);
    } else if (skin === 'lion_greatbow' && this.equippedWeapon === 'bow') {
      const style = computeLionGreatbowTrailStyle(chargeRatio);
      this.spawnParticles(
        x,
        hitGy + 1.26,
        z,
        14,
        style.goldColor.r,
        style.goldColor.g,
        style.goldColor.b,
        7.8,
        3.0,
        0.082,
      );
      this.spawnParticles(
        x,
        hitGy + 1.24,
        z,
        Math.round(8 + chargeRatio * 14),
        style.darkColor.r,
        style.darkColor.g,
        style.darkColor.b,
        7.2,
        3.8,
        0.095,
      );
      if (style.blackSmokeCount > 0 || big) {
        this.spawnSmokePuffs(x, hitGy + 1.20, z, 'black', Math.max(3, style.blackSmokeCount + 2));
      }
      if (big || chargeRatio >= 0.45) {
        this.spawnShockwave(x, z, 2.4 + chargeRatio * 0.9, chargeRatio > 0.65 ? 0x16161d : 0xf5b82e);
      }
    }
  }

  private handleEnemyHitResult(
    er: EnemyRuntime,
    res: EnemyDamageResult,
    isHeavy: boolean,
    impactX: number,
    impactZ: number,
    projChargeRatio = 0.5,
  ): void {
    const e = er.state;
    if (res.evadedByBoss) {
      const dx = e.x - impactX;
      const dz = e.z - impactZ;
      const d = Math.hypot(dx, dz) || 1;
      const side = Math.random() < 0.5 ? 1 : -1;
      e.vx += (-dz / d) * 10.5 * side;
      e.vz += (dx / d) * 10.5 * side;
      soulsAudio.playRoll();
      this.spawnParticles(e.x, 1.15, e.z, 14, 0.62, 0.45, 0.95, 5.2);
      this.emitCombatText('NÉ ĐÒN!', 'parry', e.x, 2.35, e.z);
      this.setCue('KAGE NÉ ĐÒN!', 0.9);
      return;
    }

    this.damageDealt += res.damageDealt;

    const dx = e.x - impactX;
    const dz = e.z - impactZ;
    const d = Math.hypot(dx, dz) || 1;
    const kb = e.isBoss ? 1.8 : e.isMiniBoss ? 2.6 : 5.2;
    e.vx += (dx / d) * kb;
    e.vz += (dz / d) * kb;

    if (res.blockedByShield) {
      soulsAudio.playBlock();
      soulsHaptics.trigger('block');
      this.spawnParticles(e.x, 1.2, e.z, 10, 0.8, 0.85, 1.0, 5.5);
      this.emitCombatText(`${res.damageDealt} (ĐỠ)`, 'blocked', e.x, 2.2, e.z);
    } else {
      const big = res.wasRiposte || res.wasBackstab || isHeavy || res.killed;
      soulsAudio.playHit(isHeavy, res.wasRiposte || Boolean(res.wasBackstab));
      soulsHaptics.trigger(
        res.wasRiposte || res.wasBackstab || res.killed
          ? 'hit_crit'
          : isHeavy
            ? 'hit_heavy'
            : 'hit_light',
      );
      this.hitstopTimer = res.wasRiposte ? 0.08 : res.wasBackstab ? 0.06 : isHeavy ? 0.055 : 0.032;
      this.trauma = Math.min(1, this.trauma + (big ? 0.52 : 0.25));
      this.spawnParticles(
        e.x,
        e.isBoss ? 1.8 : e.isMiniBoss ? 1.45 : 1.15,
        e.z,
        big ? 22 : 12,
        res.wasBackstab && !res.wasRiposte ? 0.72 : 1.0,
        res.wasRiposte ? 0.82 : res.wasBackstab ? 0.45 : 0.35,
        res.wasBackstab ? 0.96 : 0.12,
        big ? 7.5 : 5.0,
      );

      // Weapon Skin Impact VFX (purely cosmetic)
      const hitGy = getChapterGroundHeight(this.chapterIndex, e.x, e.z, this.isBossStage);
      this.spawnWeaponSkinImpactVfx(
        e.x,
        hitGy,
        e.z,
        big,
        Boolean(res.wasBackstab),
        projChargeRatio,
      );

      const dmgLabel = res.wasBackstab && res.wasRiposte
        ? `ÁM SÁT x2.5 ${res.damageDealt}!`
        : res.wasRiposte
          ? `CHÍ MẠNG ${res.damageDealt}!`
          : res.wasBackstab
            ? `ĐÁNH LÉN x1.5 ${res.damageDealt}!`
            : `${res.damageDealt}`;
      this.emitCombatText(
        dmgLabel,
        res.wasRiposte || res.wasBackstab ? 'crit' : 'damage',
        e.x,
        e.isBoss ? 3.2 : e.isMiniBoss ? 2.6 : 2.1,
        e.z,
      );

      if (res.wasBackstab && !res.stanceBroken) {
        this.setCue(
          res.wasRiposte ? 'ÁM SÁT SAU LƯNG CHOÁNG x2.5!' : 'ĐÁNH LÉN SAU LƯNG x1.5!',
          1.35,
        );
      }
      if (res.stanceBroken) {
        this.setCue('PHÁ THẾ ĐỊCH — ĐÁNH CHÍ MẠNG!', 1.8);
      }
    }

    if (res.killed) {
      this.enemiesDefeated += 1;
      const reward = e.isBoss
        ? 5000
        : e.isMiniBoss
          ? 1800
          : e.archetype === 'sentinel' || e.archetype === 'ember_brute'
            ? 450
            : e.archetype === 'silent_assassin'
              ? 360
              : e.archetype === 'swamp_croc'
                ? 340
                : 280;
      if (!this.skinTestMode) {
        this.souls += reward;
        this.shopPoints += reward;
        this.callbacks.onPointsEarned?.(reward);
        if (e.isBoss || e.isMiniBoss) {
          this.callbacks.onBestiaryBossDefeated?.(e.archetype);
        }
        if (e.isBoss) {
          this.callbacks.onBossDefeated?.(this.chapterIndex);
        }
      }
      this.spawnParticles(e.x, 1.2, e.z, 26, 1.0, 0.65, 0.22, 6.2, 2.5, 0.11);
      if (this.lockedEnemyId === e.id) {
        this.lockedEnemyId = null;
      }
    }
  }

  private evaluatePlayerAttackHits(
    baseDmg: number,
    poiseDmg: number,
    range: number,
    arcCos: number,
    isHeavy: boolean,
  ): void {
    if (this.soloMode) {
      if (
        isTargetInHitArc(
          this.playerX,
          this.playerZ,
          this.playerYaw,
          this.soloOpponentX,
          this.soloOpponentZ,
          0.75,
          range,
          arcCos,
        )
      ) {
        const backstab =
          this.equippedWeapon === 'dagger' &&
          isAttackerBehindPlayer(
            this.playerX,
            this.playerZ,
            this.soloOpponentX,
            this.soloOpponentZ,
            this.soloOpponentYaw,
          );
        const finalDmg = backstab ? Math.round(baseDmg * 1.5) : baseDmg;
        if (this.equippedWeapon === 'spear' && this.player.action === 'heavy') {
          this.spearHeavyFollowupReady = true;
          this.spearHeavyFollowupTarget = {
            x: this.soloOpponentX,
            z: this.soloOpponentZ,
          };
          this.soloOpponentStaggerTimer = Math.max(
            this.soloOpponentStaggerTimer,
            SPEAR_HEAVY_STUN_SEC,
          );
          this.emitCombatText('CHOÁNG 0.5s!', 'parry', this.soloOpponentX, 2.2, this.soloOpponentZ);
        }
        this.spawnWeaponSkinImpactVfx(
          this.soloOpponentX,
          0,
          this.soloOpponentZ,
          isHeavy || backstab,
          backstab,
        );
        this.callbacks.onSoloAttackHit?.({ damage: finalDmg, range });
      }
      return;
    }

    let anyHit = false;
    for (const er of this.enemies) {
      const e = er.state;
      if (e.action === 'dying' || e.action === 'dead') continue;
      if (
        isTargetInHitArc(
          this.playerX,
          this.playerZ,
          this.playerYaw,
          e.x,
          e.z,
          e.radius,
          range,
          arcCos,
        )
      ) {
        anyHit = true;
        const res = applyPlayerHitToEnemy(
          e,
          baseDmg,
          poiseDmg,
          isHeavy,
          this.playerX,
          this.playerZ,
          Math.random,
          this.equippedWeapon,
        );
        this.handleEnemyHitResult(er, res, isHeavy, this.playerX, this.playerZ);

        // Dagger Heavy Dash-Through vs Stunned Enemy -> Zero Stamina Cost (full refund)
        if (
          this.equippedWeapon === 'dagger' &&
          isHeavy &&
          this.pendingDaggerHeavyStaminaRefund > 0 &&
          res.wasRiposte
        ) {
          this.player.stamina = Math.min(
            this.player.maxStamina,
            this.player.stamina + this.pendingDaggerHeavyStaminaRefund,
          );
          this.player.exhaustedTimer = 0;
          this.pendingDaggerHeavyStaminaRefund = 0;
          this.emitCombatText(
            '0 STAMINA!',
            'parry',
            this.playerX,
            2.28 + this.playerY,
            this.playerZ,
          );
          this.setCue('CHÉM XUYÊN KẺ CHOÁNG — KHÔNG TỐN STAMINA!', 1.6);
        }

        // Spear Heavy Phase 1 -> Knockback + 0.5s stun + Queue Phase 2 Jump 360 Slam
        if (this.equippedWeapon === 'spear' && this.player.action === 'heavy') {
          const kdx = e.x - this.playerX;
          const kdz = e.z - this.playerZ;
          const kd = Math.hypot(kdx, kdz) || 1;
          const pushDist = e.isBoss ? 1.35 : e.isMiniBoss ? 2.0 : 2.75;
          const pushed = this.resolveWorldCollision(
            e.x + (kdx / kd) * pushDist,
            e.z + (kdz / kd) * pushDist,
            e.radius,
          );
          e.x = pushed.x;
          e.z = pushed.z;
          e.vx = (kdx / kd) * (e.isBoss ? 4.2 : 7.8);
          e.vz = (kdz / kd) * (e.isBoss ? 4.2 : 7.8);
          if (e.hp > 0 && applySpearHeavyPhase1Hit(e, SPEAR_HEAVY_STUN_SEC)) {
            this.emitCombatText('ĐẨY LÙI & CHOÁNG 0.5s!', 'parry', e.x, 2.2, e.z);
          }
          this.spearHeavyFollowupReady = true;
          this.spearHeavyFollowupTarget = { x: e.x, z: e.z };
          this.setCue('ĐÂM TRÚNG — NHẢY QUAY BỔ GIÁO!', 1.3);
        } else if (
          this.equippedWeapon === 'spear' &&
          this.player.action === 'heavy_2' &&
          e.hp > 0
        ) {
          applySpearHeavySlowHit(e, SPEAR_HEAVY_SLOW_SEC);
          this.spawnShockwave(e.x, e.z, 3.1, 0x4edcff);
          this.spawnParticles(e.x, 0.9, e.z, 18, 0.42, 0.88, 1.0, 5.6, 2.0, 0.085);
          this.emitCombatText('CHẬM 3s!', 'parry', e.x, 2.5, e.z);
          this.setCue('BỔ GIÁO — LÀM CHẬM ĐỊCH 3 GIÂY!', 1.8);
        }
      }
    }
    if (anyHit) {
      this.emitHudSnapshot();
    }
  }

  private updateEnemies(dt: number): void {
    // Attack token pool: max 2 simultaneous non-boss attackers
    let activeAttackers = 0;
    for (const er of this.enemies) {
      const s = er.state;
      if (s.action === 'windup' || s.action === 'active' || s.action === 'recovery') {
        activeAttackers++;
      }
    }

    for (const er of this.enemies) {
      const e = er.state;
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      }
      if (e.ghostHp > e.hp) {
        e.ghostHp = Math.max(e.hp, e.ghostHp - (e.isBoss ? 120 : 65) * dt);
      } else {
        e.ghostHp = e.hp;
      }

      if (e.action === 'dead') continue;

      if (e.action === 'dying') {
        e.isInvisible = false;
        e.stealthAmbushPending = false;
        e.deathTimer -= dt;
        e.vx *= Math.exp(-8 * dt);
        e.vz *= Math.exp(-8 * dt);
        if (e.deathTimer <= 0) {
          e.action = 'dead';
          er.rig.root.visible = false;
        }
        this.animateEnemyRig(er, dt);
        continue;
      }

      tickEnemySlow(e, dt);
      const eDt = dt * getEnemyTimeScale(e);
      if (e.slowTimer > 0 && Math.random() < dt * 8) {
        const sGy = getChapterGroundHeight(this.chapterIndex, e.x, e.z, this.isBossStage);
        this.spawnParticles(e.x, sGy + 0.65, e.z, 1, 0.36, 0.86, 1.0, 1.6, 0.8, 0.068);
      }

      const stealthTick = tickEnemyStealth(e, eDt);
      if (stealthTick.expiredThisTick) {
        if (e.action !== 'windup' && e.action !== 'active') {
          e.stealthAmbushPending = false;
        }
        const revealGy = getChapterGroundHeight(this.chapterIndex, e.x, e.z, this.isBossStage);
        this.spawnParticles(e.x, revealGy + 0.9, e.z, 10, 0.62, 0.42, 0.98, 3.8);
      }
      if (e.isInvisible && Math.random() < eDt * 7) {
        const mistGy = getChapterGroundHeight(this.chapterIndex, e.x, e.z, this.isBossStage);
        this.spawnParticles(e.x, mistGy + 0.16, e.z, 1, 0.48, 0.32, 0.85, 1.2, 0.5, 0.08);
      }

      const dx = this.playerX - e.x;
      const dz = this.playerZ - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const toPlayerYaw = Math.atan2(dx, dz);

      if (e.attackCooldown > 0) {
        e.attackCooldown = Math.max(0, e.attackCooldown - eDt);
      }

      e.actionTimer += eDt;

      if (e.action === 'qte_grab') {
        e.shieldRaised = false;
        e.vx *= Math.exp(-12 * dt);
        e.vz *= Math.exp(-12 * dt);
        if (!this.qteState || !this.qteState.active || this.qteEnemyId !== e.id) {
          e.action = 'recovery';
          e.actionTimer = 0;
        }
      } else if (e.action === 'stance_broken') {
        e.shieldRaised = false;
        e.isInvisible = false;
        e.stealthAmbushPending = false;
        e.vx *= Math.exp(-10 * dt);
        e.vz *= Math.exp(-10 * dt);
        if (e.actionTimer >= e.actionDuration) {
          e.action = 'approach';
          e.actionTimer = 0;
          if (e.poise <= 0) {
            e.poise = e.maxPoise;
          }
        }
      } else if (e.action === 'hit') {
        e.vx *= Math.exp(-9 * dt);
        e.vz *= Math.exp(-9 * dt);
        if (e.actionTimer >= e.actionDuration) {
          e.action = 'approach';
          e.actionTimer = 0;
        }
      } else if (e.action === 'windup') {
        const spec = ENEMY_ATTACK_SPECS[e.attackType];
        e.shieldRaised = false;
        const isBackstepMove =
          e.attackType === 'veldris_backstep_sweep' ||
          e.attackType === 'sylvarok_backflip_heavy_arrow';
        // Track player smoothly during early windup (or re-aim after backflip)
        if (
          (isBackstepMove && e.actionTimer < spec.windup * 0.14) ||
          (e.attackType === 'sylvarok_backflip_heavy_arrow' && e.actionTimer >= spec.windup * 0.64) ||
          (!isBackstepMove && e.actionTimer < spec.windup * 0.65)
        ) {
          e.yaw = shortestAngleLerp(e.yaw, toPlayerYaw, 1 - Math.exp(-10 * dt));
        }

        if (e.attackType === 'malakor_sky_leap_stun') {
          if (e.actionTimer < spec.windup * 0.28) {
            const clampedTarget = this.resolveWorldCollision(this.playerX, this.playerZ, e.radius + 0.5);
            e.targetX = clampedTarget.x;
            e.targetZ = clampedTarget.z;
            e.vx *= Math.exp(-12 * dt);
            e.vz *= Math.exp(-12 * dt);
          } else {
            const rem = Math.max(dt, spec.windup - e.actionTimer);
            e.vx = (e.targetX - e.x) / rem;
            e.vz = (e.targetZ - e.z) / rem;
          }
        } else if (
          e.attackType === 'veldris_backstep_sweep' &&
          e.actionTimer >= spec.windup * 0.08 &&
          e.actionTimer <= spec.windup * 0.72
        ) {
          e.vx = -Math.sin(e.yaw) * 11.5;
          e.vz = -Math.cos(e.yaw) * 11.5;
        } else if (
          e.attackType === 'sylvarok_backflip_heavy_arrow' &&
          e.actionTimer >= spec.windup * 0.06 &&
          e.actionTimer <= spec.windup * 0.62
        ) {
          e.vx = -Math.sin(e.yaw) * 12.2;
          e.vz = -Math.cos(e.yaw) * 12.2;
        } else {
          e.vx *= Math.exp(-10 * dt);
          e.vz *= Math.exp(-10 * dt);
        }

        if (e.actionTimer >= spec.windup) {
          e.action = 'active';
          e.actionTimer = 0;
          e.hasHitPlayerThisSwing = false;
          e.hasFiredThisCast = false;
          e.comboStepFired = 0;
          if (e.attackType === 'malakor_sky_leap_stun') {
            e.x = e.targetX;
            e.z = e.targetZ;
            e.vx = 0;
            e.vz = 0;
          } else if (spec.lungeSpeed > 0) {
            e.vx = Math.sin(e.yaw) * spec.lungeSpeed;
            e.vz = Math.cos(e.yaw) * spec.lungeSpeed;
          }
          if (e.isInvisible) {
            e.isInvisible = false;
            const revGy = getChapterGroundHeight(this.chapterIndex, e.x, e.z, this.isBossStage);
            this.spawnParticles(e.x, revGy + 1.0, e.z, 12, 0.72, 0.45, 1.0, 4.5);
          }
          if (
            e.attackType !== 'ember_orb' &&
            e.attackType !== 'frost_barrage' &&
            e.attackType !== 'rapid_arrow' &&
            e.attackType !== 'arrow_fan' &&
            e.attackType !== 'shuriken_fan' &&
            e.attackType !== 'sylvarok_backflip_heavy_arrow' &&
            e.attackType !== 'malakor_triple_combo' &&
            e.attackType !== 'sylvarok_predator_blitz' &&
            e.attackType !== 'dagger_double_slash' &&
            e.attackType !== 'shadow_x_dash'
          ) {
            soulsAudio.playSwing(
              e.isBoss ||
                e.isMiniBoss ||
                e.attackType === 'overhead_slam' ||
                e.attackType === 'mace_crush' ||
                e.attackType === 'ground_eruption',
            );
          }
        }
      } else if (e.action === 'active') {
        const spec = ENEMY_ATTACK_SPECS[e.attackType];
        const isSustainedCharge =
          (e.attackType === 'croc_bullet_lunge' ||
            e.attackType === 'croc_boss_arm_charge') &&
          !e.hasHitPlayerThisSwing;
        if (isSustainedCharge) {
          e.vx = Math.sin(e.yaw) * spec.lungeSpeed;
          e.vz = Math.cos(e.yaw) * spec.lungeSpeed;
        } else {
          e.vx *= Math.exp(-5 * dt);
          e.vz *= Math.exp(-5 * dt);
        }

        if (
          e.attackType === 'ember_orb' ||
          e.attackType === 'frost_barrage' ||
          e.attackType === 'rapid_arrow' ||
          e.attackType === 'arrow_fan' ||
          e.attackType === 'shuriken_fan' ||
          e.attackType === 'sylvarok_backflip_heavy_arrow'
        ) {
          if (!e.hasFiredThisCast) {
            e.hasFiredThisCast = true;
            this.spawnProjectileVolley(e, e.attackType);
          }
        } else if (
          e.attackType === 'dagger_double_slash' ||
          e.attackType === 'shadow_x_dash'
        ) {
          // 2-Hit Sequential Combo / X-Dash Evaluation
          const prog = e.actionTimer / Math.max(0.01, spec.active);
          const desiredStep = prog >= 0.5 ? 2 : 1;
          if (desiredStep > e.comboStepFired) {
            e.comboStepFired = desiredStep;
            e.yaw = shortestAngleLerp(e.yaw, toPlayerYaw, 0.85);
            if (e.attackType === 'shadow_x_dash') {
              const dashSpd = desiredStep === 2 ? 22.0 : 16.5;
              e.vx = Math.sin(e.yaw) * dashSpd;
              e.vz = Math.cos(e.yaw) * dashSpd;
              soulsAudio.playSwing(desiredStep === 2);
              if (desiredStep === 2) {
                this.spawnShockwave(e.x, e.z, 3.6, 0x9c6bff);
                this.spawnParticles(e.x, 0.8, e.z, 18, 0.78, 0.48, 1.0, 6.2);
                this.trauma = Math.min(1, this.trauma + 0.36);
              }
            } else {
              e.vx = Math.sin(e.yaw) * (desiredStep === 2 ? 8.2 : 6.4);
              e.vz = Math.cos(e.yaw) * (desiredStep === 2 ? 8.2 : 6.4);
              soulsAudio.playSwing(false);
            }
            const beatHit = isTargetInHitArc(
              e.x,
              e.z,
              e.yaw,
              this.playerX,
              this.playerZ,
              0.55,
              spec.range,
              spec.arcCos,
            );
            if (beatHit) {
              const hitDmg = getEffectiveEnemyAttackDamage(e, e.attackType, desiredStep);
              this.applyEnemyHitOnPlayer(
                e,
                hitDmg,
                spec.poiseDamage,
                spec.parryable,
              );
            }
          }
        } else if (
          e.attackType === 'malakor_triple_combo' ||
          e.attackType === 'sylvarok_predator_blitz'
        ) {
          // 3-Hit Sequential Combo Evaluation
          const prog = e.actionTimer / Math.max(0.01, spec.active);
          const desiredStep = prog >= 0.66 ? 3 : prog >= 0.33 ? 2 : 1;
          if (desiredStep > e.comboStepFired) {
            e.comboStepFired = desiredStep;
            e.yaw = shortestAngleLerp(e.yaw, toPlayerYaw, 0.72);
            const stepLunge = spec.lungeSpeed * (desiredStep === 3 ? 1.2 : 0.92);
            e.vx = Math.sin(e.yaw) * stepLunge;
            e.vz = Math.cos(e.yaw) * stepLunge;
            soulsAudio.playSwing(desiredStep === 3);
            if (desiredStep === 3) {
              const swColor =
                e.archetype === 'boss_sylvarok' ? 0x6dff59 : 0xff7b24;
              this.spawnShockwave(e.x, e.z, 3.8, swColor);
              this.spawnParticles(e.x, 0.25, e.z, 16, 1.0, 0.55, 0.18, 6.2);
              this.trauma = Math.min(1, this.trauma + 0.38);
            }
            const beatHit = isTargetInHitArc(
              e.x,
              e.z,
              e.yaw,
              this.playerX,
              this.playerZ,
              0.55,
              spec.range,
              desiredStep === 3 ? -1.0 : spec.arcCos,
            );
            if (beatHit) {
              const dmgScale = desiredStep === 3 ? 1.35 : 1.0;
              this.applyEnemyHitOnPlayer(
                e,
                Math.round(spec.damage * dmgScale),
                spec.poiseDamage,
                spec.parryable,
              );
            }
          }
        } else if (e.attackType === 'kaelgor_grab_throw') {
          if (!e.hasHitPlayerThisSwing) {
            const grabHit = isTargetInHitArc(
              e.x,
              e.z,
              e.yaw,
              this.playerX,
              this.playerZ,
              0.55,
              spec.range,
              spec.arcCos,
            );
            if (grabHit) {
              e.hasHitPlayerThisSwing = true;
              if (e.phase === 2) {
                if (this.player.iFrameActive || this.player.action === 'dead') {
                  this.handlePlayerSuccessfulDodge(false);
                } else {
                  e.action = 'qte_grab';
                  e.actionTimer = 0;
                  e.vx = 0;
                  e.vz = 0;
                  this.qteState = createQteState(
                    QTE_GRAB_DURATION,
                    'BỊ KAELGOR TÓM — GIẰNG CO ĐỂ THOÁT!',
                    'grab',
                  );
                  this.qteEnemyId = e.id;
                  this.player.action = 'stagger';
                  this.player.actionTimer = 0;
                  this.player.actionDuration = 0.25;
                  this.player.iFrameActive = false;
                  this.player.parryActive = false;
                  this.hitstopTimer = 0.05;
                  soulsAudio.playTelegraph();
                  soulsHaptics.trigger('damage_heavy');
                  this.setCue('KAELGOR TÓM LẤY BẠN — NHẤP LIÊN TỤC!', 2.2);
                  this.emitHudSnapshot();
                }
              } else {
                const grabRes = applyGrabThrowToPlayer(this.player, spec.damage, 1.3);
                if (!grabRes.grabbed) {
                  this.handlePlayerSuccessfulDodge(false);
                } else {
                  this.damageTaken += grabRes.hpDamage;
                  soulsAudio.playPlayerHurt();
                  if (this.player.hp <= 0 && this.pendingOutcome === 'none') {
                    this.defeatCause = `Bị ${e.name} tóm quăng`;
                    this.pendingOutcome = 'defeat';
                    this.gameOverDelayTimer = 0.75;
                    soulsAudio.playDefeat();
                    soulsHaptics.trigger('defeat');
                  } else {
                    soulsHaptics.trigger('damage_heavy');
                    this.grabTimer = 0.24;
                    this.grabEnemyId = e.id;
                    this.hitstopTimer = 0.05;
                    this.setCue('KAELGOR ĐÃ TÓM ĐƯỢC BẠN!', 1.1);
                  }
                  this.emitHudSnapshot();
                }
              }
            }
          }
        } else if (e.attackType === 'boss_weapon_clash') {
          if (!e.hasHitPlayerThisSwing) {
            const clashHit = isTargetInHitArc(
              e.x,
              e.z,
              e.yaw,
              this.playerX,
              this.playerZ,
              0.58,
              spec.range,
              spec.arcCos,
            );
            if (clashHit) {
              e.hasHitPlayerThisSwing = true;
              if (this.player.iFrameActive || this.player.action === 'dead') {
                this.handlePlayerSuccessfulDodge(false);
              } else {
                e.action = 'qte_grab';
                e.actionTimer = 0;
                e.vx = 0;
                e.vz = 0;
                this.qteState = createQteState(
                  BOSS_CLASH_QTE_DURATION,
                  'ĐỌ KIẾM GIẰNG CO — NHẤP LIÊN TỤC!',
                  'clash',
                );
                this.qteEnemyId = e.id;
                this.player.action = 'stagger';
                this.player.actionTimer = 0;
                this.player.actionDuration = 0.25;
                this.player.iFrameActive = false;
                this.player.parryActive = false;
                this.hitstopTimer = 0.06;
                soulsAudio.playParry();
                soulsHaptics.trigger('parry');
                this.spawnParticles(this.playerX, 1.35, this.playerZ, 20, 1.0, 0.85, 0.35, 7.5);
                this.spawnShockwave(this.playerX, this.playerZ, 2.4, 0xffd275);
                this.setCue('ĐỌ KIẾM VỚI BOSS — NHẤP LIÊN TỤC!', 2.2);
                this.emitHudSnapshot();
              }
            }
          }
        } else if (e.attackType === 'croc_boss_bite_grab') {
          if (!e.hasHitPlayerThisSwing) {
            const grabHit = isTargetInHitArc(
              e.x,
              e.z,
              e.yaw,
              this.playerX,
              this.playerZ,
              0.58,
              spec.range,
              spec.arcCos,
            );
            if (grabHit) {
              e.hasHitPlayerThisSwing = true;
              if (this.player.iFrameActive || this.player.action === 'dead') {
                this.handlePlayerSuccessfulDodge(false);
              } else {
                e.action = 'qte_grab';
                e.actionTimer = 0;
                e.vx = 0;
                e.vz = 0;
                this.qteState = createQteState(
                  QTE_GRAB_DURATION,
                  'NHẤN LIÊN TỤC ĐỂ THOÁT HÀM CÁ SẤU!',
                  'grab',
                );
                this.qteEnemyId = e.id;
                this.player.action = 'stagger';
                this.player.actionTimer = 0;
                this.player.actionDuration = 0.25;
                this.player.iFrameActive = false;
                this.player.parryActive = false;
                this.hitstopTimer = 0.05;
                soulsAudio.playTelegraph();
                soulsHaptics.trigger('damage_heavy');
                this.setCue('BỊ KROXAR CHỤP LẤY — NHẤN LIÊN TỤC!', 2.2);
                this.emitHudSnapshot();
              }
            }
          }
        } else if (!e.hasHitPlayerThisSwing) {
          const hitPlayer = spec.aoeRadius
            ? dist <= spec.aoeRadius + 0.45
            : isTargetInHitArc(
                e.x,
                e.z,
                e.yaw,
                this.playerX,
                this.playerZ,
                0.55,
                spec.range,
                spec.arcCos,
              );

          if (spec.aoeRadius && e.actionTimer < 0.06) {
            soulsAudio.playSlam();
            this.trauma = Math.min(1, this.trauma + (e.isBoss ? 0.62 : 0.35));
            const swColor =
              e.archetype === 'boss_veldris' || e.archetype === 'miniboss_crimson_reaper'
                ? 0x52caff
                : e.archetype === 'miniboss_ancient_treant' ||
                    e.archetype === 'boss_sylvarok' ||
                    e.archetype === 'miniboss_bog_warden' ||
                    e.archetype === 'miniboss_mire_hag' ||
                    e.archetype === 'boss_kroxar'
                  ? 0x6dff59
                  : e.phase === 2
                    ? 0xff4510
                    : 0xff8a2b;
            this.spawnShockwave(e.x, e.z, spec.aoeRadius, swColor);
            this.spawnParticles(e.x, 0.2, e.z, 22, 1.0, 0.5, 0.15, 7.2);

            if (e.attackType === 'kaelgor_magma_eruption' && !e.hasFiredThisCast) {
              e.hasFiredThisCast = true;
              this.spawnProjectileVolley(e, 'kaelgor_magma_eruption');
            }
          }

          if (hitPlayer) {
            if (e.attackType === 'croc_bullet_lunge') {
              const res = resolveIncomingPlayerHit(
                this.player,
                spec.damage,
                spec.poiseDamage,
                e.x,
                e.z,
                this.playerX,
                this.playerZ,
                this.playerYaw,
                spec.parryable,
                this.playerY,
                e.attackType,
              );
              if (res.outcome === 'evaded') {
                e.hasHitPlayerThisSwing = true;
                this.handlePlayerSuccessfulDodge(false);
              } else {
                e.hasHitPlayerThisSwing = true;
                e.vx *= 0.25;
                e.vz *= 0.25;
                this.handlePlayerHitEffects(
                  res.outcome,
                  res.hpDamage,
                  this.playerX,
                  this.playerZ,
                  `Đòn lao húc của ${e.name}`,
                );
              }
            } else if (e.attackType === 'croc_boss_tail_whip') {
              e.hasHitPlayerThisSwing = true;
              const res = resolveIncomingPlayerHit(
                this.player,
                spec.damage,
                spec.poiseDamage,
                e.x,
                e.z,
                this.playerX,
                this.playerZ,
                this.playerYaw,
                spec.parryable,
                this.playerY,
                e.attackType,
              );
              if (res.outcome === 'evaded') {
                this.handlePlayerSuccessfulDodge(false);
              } else if (res.outcome === 'hit' || res.outcome === 'guard_broken') {
                const knockYaw = Math.atan2(this.playerX - e.x, this.playerZ - e.z);
                this.playerVx = Math.sin(knockYaw) * 15.8;
                this.playerVz = Math.cos(knockYaw) * 15.8;
                this.playerVy = 6.8;
                if (this.player.hp > 0) {
                  this.player.action = 'ragdoll';
                  this.player.actionTimer = 0;
                  this.player.actionDuration = CROC_BOSS_TAIL_RAGDOLL_SEC;
                }
                this.handlePlayerHitEffects(
                  res.outcome,
                  res.hpDamage,
                  this.playerX,
                  this.playerZ,
                  `Đòn quật đuôi của ${e.name}`,
                );
                this.setCue('DÍNH QUẬT ĐUÔI — VĂNG XA & RAGDOLL 2s!', 2.0);
                this.emitCombatText(`-${res.hpDamage} VĂNG!`, 'player_hit', this.playerX, 2.35, this.playerZ);
              } else {
                this.handlePlayerHitEffects(
                  res.outcome,
                  res.hpDamage,
                  this.playerX,
                  this.playerZ,
                  `Đòn quật đuôi của ${e.name}`,
                );
              }
            } else {
              e.hasHitPlayerThisSwing = true;
              if (e.attackType === 'croc_boss_arm_charge') {
                e.vx *= 0.3;
                e.vz *= 0.3;
              }
              const prevHp = this.player.hp;
              const effectiveDmg = getEffectiveEnemyAttackDamage(e, e.attackType);
              this.applyEnemyHitOnPlayer(e, effectiveDmg, spec.poiseDamage, spec.parryable);
              if (
                e.attackType === 'malakor_sky_leap_stun' &&
                !this.player.iFrameActive &&
                this.player.hp > 0 &&
                this.player.hp <= prevHp
              ) {
                if (applyStunToPlayer(this.player, 1.05)) {
                  this.setCue('BỊ CHOÁNG BỞI DƯ CHẤN THIÊN THẠCH!', 1.5);
                  this.emitCombatText('BỊ CHOÁNG!', 'player_hit', this.playerX, 2.35, this.playerZ);
                }
              }
            }
          }
        }

        if (e.action === 'active' && e.actionTimer >= spec.active) {
          if (e.attackType === 'croc_bullet_lunge' && !e.hasHitPlayerThisSwing) {
            e.action = 'stance_broken';
            e.actionTimer = 0;
            e.actionDuration = CROC_MISS_STUN_SEC;
            e.vx = 0;
            e.vz = 0;
            this.spawnParticles(e.x, 0.4, e.z, 12, 0.55, 0.72, 0.35, 3.8);
            this.setCue('CÁ SẤU LAO HỤT — CHOÁNG 1s!', 1.4);
            this.emitCombatText('CHOÁNG 1s!', 'parry', e.x, 1.9, e.z);
          } else {
            e.action = 'recovery';
            e.actionTimer = 0;
          }
        }
      } else if (e.action === 'recovery') {
        const spec = ENEMY_ATTACK_SPECS[e.attackType];
        const recSpeed = e.isBoss && e.phase === 2 ? 0.78 : 1.0;
        e.stealthAmbushPending = false;
        e.vx *= Math.exp(-10 * dt);
        e.vz *= Math.exp(-10 * dt);
        if (e.actionTimer >= spec.recovery * recSpeed) {
          const isRanged =
            e.archetype === 'pyromancer' ||
            e.archetype === 'miniboss_cinder_witch' ||
            e.archetype === 'miniboss_mire_hag' ||
            e.archetype === 'forest_archer' ||
            e.archetype === 'miniboss_thorn_ranger';
          e.action = isRanged ? 'retreat' : 'strafe';
          e.actionTimer = 0;
          e.actionDuration = 0.65 + Math.random() * 0.65;
          e.attackCooldown = e.isBoss
            ? e.archetype === 'boss_kage'
              ? e.phase === 2
                ? 0.42
                : 0.66
              : e.phase === 2
                ? 0.52
                : 0.88
            : e.archetype === 'forest_archer'
              ? 0.45 + Math.random() * 0.3
              : e.archetype === 'miniboss_thorn_ranger'
                ? 0.62 + Math.random() * 0.28
                : e.isMiniBoss
                  ? 0.85 + Math.random() * 0.4
                  : e.archetype === 'silent_assassin'
                    ? 0.55 + Math.random() * 0.4
                    : 0.9 + Math.random() * 0.6;
          e.strafeDir = Math.random() < 0.5 ? 1 : -1;
          e.shieldRaised =
            e.archetype === 'sentinel' ||
            e.archetype === 'miniboss_iron_warden' ||
            e.archetype === 'miniboss_void_paladin' ||
            e.archetype === 'miniboss_bog_warden';
        }
      } else {
        // Movement & Decision Policies per Archetype
        e.yaw = shortestAngleLerp(e.yaw, toPlayerYaw, 1 - Math.exp(-7 * dt));
        e.shieldRaised =
          e.archetype === 'sentinel' ||
          e.archetype === 'miniboss_iron_warden' ||
          e.archetype === 'miniboss_void_paladin' ||
          e.archetype === 'miniboss_bog_warden';

        // Trigger 5s Stealth (15s CD) for Silent Assassin, Shadow Blade, and Boss Kage
        if (
          canEnemyUseStealth(e.archetype) &&
          !e.isInvisible &&
          e.stealthCooldown <= 0 &&
          dist < 14.5 &&
          (e.isBoss || activeAttackers < 2)
        ) {
          if (activateEnemyStealth(e)) {
            if (this.lockedEnemyId === e.id) {
              this.lockedEnemyId = null;
            }
            soulsAudio.playRoll();
            const stGy = getChapterGroundHeight(this.chapterIndex, e.x, e.z, this.isBossStage);
            this.spawnParticles(e.x, stGy + 1.0, e.z, 20, 0.52, 0.35, 0.96, 4.8);
            this.setCue(
              e.isBoss
                ? 'KAGE TÀNG HÌNH — MẤT KHÓA MỤC TIÊU!'
                : 'SÁT THỦ TÀNG HÌNH — CẨN THẬN SAU LƯNG!',
              1.6,
            );
          }
        }

        if (e.isInvisible) {
          // Sprint around behind player's back to deliver a poise-breaking ambush
          const behindX = this.playerX - Math.sin(this.playerYaw) * 1.15;
          const behindZ = this.playerZ - Math.cos(this.playerYaw) * 1.15;
          const bdx = behindX - e.x;
          const bdz = behindZ - e.z;
          const bDist = Math.hypot(bdx, bdz) || 0.001;
          const stealthSpd = e.isBoss ? 8.4 : 7.0;
          e.vx = (bdx / bDist) * stealthSpd;
          e.vz = (bdz / bDist) * stealthSpd;
          e.yaw = shortestAngleLerp(e.yaw, toPlayerYaw, 1 - Math.exp(-14 * dt));

          const behindNow = isAttackerBehindPlayer(
            e.x,
            e.z,
            this.playerX,
            this.playerZ,
            this.playerYaw,
          );
          const strikeRange = e.isBoss ? 3.2 : 1.78;
          if (dist < strikeRange && (behindNow || e.stealthTimer < 1.1)) {
            const ambushAtk: EnemyAttackType =
              e.archetype === 'boss_kage' || e.archetype === 'miniboss_shadow_blade'
                ? 'shadow_x_dash'
                : 'dagger_double_slash';
            this.beginEnemyAttack(e, ambushAtk);
            activeAttackers++;
          }
        } else if (
          e.archetype === 'pyromancer' ||
          e.archetype === 'miniboss_cinder_witch' ||
          e.archetype === 'miniboss_mire_hag' ||
          e.archetype === 'forest_archer' ||
          e.archetype === 'miniboss_thorn_ranger'
        ) {
          // Kiter / Ranged Caster & Forest Archer policy
          const isArcher = e.archetype === 'forest_archer' || e.archetype === 'miniboss_thorn_ranger';
          const keepDist =
            e.archetype === 'miniboss_cinder_witch' || e.archetype === 'miniboss_mire_hag'
              ? 8.2
              : e.archetype === 'miniboss_thorn_ranger'
                ? 7.8
                : isArcher
                  ? 7.6
                  : 7.2;
          const kiteSpeed = isArcher ? 4.4 : 3.9;
          if (dist < keepDist) {
            e.vx = (-dx / dist) * kiteSpeed;
            e.vz = (-dz / dist) * kiteSpeed;
          } else if (dist > 15.5) {
            e.vx = (dx / dist) * 3.6;
            e.vz = (dz / dist) * 3.6;
          } else {
            const perpX = (-dz / dist) * e.strafeDir;
            const perpZ = (dx / dist) * e.strafeDir;
            e.vx = perpX * (isArcher ? 3.1 : 2.5);
            e.vz = perpZ * (isArcher ? 3.1 : 2.5);
          }
          if (e.attackCooldown <= 0 && (e.isMiniBoss || activeAttackers < 2) && dist < 21) {
            if ((e.archetype === 'miniboss_cinder_witch' || e.archetype === 'miniboss_mire_hag') && dist < 3.6) {
              this.beginEnemyAttack(e, 'boss_ember_nova');
            } else if (e.archetype === 'miniboss_cinder_witch' || e.archetype === 'miniboss_mire_hag') {
              this.beginEnemyAttack(e, 'frost_barrage');
            } else if (e.archetype === 'forest_archer') {
              this.beginEnemyAttack(e, 'rapid_arrow');
            } else if (e.archetype === 'miniboss_thorn_ranger') {
              if (dist < 3.4) {
                this.beginEnemyAttack(e, 'backhand_sweep');
              } else {
                this.beginEnemyAttack(e, Math.random() < 0.58 ? 'arrow_fan' : 'rapid_arrow');
              }
            } else {
              this.beginEnemyAttack(e, 'ember_orb');
            }
            activeAttackers++;
          }
        } else if (e.isBoss) {
          const isKage = e.archetype === 'boss_kage';
          const moveSpd = isKage
            ? e.phase === 2
              ? 6.4
              : 5.4
            : e.phase === 2
              ? 4.5
              : 3.6;
          const closeStop = isKage ? 2.15 : 3.6;
          if (dist > closeStop) {
            e.vx = (dx / dist) * moveSpd;
            e.vz = (dz / dist) * moveSpd;
          } else {
            const perpX = (-dz / dist) * e.strafeDir;
            const perpZ = (dx / dist) * e.strafeDir;
            e.vx = perpX * (isKage ? 3.4 : 2.0);
            e.vz = perpZ * (isKage ? 3.4 : 2.0);
          }
          if (e.attackCooldown <= 0) {
            const atk = this.chooseBossAttack(e, dist);
            this.beginEnemyAttack(e, atk);
          }
        } else if (e.isMiniBoss) {
          const moveSpd =
            e.archetype === 'miniboss_shadow_blade'
              ? 5.0
              : e.archetype === 'miniboss_frost_duelist' || e.archetype === 'miniboss_silent_warden'
                ? 4.6
                : e.archetype === 'miniboss_magma_colossus' || e.archetype === 'miniboss_ancient_treant'
                  ? 2.95
                  : 3.5;
          const ideal =
            e.archetype === 'miniboss_magma_colossus' || e.archetype === 'miniboss_ancient_treant'
              ? 3.2
              : e.archetype === 'miniboss_shadow_blade'
                ? 2.0
                : 2.8;
          if (dist > ideal + 0.5) {
            e.vx = (dx / dist) * moveSpd;
            e.vz = (dz / dist) * moveSpd;
          } else {
            const perpX = (-dz / dist) * e.strafeDir;
            const perpZ = (dx / dist) * e.strafeDir;
            e.vx = perpX * (moveSpd * 0.55);
            e.vz = perpZ * (moveSpd * 0.55);
          }
          if (e.attackCooldown <= 0 && dist < (e.archetype === 'miniboss_silent_warden' ? 14.0 : 6.4)) {
            const atk = this.chooseMiniBossAttack(e, dist);
            this.beginEnemyAttack(e, atk);
            activeAttackers++;
          }
        } else {
          // Regular melee archetypes
          const idealDist =
            e.archetype === 'sentinel' || e.archetype === 'bone_lancer'
              ? 2.65
              : e.archetype === 'ember_brute'
                ? 2.8
                : e.archetype === 'silent_assassin'
                  ? 1.25
                  : 2.15;
          const spd =
            e.archetype === 'silent_assassin'
              ? 5.0
              : e.archetype === 'ash_hound' || e.archetype === 'frost_stalker' || e.archetype === 'moss_stalker'
                ? 4.75
                : e.archetype === 'swamp_croc'
                  ? 4.35
                  : e.archetype === 'sentinel' || e.archetype === 'ember_brute'
                    ? 2.75
                    : 3.8;

          if (dist > idealDist + 0.45) {
            e.vx = (dx / dist) * spd;
            e.vz = (dz / dist) * spd;
          } else {
            const perpX = (-dz / dist) * e.strafeDir;
            const perpZ = (dx / dist) * e.strafeDir;
            e.vx = perpX * (spd * 0.55);
            e.vz = perpZ * (spd * 0.55);
          }

          if (e.attackCooldown <= 0 && activeAttackers < 2) {
            if (e.archetype === 'hollow' && dist < 4.4) {
              this.beginEnemyAttack(e, dist > 2.8 ? 'lunge_thrust' : Math.random() < 0.4 ? 'backhand_sweep' : 'slash_combo');
              activeAttackers++;
            } else if (e.archetype === 'sentinel' && dist < 3.4) {
              this.beginEnemyAttack(e, Math.random() < 0.38 ? 'shield_bash' : 'overhead_slam');
              activeAttackers++;
            } else if (e.archetype === 'ash_hound' && dist < 5.0) {
              this.beginEnemyAttack(e, Math.random() < 0.72 ? 'claw_pounce' : 'dash_uppercut');
              activeAttackers++;
            } else if (e.archetype === 'moss_stalker' && dist < 5.0) {
              this.beginEnemyAttack(e, dist > 3.2 ? 'claw_pounce' : Math.random() < 0.5 ? 'spin_slash' : 'backhand_sweep');
              activeAttackers++;
            } else if (e.archetype === 'swamp_croc' && dist < 9.5) {
              if (dist < 3.25) {
                this.beginEnemyAttack(e, Math.random() < 0.65 ? 'croc_tail_whip' : 'croc_bullet_lunge');
              } else {
                this.beginEnemyAttack(e, 'croc_bullet_lunge');
              }
              activeAttackers++;
            } else if (e.archetype === 'frost_stalker' && dist < 4.0) {
              this.beginEnemyAttack(e, dist > 2.9 ? 'dash_uppercut' : Math.random() < 0.45 ? 'spin_slash' : 'twin_flurry');
              activeAttackers++;
            } else if (e.archetype === 'bone_lancer' && dist < 4.6) {
              this.beginEnemyAttack(e, dist > 2.7 ? 'spear_skewer' : 'backhand_sweep');
              activeAttackers++;
            } else if (e.archetype === 'ember_brute' && dist < 4.1) {
              this.beginEnemyAttack(e, Math.random() < 0.45 ? 'mace_crush' : Math.random() < 0.7 ? 'ground_eruption' : 'overhead_slam');
              activeAttackers++;
            } else if (e.archetype === 'silent_assassin' && dist < 2.0) {
              this.beginEnemyAttack(e, 'dagger_double_slash');
              activeAttackers++;
            }
          }
        }
      }

      // Enemy-enemy soft separation + Arena collision
      for (const other of this.enemies) {
        if (other === er || other.state.action === 'dead' || other.state.action === 'dying') continue;
        const sdx = e.x - other.state.x;
        const sdz = e.z - other.state.z;
        const sDist = Math.hypot(sdx, sdz);
        const minSep = e.radius + other.state.radius + 0.35;
        if (sDist > 0.001 && sDist < minSep) {
          const push = (minSep - sDist) * 4.5;
          e.vx += (sdx / sDist) * push * dt * 10;
          e.vz += (sdz / sDist) * push * dt * 10;
        }
      }

      e.x += e.vx * eDt;
      e.z += e.vz * eDt;
      const clamped = this.resolveWorldCollision(e.x, e.z, e.radius);
      if (e.isBoss) {
        const lavaSafe = clampBossInsideLavaEdge(
          this.chapterIndex,
          this.isBossStage,
          clamped.x,
          clamped.z,
          e.radius,
        );
        e.x = lavaSafe.x;
        e.z = lavaSafe.z;
      } else {
        e.x = clamped.x;
        e.z = clamped.z;
      }

      this.animateEnemyRig(er, eDt);
    }
  }

  private chooseMiniBossAttack(e: EnemyState, dist: number): EnemyAttackType {
    const r = Math.random();
    if (e.archetype === 'miniboss_iron_warden') {
      if (dist > 3.6) return 'dash_uppercut';
      return r < 0.3 ? 'shield_bash' : r < 0.65 ? 'overhead_slam' : 'backhand_sweep';
    }
    if (e.archetype === 'miniboss_frost_duelist') {
      if (dist > 4.2) return 'dash_uppercut';
      return r < 0.42 ? 'twin_flurry' : r < 0.72 ? 'spin_slash' : 'boss_whirlwind';
    }
    if (e.archetype === 'miniboss_crimson_reaper') {
      if (dist > 4.6) return 'spear_skewer';
      return r < 0.45 ? 'scythe_reap' : r < 0.75 ? 'spin_slash' : 'boss_cleave';
    }
    if (e.archetype === 'miniboss_magma_colossus') {
      if (dist > 4.2) return 'ground_eruption';
      return r < 0.45 ? 'mace_crush' : r < 0.75 ? 'boss_slam' : 'boss_cleave';
    }
    if (e.archetype === 'miniboss_ancient_treant') {
      if (dist > 4.2) return 'ground_eruption';
      return r < 0.45 ? 'ground_eruption' : r < 0.75 ? 'mace_crush' : 'backhand_sweep';
    }
    if (e.archetype === 'miniboss_bog_warden') {
      if (dist > 4.2) return 'dash_uppercut';
      return r < 0.38 ? 'ground_eruption' : r < 0.72 ? 'shield_bash' : 'boss_cleave';
    }
    if (e.archetype === 'miniboss_shadow_blade') {
      if (dist > 3.4) return 'shadow_x_dash';
      return r < 0.55 ? 'dagger_double_slash' : r < 0.85 ? 'shadow_x_dash' : 'spin_slash';
    }
    if (e.archetype === 'miniboss_silent_warden') {
      if (dist > 4.8) return 'shuriken_fan';
      return r < 0.4 ? 'shuriken_fan' : r < 0.75 ? 'dagger_double_slash' : 'dash_uppercut';
    }
    // miniboss_void_paladin
    if (dist > 4.0) return 'dash_uppercut';
    return r < 0.35 ? 'shield_bash' : r < 0.7 ? 'spear_skewer' : 'boss_ember_nova';
  }

  private chooseBossAttack(e: EnemyState, dist: number): EnemyAttackType {
    const r = Math.random();
    if (shouldTriggerPhase2BossClash(e, r)) {
      return 'boss_weapon_clash';
    }
    if (e.archetype === 'boss_malakor') {
      // Malakor exclusive signature pair: malakor_sky_leap_stun & malakor_triple_combo
      if (dist > 5.4) {
        return r < 0.72 ? 'malakor_sky_leap_stun' : 'boss_lunge';
      }
      if (e.phase === 2) {
        if (r < 0.34) return 'malakor_sky_leap_stun';
        if (r < 0.68) return 'malakor_triple_combo';
        if (r < 0.84) return 'boss_whirlwind';
        return 'boss_ember_nova';
      }
      if (r < 0.42) return 'malakor_triple_combo';
      if (r < 0.78) return 'malakor_sky_leap_stun';
      return 'boss_cleave';
    }
    if (e.archetype === 'boss_veldris') {
      // Veldris exclusive signature pair: veldris_dash_slash & veldris_backstep_sweep
      if (dist > 5.6) {
        return r < 0.72 ? 'veldris_dash_slash' : 'frost_barrage';
      }
      if (e.phase === 2) {
        if (r < 0.36) return 'veldris_dash_slash';
        if (r < 0.70) return 'veldris_backstep_sweep';
        if (r < 0.85) return 'frost_barrage';
        return 'boss_whirlwind';
      }
      if (r < 0.44) return 'veldris_dash_slash';
      if (r < 0.82) return 'veldris_backstep_sweep';
      return 'scythe_reap';
    }
    if (e.archetype === 'boss_kaelgor') {
      // Kaelgor exclusive signature pair: kaelgor_grab_throw & kaelgor_magma_eruption
      if (dist > 5.2) {
        return r < 0.65 ? 'kaelgor_magma_eruption' : 'kaelgor_grab_throw';
      }
      if (e.phase === 2) {
        if (r < 0.40) return 'kaelgor_grab_throw';
        if (r < 0.76) return 'kaelgor_magma_eruption';
        return 'boss_ember_nova';
      }
      if (r < 0.46) return 'kaelgor_grab_throw';
      if (r < 0.84) return 'kaelgor_magma_eruption';
      return 'mace_crush';
    }
    if (e.archetype === 'boss_kroxar') {
      // Kroxar (Swamp Crocodile Man): unarmed claw swipe, tail whip (2s ragdoll), faster-than-arrow arm charge, 5s QTE bite grab
      if (dist > 6.0) {
        return r < 0.76 ? 'croc_boss_arm_charge' : 'croc_boss_bite_grab';
      }
      if (e.phase === 2) {
        if (r < 0.28) return 'croc_boss_arm_charge';
        if (r < 0.56) return 'croc_boss_bite_grab';
        if (r < 0.82) return 'croc_boss_tail_whip';
        return 'croc_boss_claw_swipe';
      }
      if (r < 0.24) return 'croc_boss_arm_charge';
      if (r < 0.48) return 'croc_boss_bite_grab';
      if (r < 0.74) return 'croc_boss_tail_whip';
      return 'croc_boss_claw_swipe';
    }
    if (e.archetype === 'boss_kage') {
      // Boss Kage (Silent Land): closes in fast, 3 parryable fast shurikens, dual-dash X slash (23 -> 46), dual dagger slash
      if (dist > 5.4) {
        return r < 0.62 ? 'shuriken_fan' : 'shadow_x_dash';
      }
      if (e.phase === 2) {
        if (r < 0.44) return 'shadow_x_dash';
        if (r < 0.74) return 'shuriken_fan';
        return 'dagger_double_slash';
      }
      if (r < 0.42) return 'shadow_x_dash';
      if (r < 0.74) return 'dagger_double_slash';
      return 'shuriken_fan';
    }
    // boss_sylvarok exclusive signature pair: sylvarok_backflip_heavy_arrow & sylvarok_predator_blitz
    if (dist > 6.4) {
      return r < 0.74 ? 'sylvarok_backflip_heavy_arrow' : 'sylvarok_predator_blitz';
    }
    if (e.phase === 2) {
      if (r < 0.38) return 'sylvarok_backflip_heavy_arrow';
      if (r < 0.76) return 'sylvarok_predator_blitz';
      return 'ground_eruption';
    }
    if (r < 0.44) return 'sylvarok_predator_blitz';
    if (r < 0.82) return 'sylvarok_backflip_heavy_arrow';
    return 'scythe_reap';
  }

  private beginEnemyAttack(e: EnemyState, atk: EnemyAttackType): void {
    e.attackType = atk;
    e.action = 'windup';
    e.actionTimer = 0;
    e.actionDuration = ENEMY_ATTACK_SPECS[atk].windup;
    e.shieldRaised = false;
    e.comboStepFired = 0;
    const clampedTarget = this.resolveWorldCollision(this.playerX, this.playerZ, e.radius + 0.5);
    e.targetX = clampedTarget.x;
    e.targetZ = clampedTarget.z;
    soulsAudio.playTelegraph();
  }

  private spawnProjectileVolley(e: EnemyState, attackType: EnemyAttackType): void {
    const dx = this.playerX - e.x;
    const dz = this.playerZ - e.z;
    const baseYaw = Math.atan2(dx, dz);

    const isShuriken = attackType === 'shuriken_fan';
    const isHeavyArrow = attackType === 'sylvarok_backflip_heavy_arrow';
    const isArrow = isHeavyArrow || attackType === 'rapid_arrow' || attackType === 'arrow_fan';
    const isRadialMagma = attackType === 'kaelgor_magma_eruption';
    const isSpread = attackType === 'frost_barrage' || attackType === 'arrow_fan' || isShuriken;
    const angles = isRadialMagma
      ? [-Math.PI * 0.75, -Math.PI * 0.25, Math.PI * 0.25, Math.PI * 0.75]
      : isShuriken
        ? [-0.20, 0, 0.20]
        : isSpread
          ? [-0.22, 0, 0.22]
          : [0];
    const speed = isShuriken
      ? SHURIKEN_SPEED
      : isHeavyArrow
        ? 25.5
        : attackType === 'rapid_arrow'
          ? 22.0
          : attackType === 'arrow_fan'
            ? 20.5
            : isRadialMagma
              ? 11.5
              : attackType === 'frost_barrage'
                ? 12.6
                : 13.5;

    const spec = ENEMY_ATTACK_SPECS[attackType];
    const dmg = isShuriken
      ? spec.damage
      : isHeavyArrow
        ? spec.damage
        : isArrow
          ? 18
          : isRadialMagma
            ? 24
            : isSpread
              ? 22
              : spec.damage;
    const poiseDmg = isShuriken
      ? spec.poiseDamage
      : isHeavyArrow
        ? spec.poiseDamage
        : isArrow
          ? 14
          : isSpread
            ? 24
            : spec.poiseDamage;

    for (const offset of angles) {
      const slot = this.projectiles.find((p) => !p.active);
      if (!slot) break;
      const yaw = (isRadialMagma ? e.yaw : baseYaw) + offset;
      const dirX = Math.sin(yaw);
      const dirZ = Math.cos(yaw);

      slot.active = true;
      slot.team = 'enemy';
      slot.kind = isShuriken
        ? 'shuriken'
        : isHeavyArrow
          ? 'heavy_arrow'
          : isArrow
            ? 'arrow'
            : 'orb';
      slot.ownerEnemyId = e.id;
      slot.x = e.x + dirX * 1.05;
      slot.z = e.z + dirZ * 1.05;
      const eArrowGy = getChapterGroundHeight(
        this.chapterIndex,
        slot.x,
        slot.z,
        this.isBossStage,
      );
      slot.y = eArrowGy + (isHeavyArrow ? 1.45 : 1.32);
      slot.vx = dirX * speed;
      slot.vy = 0;
      slot.vz = dirZ * speed;
      slot.life = isShuriken ? 1.5 : isArrow ? 1.85 : 2.4;
      slot.damage = dmg;
      slot.poiseDamage = poiseDmg;
      slot.ownerX = e.x;
      slot.ownerZ = e.z;
      slot.evadedByPlayer = false;

      slot.skinId = null;
      slot.chargeRatio = 0;
      slot.arrowTipMat.color.setHex(0xaaff44);
      slot.arrowTipMat.emissive.setHex(0x6dff24);
      slot.arrowTipMat.emissiveIntensity = 2.2;
      const isOrb = !isArrow && !isShuriken;
      slot.orbGroup.visible = isOrb;
      slot.orbMesh.visible = isOrb;
      slot.arrowGroup.visible = isArrow;
      slot.shurikenGroup.visible = isShuriken;
      const orbEl = resolveEnemyProjectileElement(e.archetype, attackType, this.chapterIndex);
      slot.orbElement = orbEl;
      if (isArrow) {
        slot.group.scale.setScalar(isHeavyArrow ? 1.9 : 1.0);
        slot.group.rotation.set(0, yaw, 0);
      } else if (isShuriken) {
        slot.group.scale.setScalar(1.15);
        slot.group.rotation.set(0, yaw, 0);
      } else {
        slot.group.rotation.set(0, 0, 0);
        if (orbEl === 'frost') {
          slot.orbMat.color.setHex(0xd8f8ff);
          slot.orbMat.emissive.setHex(0x38c8ff);
          slot.orbMat.emissiveIntensity = 3.2;
          slot.orbShellMat.color.setHex(0x70e4ff);
          slot.orbShellMat.opacity = 0.44;
          slot.orbRingMat.color.setHex(0xb5f4ff);
          slot.orbRingMat.opacity = 0.72;
          slot.group.scale.setScalar(1.06);
        } else if (orbEl === 'poison') {
          slot.orbMat.color.setHex(0xb4ff4f);
          slot.orbMat.emissive.setHex(0x34d828);
          slot.orbMat.emissiveIntensity = 3.3;
          slot.orbShellMat.color.setHex(0x28b836);
          slot.orbShellMat.opacity = 0.46;
          slot.orbRingMat.color.setHex(0x8cff40);
          slot.orbRingMat.opacity = 0.72;
          slot.group.scale.setScalar(1.08);
        } else if (orbEl === 'magma') {
          slot.orbMat.color.setHex(0xffa030);
          slot.orbMat.emissive.setHex(0xff2200);
          slot.orbMat.emissiveIntensity = 3.8;
          slot.orbShellMat.color.setHex(0xb82208);
          slot.orbShellMat.opacity = 0.54;
          slot.orbRingMat.color.setHex(0xff6a14);
          slot.orbRingMat.opacity = 0.76;
          slot.group.scale.setScalar(1.24);
        } else {
          // fire
          slot.orbMat.color.setHex(0xffdd75);
          slot.orbMat.emissive.setHex(0xff5500);
          slot.orbMat.emissiveIntensity = 3.6;
          slot.orbShellMat.color.setHex(0xff4810);
          slot.orbShellMat.opacity = 0.46;
          slot.orbRingMat.color.setHex(0xffaa22);
          slot.orbRingMat.opacity = 0.72;
          slot.group.scale.setScalar(1.1);
        }
      }
      slot.group.position.set(slot.x, slot.y, slot.z);
      slot.group.visible = true;
    }
    if (isHeavyArrow) {
      this.spawnShockwave(e.x, e.z, 2.5, 0x6dff59);
    } else if (isShuriken) {
      this.spawnParticles(e.x, 1.35, e.z, 10, 0.72, 0.45, 1.0, 4.2);
    }
    soulsAudio.playSwing(true);
  }

  private segmentDistToPoint2D(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    px: number,
    pz: number,
  ): number {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      const prevX = p.x;
      const prevZ = p.z;
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.group.position.set(p.x, p.y, p.z);
      if (p.kind === 'orb') {
        p.orbShellMesh.rotation.y += dt * 4.8;
        p.orbShellMesh.rotation.x += dt * 3.1;
        p.orbRing1.rotation.z += dt * 8.5;
        p.orbRing2.rotation.z -= dt * 7.2;
        p.orbShardsGroup.rotation.y -= dt * 6.5;
        p.orbShardsGroup.rotation.x += dt * 2.4;
      } else if (p.kind === 'shuriken') {
        p.shurikenGroup.rotation.y += dt * 28;
      }

      if (p.skinId === 'nature_bow' && (p.kind === 'arrow' || p.kind === 'heavy_arrow')) {
        if (Math.random() < dt * 28) {
          this.spawnFallingLeaves(p.x, p.y, p.z, p.kind === 'heavy_arrow' ? 2 : 1);
        }
      } else if (
        p.skinId === 'lion_greatbow' &&
        (p.kind === 'arrow' || p.kind === 'heavy_arrow')
      ) {
        const style = computeLionGreatbowTrailStyle(p.chargeRatio);
        this.spawnParticles(
          p.x,
          p.y,
          p.z,
          style.goldParticleCount,
          style.goldColor.r,
          style.goldColor.g,
          style.goldColor.b,
          1.2,
          0,
          0.075,
        );
        this.spawnParticles(
          p.x,
          p.y,
          p.z,
          style.blackParticleCount,
          style.darkColor.r,
          style.darkColor.g,
          style.darkColor.b,
          1.45,
          0,
          0.08 + p.chargeRatio * 0.045,
        );
        if (style.blackSmokeCount > 0 && Math.random() < dt * 26) {
          this.spawnSmokePuffs(p.x, p.y, p.z, 'black', style.blackSmokeCount);
        }
      } else if (p.kind === 'orb') {
        if (Math.random() < 0.85) {
          if (p.orbElement === 'frost') {
            this.spawnParticles(p.x, p.y, p.z, 2, 0.56, 0.92, 1.0, 1.5, -0.4, 0.068);
          } else if (p.orbElement === 'poison') {
            this.spawnParticles(p.x, p.y, p.z, 2, 0.48, 0.98, 0.24, 1.4, -0.5, 0.072);
          } else if (p.orbElement === 'magma') {
            this.spawnParticles(p.x, p.y, p.z, 2, 1.0, 0.34, 0.05, 1.9, 3.2, 0.085);
            this.spawnParticles(p.x, p.y, p.z, 1, 0.28, 0.08, 0.05, 1.2, 1.5, 0.07);
          } else {
            // fire
            this.spawnParticles(p.x, p.y, p.z, 2, 1.0, 0.54, 0.12, 1.6, -1.6, 0.076);
          }
        }
      } else if (Math.random() < 0.65) {
        if (p.kind === 'shuriken') {
          this.spawnParticles(p.x, p.y, p.z, 1, 0.74, 0.45, 1.0, 1.4, 0, 0.06);
        } else if (p.kind === 'heavy_arrow') {
          this.spawnParticles(p.x, p.y, p.z, 2, 0.45, 1.0, 0.35, 1.6, 0, 0.085);
        } else if (p.kind === 'arrow') {
          this.spawnParticles(p.x, p.y, p.z, 1, 0.62, 1.0, 0.28, 0.9, 0, 0.055);
        }
      }

      if (p.team === 'player') {
        if (this.soloMode) {
          const distOpp = this.segmentDistToPoint2D(
            prevX,
            prevZ,
            p.x,
            p.z,
            this.soloOpponentX,
            this.soloOpponentZ,
          );
          if (distOpp < 1.05) {
            this.spawnWeaponSkinImpactVfx(
              this.soloOpponentX,
              0,
              this.soloOpponentZ,
              p.kind === 'heavy_arrow',
              false,
              p.chargeRatio,
            );
            this.callbacks.onSoloAttackHit?.({ damage: p.damage, range: 26 });
            p.active = false;
            p.group.visible = false;
            continue;
          }
        }
        let hitEnemy = false;
        for (const er of this.enemies) {
          const e = er.state;
          if (e.action === 'dying' || e.action === 'dead') continue;
          const dist = this.segmentDistToPoint2D(prevX, prevZ, p.x, p.z, e.x, e.z);
          if (dist < e.radius + 0.55) {
            const isPowered = p.damage >= 65 || p.kind === 'shuriken';
            const res = applyPlayerHitToEnemy(
              e,
              p.damage,
              p.poiseDamage,
              isPowered,
              p.ownerX,
              p.ownerZ,
            );
            this.handleEnemyHitResult(er, res, isPowered, p.ownerX, p.ownerZ, p.chargeRatio);
            p.active = false;
            p.group.visible = false;
            hitEnemy = true;
            this.emitHudSnapshot();
            break;
          }
        }
        if (hitEnemy) continue;
      } else {
        const distToPlayer = this.segmentDistToPoint2D(
          prevX,
          prevZ,
          p.x,
          p.z,
          this.playerX,
          this.playerZ,
        );
        if (!p.evadedByPlayer && distToPlayer < (p.kind === 'heavy_arrow' ? 1.05 : 0.88)) {
          const isParryableProj = p.kind === 'shuriken';
          const res = resolveIncomingPlayerHit(
            this.player,
            p.damage,
            p.poiseDamage,
            p.ownerX,
            p.ownerZ,
            this.playerX,
            this.playerZ,
            this.playerYaw,
            isParryableProj,
          );
          if (res.outcome === 'evaded') {
            p.evadedByPlayer = true;
            this.handlePlayerSuccessfulDodge(false);
          } else if (res.outcome === 'parried' && p.kind === 'shuriken') {
            this.parryCount++;
            this.player.parrySuccessTimer = 0.36;
            const targetEnemy =
              this.enemies.find(
                (er) =>
                  er.state.id === p.ownerEnemyId &&
                  er.state.action !== 'dead' &&
                  er.state.action !== 'dying',
              ) ??
              this.enemies.find(
                (er) => er.state.action !== 'dead' && er.state.action !== 'dying',
              );
            if (targetEnemy && targetEnemy.state.stealthAmbushPending) {
              applyParryPoiseToEnemy(targetEnemy.state, 0);
            }
            let rDirX = -p.vx;
            let rDirZ = -p.vz;
            if (targetEnemy) {
              rDirX = targetEnemy.state.x - p.x;
              rDirZ = targetEnemy.state.z - p.z;
            }
            const rLen = Math.hypot(rDirX, rDirZ) || 1;
            p.team = 'player';
            p.vx = (rDirX / rLen) * SHURIKEN_SPEED;
            p.vz = (rDirZ / rLen) * SHURIKEN_SPEED;
            p.damage = 38;
            p.poiseDamage = PARRY_POISE_DAMAGE;
            p.life = 1.6;
            p.ownerX = this.playerX;
            p.ownerZ = this.playerZ;
            soulsAudio.playParry();
            soulsHaptics.trigger('parry');
            this.triggerParryVisualFx('parry');
            this.hitstopTimer = 0.045;
            this.trauma = Math.min(1, this.trauma + 0.32);
            this.spawnParticles(this.playerX, 1.3, this.playerZ, 18, 1.0, 0.85, 0.35, 7.5);
            this.spawnShockwave(this.playerX, this.playerZ, 2.4, 0xffd275);
            this.setCue('PHẢN PHI TIÊU!', 1.4);
            this.emitCombatText('PHẢN PHI TIÊU!', 'parry', this.playerX, 2.2, this.playerZ);
            this.emitHudSnapshot();
            continue;
          } else {
            const shooter = p.ownerEnemyId
              ? this.enemies.find((er) => er.state.id === p.ownerEnemyId)?.state
              : undefined;
            const projSource = shooter
              ? `Đòn tầm xa của ${shooter.name}`
              : p.kind === 'shuriken'
                ? 'Phi tiêu bóng đêm'
                : p.kind === 'orb'
                  ? 'Đạn phép ma lực'
                  : 'Mũi tên tầm xa';
            if (p.kind === 'orb') {
              if (p.orbElement === 'frost') {
                this.spawnShockwave(p.x, p.z, 1.85, 0x70e4ff);
                this.spawnParticles(p.x, p.y, p.z, 16, 0.56, 0.92, 1.0, 5.2, 2.0, 0.078);
              } else if (p.orbElement === 'poison') {
                this.spawnShockwave(p.x, p.z, 1.85, 0x62ff40);
                this.spawnParticles(p.x, p.y, p.z, 16, 0.45, 0.96, 0.25, 5.0, 2.5, 0.082);
              } else if (p.orbElement === 'magma') {
                this.spawnShockwave(p.x, p.z, 2.2, 0xff4408);
                this.spawnParticles(p.x, p.y, p.z, 20, 1.0, 0.35, 0.06, 6.2, 6.0, 0.09);
              } else {
                this.spawnShockwave(p.x, p.z, 1.9, 0xff8022);
                this.spawnParticles(p.x, p.y, p.z, 16, 1.0, 0.55, 0.14, 5.6, 2.0, 0.082);
              }
            }
            this.handlePlayerHitEffects(res.outcome, res.hpDamage, p.x, p.z, projSource);
            p.active = false;
            p.group.visible = false;
            continue;
          }
        }
      }

      if (p.life <= 0 || Math.hypot(p.x, p.z) > ARENA_RADIUS + 2) {
        p.active = false;
        p.group.visible = false;
      }
    }
  }

  private handlePlayerSuccessfulDodge(jumpEvaded: boolean): void {
    this.perfectDodgeCount++;
    soulsHaptics.trigger('dodge');
    const daggerRes = recordDaggerDodgeSuccess(this.player, this.equippedWeapon);
    if (daggerRes.buffActivated) {
      this.setCue('NÉ 3 LẦN — TỐC ĐỘ ĐÁNH DAO GĂM x1.6 (3s)!', 1.9);
      this.emitCombatText('TỐC ĐỘ x1.6 (3s)!', 'parry', this.playerX, 2.35 + this.playerY, this.playerZ);
      this.spawnParticles(this.playerX, 1.0 + this.playerY, this.playerZ, 16, 0.72, 0.45, 1.0, 5.4);
    } else {
      const cueMsg = jumpEvaded
        ? 'NHẢY NÉ ĐÒN CHÉM NGANG!'
        : this.equippedWeapon === 'dagger'
          ? `NÉ HOÀN HẢO (${daggerRes.stacks}/3)!`
          : 'NÉ HOÀN HẢO!';
      this.setCue(cueMsg, 1.1);
      this.emitCombatText(
        jumpEvaded ? 'NHẢY NÉ!' : 'NÉ!',
        'parry',
        this.playerX,
        2.0 + this.playerY,
        this.playerZ,
      );
    }
    this.emitHudSnapshot();
  }

  private applyEnemyHitOnPlayer(
    e: EnemyState,
    dmg: number,
    poiseDmg: number,
    parryable: boolean,
  ): void {
    const res = resolveIncomingPlayerHit(
      this.player,
      dmg,
      poiseDmg,
      e.x,
      e.z,
      this.playerX,
      this.playerZ,
      this.playerYaw,
      parryable,
      this.playerY,
      e.attackType,
    );

    if (res.outcome === 'evaded') {
      const jumpEvaded = !this.player.iFrameActive && this.playerY > 0.1;
      this.handlePlayerSuccessfulDodge(jumpEvaded);
      return;
    }

    if (res.outcome === 'parried') {
      this.parryCount++;
      this.player.parrySuccessTimer = 0.36;
      const parryRes = applyParryPoiseToEnemy(e, PARRY_POISE_DAMAGE);
      this.hitstopTimer = parryRes.stanceBroken ? 0.095 : 0.075;
      this.trauma = Math.min(1, this.trauma + (parryRes.stanceBroken ? 0.72 : 0.45));
      soulsAudio.playParry();
      soulsHaptics.trigger(
        parryRes.stanceBroken || parryRes.brokenByStealthParry ? 'parry_break' : 'parry',
      );
      this.triggerParryVisualFx(
        parryRes.stanceBroken || parryRes.brokenByStealthParry ? 'stance_break' : 'parry',
      );
      this.spawnParticles(this.playerX, 1.3, this.playerZ, 26, 1.0, 0.85, 0.35, 8.5, 6.0, 0.1);
      this.spawnShockwave(this.playerX, this.playerZ, 2.8, 0xffd275);
      if (parryRes.brokenByStealthParry) {
        this.setCue('PHẢN ĐÒN PHÁ TÀNG HÌNH — CHOÁNG 1,6s!', 2.0);
        this.emitCombatText('PHÁ TÀNG HÌNH! CHOÁNG 1,6s', 'parry', e.x, 2.35, e.z);
      } else if (parryRes.stanceBroken) {
        this.setCue('PHẢN ĐÒN VỠ THẾ — ĐÁNH CHÍ MẠNG!', 2.0);
        this.emitCombatText('VỠ THẾ!', 'parry', e.x, 2.3, e.z);
      } else {
        this.setCue(
          `PHẢN ĐÒN! (-${PARRY_POISE_DAMAGE} TƯ THẾ · CÒN ${Math.ceil(parryRes.poiseRemaining)}/${e.maxPoise})`,
          1.7,
        );
        this.emitCombatText(`PHẢN ĐÒN (-${PARRY_POISE_DAMAGE})`, 'parry', e.x, 2.3, e.z);
      }
      this.emitHudSnapshot();
      return;
    }

    this.handlePlayerHitEffects(
      res.outcome,
      res.hpDamage,
      this.playerX,
      this.playerZ,
      `Hạ gục bởi ${e.name}`,
    );
    if (
      e.stealthAmbushPending &&
      isAttackerBehindPlayer(e.x, e.z, this.playerX, this.playerZ, this.playerYaw) &&
      this.player.hp > 0
    ) {
      e.stealthAmbushPending = false;
      if (breakPlayerPoiseFromBackstab(this.player)) {
        this.setCue('BỊ ĐÁNH LÉN SAU LƯNG — VỠ TƯ THẾ!', 1.8);
        this.emitCombatText('ĐÁNH LÉN VỠ THẾ!', 'player_hit', this.playerX, 2.4, this.playerZ);
        this.emitHudSnapshot();
      }
    }
  }

  private handlePlayerHitEffects(
    outcome: 'blocked' | 'guard_broken' | 'hit' | 'parried' | 'evaded',
    hpDamage: number,
    fxX: number,
    fxZ: number,
    sourceLabel?: string,
  ): void {
    this.damageTaken += hpDamage;
    if (outcome === 'blocked') {
      soulsAudio.playBlock();
      soulsHaptics.trigger('block');
      this.trauma = Math.min(1, this.trauma + 0.22);
      this.spawnParticles(fxX, 1.2, fxZ, 12, 0.85, 0.9, 1.0, 5.2);
      this.emitCombatText(`ĐỠ (-${hpDamage})`, 'blocked', this.playerX, 2.0, this.playerZ);
    } else {
      soulsAudio.playPlayerHurt();
      soulsHaptics.trigger(
        outcome === 'guard_broken' || hpDamage >= 35 ? 'damage_heavy' : 'damage_light',
      );
      this.hitstopTimer = 0.055;
      this.trauma = Math.min(1, this.trauma + 0.58);
      this.spawnParticles(fxX, 1.15, fxZ, 16, 0.9, 0.12, 0.12, 5.4);
      this.emitCombatText(`-${hpDamage}`, 'player_hit', this.playerX, 2.0, this.playerZ);
      if (outcome === 'guard_broken') {
        this.setCue('VỠ THẾ PHÒNG THỦ!', 1.5);
      }
    }

    if (this.player.hp <= 0 && this.pendingOutcome === 'none') {
      this.defeatCause = sourceLabel ?? 'Sinh lực cạn kiệt trong giao tranh';
      this.pendingOutcome = 'defeat';
      this.gameOverDelayTimer = 0.75;
      soulsAudio.playDefeat();
      soulsHaptics.trigger('defeat');
    }
    this.emitHudSnapshot();
  }

  private resolveQteSuccess(): void {
    const grabber = this.enemies.find((er) => er.state.id === this.qteEnemyId);
    const qteMode = this.qteState?.mode ?? 'grab';
    this.qteState = null;
    this.qteEnemyId = null;
    this.playerY = 0;
    this.playerVy = 0;
    this.playerVx = 0;
    this.playerVz = 0;
    this.player.action = 'idle';
    this.player.actionTimer = 0;

    if (qteMode === 'clash') {
      if (grabber && grabber.state.action !== 'dead' && grabber.state.action !== 'dying') {
        const res = applyPlayerHitToEnemy(
          grabber.state,
          BOSS_CLASH_WIN_DAMAGE,
          45,
          true,
          this.playerX,
          this.playerZ,
          () => 0.99,
          this.equippedWeapon,
        );
        this.handleEnemyHitResult(grabber, res, true, this.playerX, this.playerZ);
        if (grabber.state.hp > 0) {
          grabber.state.action = 'stance_broken';
          grabber.state.actionTimer = 0;
          grabber.state.actionDuration = QTE_SUCCESS_CLASH_STUN;
          grabber.state.attackCooldown = 1.4;
          grabber.state.vx = 0;
          grabber.state.vz = 0;
        }
      }
      soulsAudio.playParry();
      soulsHaptics.trigger('parry_break');
      this.triggerParryVisualFx('stance_break');
      this.hitstopTimer = 0.08;
      this.trauma = Math.min(1, this.trauma + 0.55);
      this.spawnShockwave(this.playerX, this.playerZ, 3.6, 0xffd275);
      this.spawnParticles(this.playerX, 1.3, this.playerZ, 24, 1.0, 0.84, 0.35, 6.2);
      this.setCue('PHÁ THẾ ĐỌ KIẾM — ĐÁNH BẬT BOSS!', 2.0);
      this.emitCombatText('THẮNG GIẰNG CO!', 'parry', this.playerX, 2.35, this.playerZ);
      this.emitHudSnapshot();
      return;
    }

    if (grabber && grabber.state.action !== 'dead' && grabber.state.action !== 'dying') {
      grabber.state.action = 'stance_broken';
      grabber.state.actionTimer = 0;
      grabber.state.actionDuration = QTE_SUCCESS_BOSS_STUN;
      grabber.state.attackCooldown = 1.25;
      grabber.state.vx = 0;
      grabber.state.vz = 0;
    }
    soulsAudio.playParry();
    soulsHaptics.trigger('parry_break');
    this.triggerParryVisualFx('stance_break');
    this.hitstopTimer = 0.06;
    this.trauma = Math.min(1, this.trauma + 0.45);
    this.spawnShockwave(this.playerX, this.playerZ, 3.2, 0x7dff5e);
    this.spawnParticles(this.playerX, 1.2, this.playerZ, 18, 0.7, 1.0, 0.4, 5.4);
    this.setCue(
      grabber?.state.archetype === 'boss_kaelgor'
        ? 'GIẰNG THOÁT KHỎI KAELGOR — BOSS CHOÁNG 1s!'
        : 'THOÁT KHỎI HÀM CÁ SẤU — BOSS CHOÁNG 1s!',
      2.0,
    );
    this.emitCombatText('THOÁT NẠN!', 'parry', this.playerX, 2.3, this.playerZ);
    this.emitHudSnapshot();
  }

  private resolveQteFail(): void {
    const grabber = this.enemies.find((er) => er.state.id === this.qteEnemyId);
    const qteMode = this.qteState?.mode ?? 'grab';
    this.qteState = null;
    this.qteEnemyId = null;
    const throwYaw = grabber ? grabber.state.yaw : normalizeAngle(this.playerYaw + Math.PI);
    const dmg =
      qteMode === 'clash'
        ? getEffectiveEnemyAttackDamage(
            grabber?.state ?? { archetype: 'boss_malakor' },
            'boss_weapon_clash',
          )
        : QTE_FAIL_BITE_DAMAGE;
    const res = applyGrabThrowToPlayer(this.player, dmg, qteMode === 'clash' ? 1.15 : 1.4);
    this.damageTaken += res.hpDamage;
    this.playerVx = Math.sin(throwYaw) * 16.8;
    this.playerVz = Math.cos(throwYaw) * 16.8;
    this.playerVy = 7.6;
    soulsAudio.playSlam();
    soulsAudio.playPlayerHurt();
    this.trauma = Math.min(1, this.trauma + 0.85);
    this.spawnShockwave(this.playerX, this.playerZ, 3.6, 0xff2e2e);
    this.spawnParticles(this.playerX, 1.3, this.playerZ, 26, 0.95, 0.14, 0.14, 7.2);
    this.setCue(
      qteMode === 'clash'
        ? `THUA GIẰNG CO (-${res.hpDamage} HP) — BỊ ĐÁNH VĂNG!`
        : `BỊ TÓM (-${res.hpDamage} HP) VÀ QUĂNG RA!`,
      2.2,
    );
    this.emitCombatText(
      qteMode === 'clash' ? `-${res.hpDamage} THẤT THẾ!` : `-${res.hpDamage} GẶM!`,
      'player_hit',
      this.playerX,
      2.4,
      this.playerZ,
    );
    if (grabber && grabber.state.action === 'qte_grab') {
      grabber.state.action = 'recovery';
      grabber.state.actionTimer = 0;
    }
    if (this.player.hp <= 0 && this.pendingOutcome === 'none') {
      const bossLabel = grabber?.state.name ?? 'Boss';
      this.defeatCause =
        qteMode === 'clash'
          ? `Thất thế trong đọ kiếm với ${bossLabel}`
          : `Bị ${bossLabel} tóm hạ`;
      this.pendingOutcome = 'defeat';
      this.gameOverDelayTimer = 0.75;
      soulsAudio.playDefeat();
      soulsHaptics.trigger('defeat');
    } else {
      soulsHaptics.trigger('damage_heavy');
    }
    this.emitHudSnapshot();
  }

  private checkWaveProgression(dt: number): void {
    const alive = this.enemies.some(
      (e) => e.state.action !== 'dead' && e.state.action !== 'dying',
    );
    if (alive || this.pendingOutcome !== 'none') return;

    this.waveClearDelay += dt;
    if (this.waveClearDelay < 1.25) return;

    if (this.skinTestMode) {
      this.player.flasks = this.player.maxFlasks;
      this.player.hp = this.player.maxHp;
      this.player.ghostHp = this.player.maxHp;
      soulsAudio.playHeal();
      this.spawnWave(0, false);
      const skinName = this.skinTestSkinId
        ? WEAPON_SKIN_CATALOG[this.skinTestSkinId].name.toUpperCase()
        : 'SKIN';
      this.waveBanner = `PHÒNG THỬ SKIN · ${skinName}`;
      this.waveBannerTimer = 1.8;
      this.setCue('ĐÃ TẠO LẠI MỤC TIÊU THỬ SKIN', 2.0);
      this.emitHudSnapshot();
      return;
    }

    const chapter = CAMPAIGN_CHAPTERS[this.chapterIndex];
    if (this.waveIndex + 1 < chapter.stages.length) {
      // Restorative Ember Surge between stages within a chapter
      this.player.flasks = Math.min(this.player.maxFlasks, this.player.flasks + 1);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.35));
      soulsAudio.playHeal();
      this.setCue('TÀN TRO HỒI PHỤC (+1 BÌNH TÀN TRO)', 2.4);
      this.spawnWave(this.waveIndex + 1, true);
      this.emitHudSnapshot();
    } else if (this.chapterIndex + 1 < CAMPAIGN_CHAPTERS.length) {
      // Chapter Main Boss Defeated -> Advance to next Chapter!
      this.chapterIndex += 1;
      this.envBurnTimer = 0;
      this.player.flasks = this.player.maxFlasks;
      this.player.hp = this.player.maxHp;
      this.playerX = 0;
      this.playerZ = 14.5;
      soulsAudio.playHeal();
      this.setCue(`MỞ KHÓA ${CAMPAIGN_CHAPTERS[this.chapterIndex].title}`, 3.0);
      this.spawnWave(0, false);
      this.emitHudSnapshot();
    } else {
      // Final Chapter Boss Defeated -> Full Campaign Victory!
      this.pendingOutcome = 'victory';
      this.gameOverDelayTimer = 1.05;
      soulsAudio.playVictory();
    }
  }

  private resolveWorldCollision(
    x: number,
    z: number,
    radius: number,
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    // Arena outer boundary
    const maxR = ARENA_RADIUS - radius;
    const r = Math.hypot(rx, rz);
    if (r > maxR && r > 0.001) {
      rx = (rx / r) * maxR;
      rz = (rz / r) * maxR;
    }
    // Stone Pillars
    for (const obs of this.world.obstacles) {
      const dx = rx - obs.x;
      const dz = rz - obs.z;
      const d = Math.hypot(dx, dz);
      const minD = obs.radius + radius;
      if (d < minD && d > 0.0001) {
        rx = obs.x + (dx / d) * minD;
        rz = obs.z + (dz / d) * minD;
      }
    }
    return { x: rx, z: rz };
  }

  private updateGameplayCamera(dt: number): void {
    const locked = this.getLockedTarget();
    if (locked) {
      const dx = locked.x - this.playerX;
      const dz = locked.z - this.playerZ;
      const targetCamYaw = Math.atan2(dx, dz);
      this.camYaw = shortestAngleLerp(this.camYaw, targetCamYaw, 1 - Math.exp(-8.5 * dt));
    }

    const camDist = locked ? 6.6 : 5.8;
    const backX = -Math.sin(this.camYaw) * Math.cos(this.camPitch) * camDist;
    const backZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch) * camDist;
    const height = 2.0 + Math.sin(this.camPitch) * camDist;

    const playerGroundY = getChapterGroundHeight(
      this.chapterIndex,
      this.playerX,
      this.playerZ,
      this.isBossStage,
    );
    let targetX = this.playerX + backX;
    let targetZ = this.playerZ + backZ;
    let targetY = Math.max(playerGroundY + 0.85, playerGroundY + height);

    // Pull camera in from pillars/arena bounds so it never clips
    for (const obs of this.world.obstacles) {
      const dx = targetX - obs.x;
      const dz = targetZ - obs.z;
      const d = Math.hypot(dx, dz);
      if (d < obs.radius + 0.65 && d > 0.001) {
        targetX = obs.x + (dx / d) * (obs.radius + 0.65);
        targetZ = obs.z + (dz / d) * (obs.radius + 0.65);
      }
    }
    const camR = Math.hypot(targetX, targetZ);
    if (camR > ARENA_RADIUS + 2.5) {
      targetX = (targetX / camR) * (ARENA_RADIUS + 2.5);
      targetZ = (targetZ / camR) * (ARENA_RADIUS + 2.5);
    }

    _camDesired.set(targetX, targetY, targetZ);
    const camDamp = 1 - Math.exp(-11.5 * dt);
    this.camera.position.lerp(_camDesired, camDamp);

    if (locked) {
      const lockGy = getChapterGroundHeight(
        this.chapterIndex,
        locked.x,
        locked.z,
        this.isBossStage,
      );
      _camLook.set(
        THREE.MathUtils.lerp(this.playerX, locked.x, 0.36),
        THREE.MathUtils.lerp(playerGroundY, lockGy, 0.36) + 1.55,
        THREE.MathUtils.lerp(this.playerZ, locked.z, 0.36),
      );
    } else {
      _camLook.set(
        this.playerX + Math.sin(this.camYaw) * 1.4,
        playerGroundY + 1.65,
        this.playerZ + Math.cos(this.camYaw) * 1.4,
      );
    }

    // Trauma-squared rotational/positional shake
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma;
      _camLook.x += (Math.random() * 2 - 1) * shake * 0.42;
      _camLook.y += (Math.random() * 2 - 1) * shake * 0.32;
      _camLook.z += (Math.random() * 2 - 1) * shake * 0.42;
    }

    const fovOffset = computeParryLensFovOffset(this.parryLensPulseTimer, this.parryFlashKind);
    const desiredFov = this.baseCameraFov + fovOffset;
    if (Math.abs(this.camera.fov - desiredFov) > 0.005) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(_camLook);
  }

  private triggerParryVisualFx(kind: 'parry' | 'stance_break'): void {
    this.parryFlashSeq += 1;
    this.parryFlashKind = kind;
    this.parryFlashTimer = PARRY_VISUAL_FLASH_DURATION;
    this.parryLensPulseTimer = PARRY_LENS_PULSE_DURATION;
  }

  private animatePlayerRig(dt: number, speed: number): void {
    const p = this.player;
    const rig = this.playerRig;
    const groundY = getChapterGroundHeight(
      this.chapterIndex,
      this.playerX,
      this.playerZ,
      this.isBossStage,
    );

    rig.root.position.set(this.playerX, groundY + this.playerY, this.playerZ);
    rig.root.rotation.y = this.playerYaw;
    rig.root.scale.set(this.playerScaleXZ, this.playerScaleY, this.playerScaleXZ);
    if (rig.contactShadowMesh) {
      rig.contactShadowMesh.position.y = 0.02 - this.playerY / Math.max(0.2, this.playerScaleY);
      const shadowScale = Math.max(0.52, 1 - this.playerY * 0.22);
      rig.contactShadowMesh.scale.setScalar(shadowScale);
    }

    // Hit flash
    const flash = p.hitFlashTimer > 0;
    for (let i = 0; i < rig.hitFlashMaterials.length; i++) {
      const mat = rig.hitFlashMaterials[i];
      if (flash) {
        mat.emissive.setHex(0xff3020);
        mat.emissiveIntensity = 1.6;
      } else {
        mat.emissive.copy(rig.baseEmissiveColors[i]);
        mat.emissiveIntensity = rig.baseEmissiveIntensities[i];
      }
    }

    // Distance-synced walk gait with facing-relative directional strafe/backpedal
    this.playerWalkPhase += speed * dt * 1.65;
    const sinP = Math.sin(this.playerYaw);
    const cosP = Math.cos(this.playerYaw);
    const localForward = this.playerVx * sinP + this.playerVz * cosP;
    const localRight = -this.playerVx * cosP + this.playerVz * sinP;
    const pose = computePlayerPose(
      p,
      speed,
      this.playerWalkPhase,
      this.elapsedTime,
      _playerPose,
      localForward,
      localRight,
      this.equippedWeapon,
      p.action === 'bow_charge' ? this.bowChargeTimer / BOW_MAX_CHARGE_SEC : 0,
      this.getActiveAttackSpeedMult(),
      this.qteState?.active ? this.qteState.mode : null,
    );
    applyPoseToRig(rig, pose, dt, speed, this.elapsedTime);
    this.updateRigWeaponSkinVfx(rig, dt);
  }

  private updateRigWeaponSkinVfx(rig: ArticulatedActorRig, dt: number): void {
    const skinId = rig.weaponSkinId;
    if (!skinId) return;

    if (rig.weaponAuraMeshes?.length) {
      for (let i = 0; i < rig.weaponAuraMeshes.length; i++) {
        const aura = rig.weaponAuraMeshes[i];
        const pulse = 0.96 + Math.sin(this.elapsedTime * 4.8 + i * 1.1) * 0.07;
        aura.scale.set(pulse, 1.0, pulse);
        const mat = aura.material as THREE.MeshBasicMaterial;
        const baseOp = skinId === 'heibai_dual' && i === 0 ? 0.30 : 0.18;
        mat.opacity = baseOp + Math.sin(this.elapsedTime * 5.2 + i) * 0.08;
      }
    }

    if (skinId === 'gold_sword' && rig.weaponVfxAnchors?.length) {
      if (Math.random() < dt * 15) {
        const anchor =
          rig.weaponVfxAnchors[Math.floor(Math.random() * rig.weaponVfxAnchors.length)];
        anchor.getWorldPosition(_v1);
        this.spawnParticles(_v1.x, _v1.y, _v1.z, 1, 1.0, 0.92, 0.36, 0.95, -1.2, 0.054);
      }
    } else if (skinId === 'fire_sword') {
      if (rig.weaponFlameMeshes?.length) {
        for (let i = 0; i < rig.weaponFlameMeshes.length; i++) {
          const fm = rig.weaponFlameMeshes[i];
          const flicker = 0.78 + Math.sin(this.elapsedTime * 19 + i * 1.7) * 0.28;
          fm.scale.set(flicker, 0.85 + Math.cos(this.elapsedTime * 23 + i) * 0.35, flicker);
          fm.rotation.y = this.elapsedTime * 6 + i;
        }
      }
      if (rig.weaponVfxAnchors?.length && Math.random() < dt * 24) {
        const anchor =
          rig.weaponVfxAnchors[Math.floor(Math.random() * rig.weaponVfxAnchors.length)];
        anchor.getWorldPosition(_v1);
        this.spawnParticles(
          _v1.x,
          _v1.y,
          _v1.z,
          1,
          1.0,
          0.32 + Math.random() * 0.34,
          0.05,
          1.35,
          -3.6,
          0.068,
        );
      }
    } else if (skinId === 'lightning_dagger') {
      if (rig.weaponLightningArcs?.length) {
        const sparkGate =
          Math.sin(this.elapsedTime * 11.3) > 0.45 || Math.sin(this.elapsedTime * 29.7) > 0.75;
        for (let i = 0; i < rig.weaponLightningArcs.length; i++) {
          const arc = rig.weaponLightningArcs[i];
          arc.visible = sparkGate && (Math.floor(this.elapsedTime * 26 + i) % 2 === 0);
          if (arc.visible) {
            arc.rotation.z = (Math.random() - 0.5) * 0.45;
          }
        }
      }
      if (rig.weaponVfxAnchors?.length && Math.random() < dt * 12) {
        const anchor =
          rig.weaponVfxAnchors[Math.floor(Math.random() * rig.weaponVfxAnchors.length)];
        anchor.getWorldPosition(_v1);
        this.spawnParticles(_v1.x, _v1.y, _v1.z, 1, 0.55, 0.94, 1.0, 2.4, 0.5, 0.052);
      }
    } else if (skinId === 'dark_moon_greatsword') {
      if (rig.weaponMoonAuraMeshes?.length) {
        for (let i = 0; i < rig.weaponMoonAuraMeshes.length; i++) {
          const aura = rig.weaponMoonAuraMeshes[i];
          const pulse = 0.96 + Math.sin(this.elapsedTime * 5.2 + i) * 0.08;
          aura.scale.set(pulse, 1.0, pulse);
          const mat = aura.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.22 + Math.sin(this.elapsedTime * 4.5 + i) * 0.09;
        }
      }
      if (rig.weaponVfxAnchors?.length && Math.random() < dt * 24) {
        const anchor =
          rig.weaponVfxAnchors[Math.floor(Math.random() * rig.weaponVfxAnchors.length)];
        anchor.getWorldPosition(_v1);
        const isCrystal = Math.random() < 0.35;
        this.spawnParticles(
          _v1.x,
          _v1.y,
          _v1.z,
          1,
          isCrystal ? 0.88 : 0.32 + Math.random() * 0.35,
          isCrystal ? 0.98 : 0.88,
          1.0,
          1.2,
          -1.4,
          isCrystal ? 0.062 : 0.075,
        );
      }
    } else if (skinId === 'heibai_dual' && rig.weaponVfxAnchors?.length) {
      if (Math.random() < dt * 14) {
        const idx = Math.floor(Math.random() * rig.weaponVfxAnchors.length);
        rig.weaponVfxAnchors[idx].getWorldPosition(_v1);
        const isBlackSide = idx < 2;
        if (isBlackSide) {
          this.spawnParticles(_v1.x, _v1.y, _v1.z, 1, 0.08, 0.08, 0.12, 0.9, -0.8, 0.058);
        } else {
          this.spawnParticles(_v1.x, _v1.y, _v1.z, 1, 0.94, 0.97, 1.0, 0.9, -0.8, 0.056);
        }
      }
    } else if (skinId === 'dancing_blade_of_ranah' && rig.weaponVfxAnchors?.length) {
      if (Math.random() < dt * 14) {
        const anchor =
          rig.weaponVfxAnchors[Math.floor(Math.random() * rig.weaponVfxAnchors.length)];
        anchor.getWorldPosition(_v1);
        const brightPink = Math.random() < 0.35;
        this.spawnParticles(
          _v1.x,
          _v1.y,
          _v1.z,
          1,
          brightPink ? 1.0 : 0.95,
          brightPink ? 0.56 : 0.14,
          brightPink ? 0.78 : 0.44,
          1.1,
          0.5,
          0.052,
        );
      }
    } else if (skinId === 'black_steel_greathammer' && rig.weaponVfxAnchors?.length) {
      if (Math.random() < dt * 11) {
        const anchor =
          rig.weaponVfxAnchors[Math.floor(Math.random() * rig.weaponVfxAnchors.length)];
        anchor.getWorldPosition(_v1);
        const darkCinder = Math.random() < 0.42;
        this.spawnParticles(
          _v1.x,
          _v1.y,
          _v1.z,
          1,
          darkCinder ? 0.08 : 0.96,
          darkCinder ? 0.08 : 0.76,
          darkCinder ? 0.12 : 0.24,
          0.95,
          -0.9,
          darkCinder ? 0.062 : 0.050,
        );
      }
    } else if (skinId === 'great_stars' && rig.weaponVfxAnchors?.length) {
      if (Math.random() < dt * 12) {
        const anchor =
          rig.weaponVfxAnchors[Math.floor(Math.random() * rig.weaponVfxAnchors.length)];
        anchor.getWorldPosition(_v1);
        this.spawnParticles(_v1.x, _v1.y, _v1.z, 1, 0.96, 0.08, 0.10, 0.85, 6.2, 0.052);
      }
    } else if (skinId === 'nature_bow' && rig.weaponVfxAnchors?.length) {
      if (Math.random() < dt * 9) {
        const anchor =
          rig.weaponVfxAnchors[Math.floor(Math.random() * rig.weaponVfxAnchors.length)];
        anchor.getWorldPosition(_v1);
        this.spawnParticles(_v1.x, _v1.y, _v1.z, 1, 0.46, 0.98, 0.44, 0.85, -0.7, 0.048);
        if (Math.random() < 0.18) {
          this.spawnFallingLeaves(_v1.x, _v1.y, _v1.z, 1);
        }
      }
    } else if (skinId === 'lion_greatbow' && rig.weaponVfxAnchors?.length) {
      if (Math.random() < dt * 10) {
        const anchor =
          rig.weaponVfxAnchors[Math.floor(Math.random() * rig.weaponVfxAnchors.length)];
        anchor.getWorldPosition(_v1);
        const darkSpark = Math.random() < 0.38;
        this.spawnParticles(
          _v1.x,
          _v1.y,
          _v1.z,
          1,
          darkSpark ? 0.08 : 0.96,
          darkSpark ? 0.08 : 0.76,
          darkSpark ? 0.11 : 0.22,
          0.95,
          -0.8,
          darkSpark ? 0.058 : 0.050,
        );
      }
    }
  }

  private animateSoloOpponentRig(dt: number): void {
    const rig = this.soloOpponentRig;
    if (!rig) return;
    const dx = this.soloOpponentX - this.soloOpponentPrevX;
    const dz = this.soloOpponentZ - this.soloOpponentPrevZ;
    this.soloOpponentPrevX = this.soloOpponentX;
    this.soloOpponentPrevZ = this.soloOpponentZ;
    const spd = Math.hypot(dx, dz) / Math.max(0.001, dt);
    this.soloOpponentWalkPhase += spd * dt * 1.65;

    const gy = getChapterGroundHeight(0, this.soloOpponentX, this.soloOpponentZ, false);
    rig.root.position.set(this.soloOpponentX, gy + this.soloOpponentY, this.soloOpponentZ);
    rig.root.rotation.y = this.soloOpponentYaw;

    if (this.soloOpponentHitFlash > 0) {
      this.soloOpponentHitFlash = Math.max(0, this.soloOpponentHitFlash - dt);
    }
    const flash = this.soloOpponentHitFlash > 0;
    for (let i = 0; i < rig.hitFlashMaterials.length; i++) {
      const mat = rig.hitFlashMaterials[i];
      if (flash) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 1.4;
      } else {
        mat.emissive.copy(rig.baseEmissiveColors[i]);
        mat.emissiveIntensity = rig.baseEmissiveIntensities[i];
      }
    }

    if (this.soloOpponentStaggerTimer > 0) {
      this.soloOpponentStaggerTimer = Math.max(0, this.soloOpponentStaggerTimer - dt);
    }

    const stats = this.soloOpponentStats;
    const effectiveAction: PlayerStats['action'] =
      this.soloOpponentStaggerTimer > 0 ? 'stagger' : this.soloOpponentAction;
    if (stats.action !== effectiveAction) {
      stats.action = effectiveAction;
      stats.actionTimer = 0;
    } else {
      stats.actionTimer += dt;
    }
    stats.actionDuration =
      effectiveAction === 'stagger' ? 1.1 : this.soloOpponentBlocking ? 0.5 : 0.48;
    stats.parryActive = this.soloOpponentParrying;

    const pose = computePlayerPose(
      stats,
      spd,
      this.soloOpponentWalkPhase,
      this.elapsedTime,
      _enemyPose,
      spd,
      0,
      this.soloOpponentWeapon,
      0,
      1,
      null,
    );
    applyPoseToRig(rig, pose, dt, spd, this.elapsedTime);
    this.updateRigWeaponSkinVfx(rig, dt);
  }

  private animateAllEnemyRigs(dt: number): void {
    for (const er of this.enemies) {
      this.animateEnemyRig(er, dt);
    }
  }

  private animateEnemyRig(er: EnemyRuntime, dt: number): void {
    const e = er.state;
    const rig = er.rig;
    const eGy = getChapterGroundHeight(this.chapterIndex, e.x, e.z, this.isBossStage);

    rig.root.visible = e.action !== 'dead' && (!e.isInvisible || e.action === 'dying');
    rig.root.position.set(e.x, eGy, e.z);
    rig.root.rotation.y = e.yaw;

    const flash = e.hitFlashTimer > 0;
    const isWindup = e.action === 'windup';
    const isSlowed = e.slowTimer > 0;
    for (let i = 0; i < rig.hitFlashMaterials.length; i++) {
      const mat = rig.hitFlashMaterials[i];
      if (flash) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 1.4;
      } else if (isSlowed) {
        mat.emissive.setHex(0x1f6e94);
        mat.emissiveIntensity = 0.55;
      } else {
        mat.emissive.copy(rig.baseEmissiveColors[i]);
        mat.emissiveIntensity = rig.baseEmissiveIntensities[i];
      }
    }

    // Weapon telegraph glow + Phase 2 Boss blazing ember sword
    if (rig.weaponGlowMat) {
      const isFrost =
        e.archetype === 'frost_stalker' ||
        e.archetype === 'miniboss_frost_duelist' ||
        e.archetype === 'boss_veldris';
      const isVoid = e.archetype === 'miniboss_void_paladin';
      const isSilent =
        e.archetype === 'silent_assassin' ||
        e.archetype === 'miniboss_shadow_blade' ||
        e.archetype === 'miniboss_silent_warden' ||
        e.archetype === 'boss_kage';
      const isForest =
        e.archetype === 'forest_archer' ||
        e.archetype === 'moss_stalker' ||
        e.archetype === 'swamp_croc' ||
        e.archetype === 'miniboss_bog_warden' ||
        e.archetype === 'miniboss_mire_hag' ||
        e.archetype === 'boss_kroxar' ||
        e.archetype === 'miniboss_thorn_ranger' ||
        e.archetype === 'miniboss_ancient_treant' ||
        e.archetype === 'boss_sylvarok';
      const isCasterOrEmber =
        e.archetype === 'pyromancer' ||
        e.archetype === 'miniboss_cinder_witch' ||
        e.archetype === 'ember_brute' ||
        e.archetype === 'miniboss_magma_colossus' ||
        e.archetype === 'boss_kaelgor';

      if (isWindup) {
        rig.weaponGlowMat.emissive.setHex(
          isFrost ? 0x56d8ff : isVoid || isSilent ? 0xb45eff : isForest ? 0x9bff4d : 0xff5a18,
        );
        rig.weaponGlowMat.emissiveIntensity = 2.6;
      } else if (e.isBoss && e.phase === 2) {
        rig.weaponGlowMat.emissive.setHex(
          isFrost ? 0xff2856 : isSilent ? 0xb85cff : isForest ? 0x5eff52 : 0xff4408,
        );
        rig.weaponGlowMat.emissiveIntensity = 2.1;
      } else if (isFrost) {
        rig.weaponGlowMat.emissive.setHex(0x3ab8f5);
        rig.weaponGlowMat.emissiveIntensity = 0.85;
      } else if (isVoid || isSilent) {
        rig.weaponGlowMat.emissive.setHex(isSilent ? 0x9c6bff : 0x8838db);
        rig.weaponGlowMat.emissiveIntensity = 0.95;
      } else if (isForest) {
        rig.weaponGlowMat.emissive.setHex(0x52d638);
        rig.weaponGlowMat.emissiveIntensity = 0.85;
      } else if (isCasterOrEmber) {
        rig.weaponGlowMat.emissive.setHex(0xff4510);
        rig.weaponGlowMat.emissiveIntensity = 1.4;
      } else {
        rig.weaponGlowMat.emissive.setHex(0x1a0800);
        rig.weaponGlowMat.emissiveIntensity = 0.15;
      }
    }

    // Ground AoE telegraph ring (tracks landing target for sky-leap!)
    if (rig.telegraphMesh) {
      const spec = ENEMY_ATTACK_SPECS[e.attackType];
      if (isWindup && spec.aoeRadius) {
        const t = Math.min(1, e.actionTimer / spec.windup);
        rig.telegraphMesh.visible = true;
        if (e.attackType === 'malakor_sky_leap_stun') {
          const wdx = e.targetX - e.x;
          const wdz = e.targetZ - e.z;
          const cosY = Math.cos(-e.yaw);
          const sinY = Math.sin(-e.yaw);
          rig.telegraphMesh.position.set(
            (wdx * cosY + wdz * sinY) / rig.scale,
            0.06,
            (-wdx * sinY + wdz * cosY) / rig.scale,
          );
        } else {
          rig.telegraphMesh.position.set(0, 0.06, 0);
        }
        rig.telegraphMesh.scale.setScalar(spec.aoeRadius * (0.4 + 0.6 * t));
        (rig.telegraphMesh.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.55 * t;
      } else {
        rig.telegraphMesh.visible = false;
        rig.telegraphMesh.position.set(0, 0.06, 0);
      }
    }

    const spd = Math.hypot(e.vx, e.vz);
    const cadenceScale = 1.45 / Math.max(0.85, Math.min(1.48, rig.scale * 0.92));
    er.walkPhase += spd * dt * cadenceScale;
    const sinE = Math.sin(e.yaw);
    const cosE = Math.cos(e.yaw);
    const localForward = e.vx * sinE + e.vz * cosE;
    const localRight = -e.vx * cosE + e.vz * sinE;
    const pose = computeEnemyPose(
      e,
      spd,
      er.walkPhase,
      this.elapsedTime,
      _enemyPose,
      localForward,
      localRight,
    );
    applyPoseToRig(rig, pose, dt, spd, this.elapsedTime);
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const pFloorY =
        getChapterGroundHeight(this.chapterIndex, p.x, p.z, this.isBossStage) + 0.04;
      if (p.y < pFloorY) {
        p.y = pFloorY;
        p.vy *= -0.35;
      }
      const fade = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.size * fade);
      _dummy.rotation.set(p.life * 4, p.life * 3, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setRGB(p.r * fade, p.g * fade, p.b * fade));
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
    this.updateSkinVfxPools(dt);
  }

  private updateSkinVfxPools(dt: number): void {
    // Update falling leaves (Nhiên Cung)
    let leafDirty = false;
    for (let i = 0; i < this.leafCount; i++) {
      const l = this.leaves[i];
      if (!l.active) continue;
      leafDirty = true;
      l.life += dt;
      if (l.life >= l.maxLife) {
        l.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.leafMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const sway = Math.sin(l.life * 6.5 + l.phase) * 1.4;
      l.x += (l.vx + sway) * dt;
      l.y += l.vy * dt;
      l.z += (l.vz + Math.cos(l.life * 5.2 + l.phase) * 1.1) * dt;
      const lFloor =
        getChapterGroundHeight(this.chapterIndex, l.x, l.z, this.isBossStage) + 0.04;
      if (l.y < lFloor) {
        l.y = lFloor;
        l.vy = 0;
        l.vx *= 0.6;
        l.vz *= 0.6;
      }
      const fade = Math.max(0.05, 1 - l.life / l.maxLife);
      _dummy.position.set(l.x, l.y, l.z);
      _dummy.scale.setScalar(l.scale * (0.4 + 0.6 * fade));
      _dummy.rotation.set(l.life * 3.8 + l.phase, l.life * 4.5, l.life * 2.7);
      _dummy.updateMatrix();
      this.leafMesh.setMatrixAt(i, _dummy.matrix);
      this.leafMesh.setColorAt(i, _color.setRGB(l.r, l.g, l.b));
    }
    if (leafDirty) {
      this.leafMesh.instanceMatrix.needsUpdate = true;
      if (this.leafMesh.instanceColor) {
        this.leafMesh.instanceColor.needsUpdate = true;
      }
    }

    // Update Black/White Smoke Puffs (Hắc Bạch Vô Thường)
    for (const s of this.smokePuffs) {
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const t = s.life / s.maxLife;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(s.baseScale * (0.8 + t * 1.45));
      s.mat.opacity = (1 - t) * 0.72;
    }

    // Update Sky Lightning Bolts (Dao Găm Sấm Sét Backstab)
    for (const b of this.skyLightnings) {
      if (!b.active) continue;
      b.life += dt;
      if (b.life >= b.maxLife) {
        b.active = false;
        b.group.visible = false;
        continue;
      }
      const t = b.life / b.maxLife;
      b.boltMat.opacity = Math.max(0, 1 - t * t);
      b.group.scale.set(1.15 * (1 - t * 0.35), 1, 1.15 * (1 - t * 0.35));
    }
  }

  private updateShockwaves(dt: number): void {
    for (const s of this.shockwaves) {
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const t = s.life / s.maxLife;
      const scale = THREE.MathUtils.lerp(0.4, s.maxRadius, t);
      s.mesh.scale.setScalar(scale);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }
  }

  public projectWorldToScreen(
    wx: number,
    wy: number,
    wz: number,
  ): { x: number; y: number; visible: boolean } {
    _projVec.set(wx, wy, wz);
    _projVec.project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const visible = _projVec.z >= -1 && _projVec.z <= 1;
    return {
      x: ((_projVec.x + 1) * 0.5) * w,
      y: ((-_projVec.y + 1) * 0.5) * h,
      visible,
    };
  }

  private emitHudSnapshot(): void {
    const locked = this.getLockedTarget();
    let lockedInfo: HudSnapshot['lockedTarget'] = null;
    if (locked) {
      const lGy = getChapterGroundHeight(
        this.chapterIndex,
        locked.x,
        locked.z,
        this.isBossStage,
      );
      const proj = this.projectWorldToScreen(
        locked.x,
        lGy + (locked.isBoss ? 1.85 : locked.isMiniBoss ? 1.55 : 1.32),
        locked.z,
      );
      lockedInfo = {
        id: locked.id,
        name: locked.name,
        screenX: proj.x,
        screenY: proj.y,
        visible: proj.visible,
        stanceBroken: locked.stanceBroken,
        poise: Math.round(locked.poise),
        maxPoise: locked.maxPoise,
      };
    }

    const bossRuntime = this.enemies.find(
      (e) => (e.state.isBoss || e.state.isMiniBoss) && e.state.action !== 'dead',
    );
    const activeBoss = bossRuntime
      ? {
          name: bossRuntime.state.name,
          title: bossRuntime.state.subtitle,
          kind: (bossRuntime.state.isBoss ? 'boss' : 'miniboss') as 'boss' | 'miniboss',
          hp: Math.round(bossRuntime.state.hp),
          maxHp: bossRuntime.state.maxHp,
          ghostHp: Math.round(bossRuntime.state.ghostHp),
          phase: bossRuntime.state.phase,
          stanceBroken: bossRuntime.state.action === 'stance_broken',
        }
      : null;

    const enemiesRemaining = this.enemies.filter(
      (e) => e.state.action !== 'dead' && e.state.action !== 'dying',
    ).length;

    const canRiposte = this.enemies.some(
      (e) =>
        e.state.action === 'stance_broken' &&
        Math.hypot(e.state.x - this.playerX, e.state.z - this.playerZ) < 4.2,
    );

    const chapter = CAMPAIGN_CHAPTERS[this.chapterIndex];

    this.callbacks.onHudUpdate({
      screen: this.screen,
      outcome: this.outcome,
      chapter: this.chapterIndex + 1,
      totalChapters: CAMPAIGN_CHAPTERS.length,
      chapterTitle: chapter.title,
      wave: this.waveIndex + 1,
      totalWaves: chapter.stages.length,
      waveBanner: this.waveBanner,
      waveBannerTimer: this.waveBannerTimer,
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      ghostHp: Math.round(this.player.ghostHp),
      stamina: Math.round(this.player.stamina),
      maxStamina: this.player.maxStamina,
      ghostStamina: Math.round(this.player.ghostStamina),
      staminaWarning: this.player.staminaWarningTimer > 0,
      staminaWarningRatio: Math.max(
        0,
        Math.min(1, this.player.staminaWarningTimer / STAMINA_WARNING_DURATION),
      ),
      staminaWarningCount: this.staminaWarningCount,
      poise: Math.round(this.player.poise),
      maxPoise: this.player.maxPoise,
      ghostPoise: Math.round(this.player.ghostPoise),
      flasks: this.player.flasks,
      maxFlasks: this.player.maxFlasks,
      souls: this.souls,
      shopPoints: this.shopPoints,
      equippedWeapon: this.equippedWeapon,
      equippedWeaponSkin: this.equippedWeaponSkin,
      daggerDodgeStacks: this.player.daggerDodgeStacks,
      daggerSpeedBuffTimer: Number(this.player.daggerSpeedBuffTimer.toFixed(2)),
      bowChargeRatio:
        this.player.action === 'bow_charge'
          ? Math.min(1, this.bowChargeTimer / BOW_MAX_CHARGE_SEC)
          : 0,
      bowChargeDamage:
        this.player.action === 'bow_charge'
          ? computeBowChargeDamage(this.bowChargeTimer)
          : 0,
      parryCount: this.parryCount,
      perfectDodgeCount: this.perfectDodgeCount,
      enemiesDefeated: this.enemiesDefeated,
      damageDealt: this.damageDealt,
      damageTaken: this.damageTaken,
      defeatCause: this.defeatCause,
      elapsedTime: this.elapsedTime,
      lockedTarget: lockedInfo,
      activeBoss,
      enemiesRemaining,
      bossReached: this.bossReached,
      actionCue: this.actionCue,
      canRiposte,
      environmentEffect: getMapEnvironmentSpec(this.chapterIndex).effectLabel,
      qte: this.qteState ? { ...this.qteState } : null,
      cutscene: this.cutsceneState?.active
        ? {
            active: true,
            title: getBossCutsceneTitle(this.cutsceneState.chapterIndex),
            subtitle: getBossCutsceneSubtitle(
              this.cutsceneState.chapterIndex,
              this.cutsceneState.timer,
            ),
            progress: Math.min(
              1,
              this.cutsceneState.timer / Math.max(0.1, this.cutsceneState.duration),
            ),
          }
        : null,
      soloMatch: this.soloMode
        ? {
            active: true,
            roomCode: this.soloRoomCode,
            opponentName: this.soloOpponentName,
            opponentWeapon: this.soloOpponentWeapon,
            opponentWeaponSkin: this.soloOpponentWeaponSkin,
            opponentHp: Math.round(this.soloOpponentHp),
            opponentMaxHp: this.soloOpponentMaxHp,
          }
        : null,
      isSkinTestMode: this.skinTestMode,
      skinTestSkinId: this.skinTestSkinId,
      parryFlashSeq: this.parryFlashSeq,
      parryFlashActive: this.parryFlashTimer > 0,
      parryFlashKind: this.parryFlashKind,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.unbindInputEvents();
    this.world.dispose();
    this.textures.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.leafMesh.geometry.dispose();
    (this.leafMesh.material as THREE.Material).dispose();
    for (const s of this.smokePuffs) {
      s.mesh.geometry.dispose();
      s.mat.dispose();
    }
    for (const b of this.skyLightnings) {
      disposeObjectResources(b.group, this.sharedTexturesSet);
    }
    for (const p of this.projectiles) {
      disposeObjectResources(p.group, this.sharedTexturesSet);
    }
    disposeObjectResources(this.playerRig.root, this.sharedTexturesSet);
    if (this.soloOpponentRig) {
      disposeObjectResources(this.soloOpponentRig.root, this.sharedTexturesSet);
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
