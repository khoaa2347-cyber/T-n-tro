import * as THREE from 'three';
import type { EnemyArchetype, PlayerWeaponId, WeaponSkinId } from './types';

export interface ArticulatedActorRig {
  root: THREE.Group;
  scale: number;
  pelvisPivot: THREE.Group;
  chestPivot: THREE.Group;
  headGroup: THREE.Group;
  leftShoulderPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  leftWristPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  weaponPivot: THREE.Group;
  leftHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  leftAnklePivot: THREE.Group;
  rightHipPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  rightAnklePivot: THREE.Group;
  capePivot?: THREE.Group;
  haloPivot?: THREE.Group;
  tailPivot?: THREE.Group;
  tailMidPivot?: THREE.Group;
  tailTipPivot?: THREE.Group;
  contactShadowMesh?: THREE.Mesh;
  slashTrailMesh: THREE.Mesh;
  slashTrailMat: THREE.MeshBasicMaterial;
  secondarySlashTrailMesh?: THREE.Mesh;
  secondarySlashTrailMat?: THREE.MeshBasicMaterial;
  weaponGlowMat?: THREE.MeshStandardMaterial;
  weaponSkinId?: WeaponSkinId | null;
  weaponVfxAnchors?: THREE.Object3D[];
  weaponFlameMeshes?: THREE.Mesh[];
  weaponMoonAuraMeshes?: THREE.Mesh[];
  weaponAuraMeshes?: THREE.Mesh[];
  weaponLightningArcs?: THREE.Mesh[];
  eyeMat?: THREE.MeshStandardMaterial;
  cutsceneArrowMesh?: THREE.Group;
  telegraphMesh?: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  baseEmissiveColors: THREE.Color[];
  baseEmissiveIntensities: number[];
}

function registerFlashMaterials(
  group: THREE.Group,
  excludeMats: Set<THREE.Material> = new Set(),
): {
  mats: THREE.MeshStandardMaterial[];
  colors: THREE.Color[];
  intensities: number[];
} {
  const mats: THREE.MeshStandardMaterial[] = [];
  const colors: THREE.Color[] = [];
  const intensities: number[] = [];
  const seen = new Set<THREE.MeshStandardMaterial>();
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material;
      if (
        mat instanceof THREE.MeshStandardMaterial &&
        !seen.has(mat) &&
        !excludeMats.has(mat)
      ) {
        seen.add(mat);
        mats.push(mat);
        colors.push(mat.emissive.clone());
        intensities.push(mat.emissiveIntensity);
      }
    }
  });
  return { mats, colors, intensities };
}

function addContactShadow(
  parent: THREE.Group,
  shadowTex: THREE.CanvasTexture,
  radius: number,
): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 24);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(geo, mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  parent.add(disc);
  return disc;
}

/**
 * Sculpted anatomical/fleshed-out limb segment from y = 0 downward to y = -length.
 * Uses LatheGeometry so biceps, forearms, thighs, and calves have organic muscle taper.
 */
function createMuscledLimbGeometry(
  topRadius: number,
  midRadius: number,
  bottomRadius: number,
  length: number,
  segments = 10,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(topRadius * 0.72, 0),
    new THREE.Vector2(topRadius, -length * 0.14),
    new THREE.Vector2(midRadius, -length * 0.42),
    new THREE.Vector2(bottomRadius * 1.06, -length * 0.78),
    new THREE.Vector2(bottomRadius * 0.78, -length),
  ];
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * Sculpted V-taper torso/ribcage extending from y = 0 (waist) upward to y = height (shoulders).
 */
function createTorsoGeometry(
  waistR: number,
  chestR: number,
  height: number,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(waistR * 0.85, 0),
    new THREE.Vector2(waistR, height * 0.18),
    new THREE.Vector2(waistR * 1.18, height * 0.48),
    new THREE.Vector2(chestR, height * 0.78),
    new THREE.Vector2(chestR * 0.76, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.scale(1.16, 1, 0.78);
  return geo;
}

function createSwordGeometry(length: number, width: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(width * 0.36, length * 0.84);
  shape.lineTo(0, length);
  shape.lineTo(-width * 0.36, length * 0.84);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.center();
  geo.translate(0, length * 0.5, 0);
  return geo;
}

function createLightningDaggerGeometry(length: number, width: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Jagged lightning-bolt dagger profile from hilt (0) to sharp zig-zag tip (length)
  shape.moveTo(-width * 0.34, 0);
  shape.lineTo(width * 0.34, 0);
  shape.lineTo(width * 0.16, length * 0.24);
  shape.lineTo(width * 0.72, length * 0.32);
  shape.lineTo(width * 0.04, length * 0.54);
  shape.lineTo(width * 0.62, length * 0.64);
  shape.lineTo(0, length);
  shape.lineTo(-width * 0.16, length * 0.66);
  shape.lineTo(-width * 0.68, length * 0.58);
  shape.lineTo(-width * 0.04, length * 0.36);
  shape.lineTo(-width * 0.58, length * 0.26);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.center();
  geo.translate(0, length * 0.5, 0);
  return geo;
}

function createNotchedCrescentBladeGeometry(length: number, width: number): THREE.ExtrudeGeometry {
  // Bạch Kiếm Khuyết: asymmetric curved white blade with a distinct moon-notch cutout along the edge
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.42, 0);
  shape.lineTo(width * 0.44, 0);
  shape.lineTo(width * 0.48, length * 0.38);
  // Crescent moon notch ("khuyết")
  shape.quadraticCurveTo(width * 0.04, length * 0.52, width * 0.42, length * 0.66);
  shape.lineTo(width * 0.30, length * 0.86);
  shape.lineTo(-width * 0.12, length);
  shape.lineTo(-width * 0.44, length * 0.78);
  shape.lineTo(-width * 0.48, length * 0.42);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: 0.030,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.010,
    bevelSegments: 2,
  });
  geo.center();
  geo.translate(0, length * 0.5, 0);
  return geo;
}

function createRanahScimitarGeometry(length: number, width: number): THREE.ExtrudeGeometry {
  // Dancing Blade of Ranah: graceful sweeping curved scimitar with subtle spiral wave edges
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.36, 0);
  shape.lineTo(width * 0.42, 0);
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const curveX = Math.pow(t, 1.75) * width * 2.15;
    const wave = Math.sin(t * Math.PI * 5) * width * 0.14;
    const halfW = width * (0.42 - t * 0.28);
    shape.lineTo(curveX + halfW + wave, length * t);
  }
  shape.lineTo(width * 2.15, length * 1.04);
  for (let i = steps; i >= 1; i--) {
    const t = i / steps;
    const curveX = Math.pow(t, 1.75) * width * 2.15;
    const wave = Math.sin(t * Math.PI * 5 + 0.9) * width * 0.12;
    const halfW = width * (0.36 - t * 0.24);
    shape.lineTo(curveX - halfW + wave, length * t);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.012);
  return geo;
}

const SLASH_SKIN_TEX_CACHE = new Map<WeaponSkinId, THREE.CanvasTexture>();

function getWeaponSkinSlashTexture(skinId: WeaponSkinId): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = SLASH_SKIN_TEX_CACHE.get(skinId);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (skinId === 'gold_sword') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(255, 195, 36, 0)');
    grad.addColorStop(0.26, 'rgba(255, 206, 56, 0.36)');
    grad.addColorStop(0.62, 'rgba(255, 226, 98, 0.78)');
    grad.addColorStop(0.88, 'rgba(255, 246, 178, 0.96)');
    grad.addColorStop(1.0, 'rgba(255, 255, 242, 0.98)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Royal sun-ray filigree streaks sweeping along the blade arc
    ctx.strokeStyle = 'rgba(255, 248, 196, 0.85)';
    ctx.lineWidth = 2.4;
    for (let s = 0; s < 3; s++) {
      ctx.beginPath();
      for (let x = 20; x <= 492; x += 14) {
        const y = 76 + s * 14 + Math.sin(x * 0.032 + s * 1.4) * 7;
        if (x === 20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.12, 'rgba(0,0,0,1)');
    mask.addColorStop(0.88, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);

    // Crisp 4-point star glints & fine golden dust
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 15; i++) {
      const sx = 34 + i * 31 + (i % 2 === 0 ? 6 : -5);
      const sy = 36 + ((i * 29) % 66);
      const r = 6 + (i % 3) * 4.5;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 252, 215, 0.96)' : 'rgba(255, 224, 98, 0.85)';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r);
      ctx.lineTo(sx + r * 0.24, sy - r * 0.24);
      ctx.lineTo(sx + r, sy);
      ctx.lineTo(sx + r * 0.24, sy + r * 0.24);
      ctx.lineTo(sx, sy + r);
      ctx.lineTo(sx - r * 0.24, sy + r * 0.24);
      ctx.lineTo(sx - r, sy);
      ctx.lineTo(sx - r * 0.24, sy - r * 0.24);
      ctx.closePath();
      ctx.fill();
    }
  } else if (skinId === 'fire_sword') {
    const outerGrad = ctx.createLinearGradient(0, 0, 0, 128);
    outerGrad.addColorStop(0.0, 'rgba(140, 12, 0, 0)');
    outerGrad.addColorStop(0.28, 'rgba(245, 36, 6, 0.72)');
    outerGrad.addColorStop(0.72, 'rgba(255, 118, 16, 0.96)');
    outerGrad.addColorStop(1.0, 'rgba(255, 232, 112, 0.98)');
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    for (let x = 0; x <= 512; x += 12) {
      const flameWave = 20 + Math.sin(x * 0.08) * 16 + Math.cos(x * 0.21) * 10;
      ctx.lineTo(x, flameWave);
    }
    ctx.lineTo(512, 128);
    ctx.closePath();
    ctx.fill();

    // Secondary blazing white-gold inner core ribbon
    const coreGrad = ctx.createLinearGradient(0, 62, 0, 128);
    coreGrad.addColorStop(0.0, 'rgba(255, 175, 42, 0)');
    coreGrad.addColorStop(0.65, 'rgba(255, 224, 96, 0.85)');
    coreGrad.addColorStop(1.0, 'rgba(255, 250, 210, 0.98)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    for (let x = 0; x <= 512; x += 16) {
      ctx.lineTo(x, 66 + Math.sin(x * 0.11 + 1.1) * 12);
    }
    ctx.lineTo(512, 128);
    ctx.closePath();
    ctx.fill();

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.11, 'rgba(0,0,0,1)');
    mask.addColorStop(0.89, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);

    // Floating flame embers & bright spark streaks
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 22; i++) {
      const ex = 26 + i * 22;
      const ey = 32 + ((i * 23) % 72);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 245, 175, 0.95)' : 'rgba(255, 126, 26, 0.88)';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 6 + (i % 3) * 3, 2.5 + (i % 2), -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'lightning_dagger') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(18, 125, 255, 0)');
    grad.addColorStop(0.45, 'rgba(42, 198, 255, 0.42)');
    grad.addColorStop(0.86, 'rgba(175, 244, 255, 0.94)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.98)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.1, 'rgba(0,0,0,1)');
    mask.addColorStop(0.9, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);

    // Multi-layered jagged lightning arcs & ionized spark nodes
    ctx.globalCompositeOperation = 'lighter';
    const drawBolt = (yBase: number, color: string, widthPx: number, seed: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = widthPx;
      ctx.beginPath();
      ctx.moveTo(16, yBase);
      for (let x = 30; x <= 496; x += 18) {
        const j = Math.sin(x * 0.19 + seed) * 20 + Math.cos(x * 0.47 + seed) * 11;
        ctx.lineTo(x, Math.max(8, Math.min(120, yBase + j)));
      }
      ctx.stroke();
    };
    drawBolt(72, 'rgba(56, 196, 255, 0.88)', 6, 0.4);
    drawBolt(52, 'rgba(148, 236, 255, 0.92)', 3.2, 1.9);
    drawBolt(84, 'rgba(240, 254, 255, 0.98)', 2.0, 3.4);
    for (let i = 0; i < 10; i++) {
      const nx = 48 + i * 44;
      const ny = 48 + ((i * 31) % 52);
      ctx.fillStyle = 'rgba(225, 252, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'heibai_dual') {
    const band = ctx.createLinearGradient(0, 0, 0, 128);
    band.addColorStop(0.0, 'rgba(0,0,0,0)');
    band.addColorStop(0.24, 'rgba(12, 13, 18, 0.92)');
    band.addColorStop(0.56, 'rgba(92, 98, 114, 0.78)');
    band.addColorStop(0.86, 'rgba(246, 249, 255, 0.96)');
    band.addColorStop(1.0, 'rgba(255, 255, 255, 0.55)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, 512, 128);

    // Calligraphic ink-wash ribbons intertwining black and white currents
    ctx.strokeStyle = 'rgba(12, 14, 20, 0.92)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = 16; x <= 496; x += 12) {
      const y = 52 + Math.sin(x * 0.04) * 20;
      if (x === 16) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 250, 255, 0.94)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 16; x <= 496; x += 12) {
      const y = 78 - Math.sin(x * 0.04) * 20;
      if (x === 16) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.1, 'rgba(0,0,0,1)');
    mask.addColorStop(0.9, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);

    ctx.globalCompositeOperation = 'source-over';
    // 3 Yin-Yang orbs with subtle contrasting outer halos
    for (const cx of [128, 256, 384]) {
      const cy = 66;
      const r = 27;
      ctx.strokeStyle = 'rgba(210, 220, 240, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f5f8ff';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#101218';
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = '#101218';
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.5, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5f8ff';
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.5, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5f8ff';
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.5, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#101218';
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.5, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'dark_moon_greatsword') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(10, 54, 145, 0)');
    grad.addColorStop(0.28, 'rgba(20, 128, 224, 0.48)');
    grad.addColorStop(0.68, 'rgba(64, 212, 255, 0.85)');
    grad.addColorStop(0.92, 'rgba(176, 246, 255, 0.96)');
    grad.addColorStop(1.0, 'rgba(240, 253, 255, 0.98)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Crisp frost-fern moonlight veins running diagonally through the blade arc
    ctx.strokeStyle = 'rgba(182, 246, 255, 0.72)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 16; i++) {
      const bx = 34 + i * 29;
      ctx.beginPath();
      ctx.moveTo(bx, 118);
      ctx.lineTo(bx + 18, 62);
      ctx.lineTo(bx + 6, 36);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.11, 'rgba(0,0,0,1)');
    mask.addColorStop(0.89, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const cx = 32 + i * 26;
      const cy = 42 + ((i * 29) % 68);
      const r = 5.5 + (i % 3) * 3.2;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(195, 248, 255, 0.90)' : 'rgba(92, 220, 255, 0.82)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.42, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.42, cy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (skinId === 'black_steel_greathammer') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(8, 8, 12, 0)');
    grad.addColorStop(0.24, 'rgba(14, 14, 20, 0.94)');
    grad.addColorStop(0.68, 'rgba(26, 22, 16, 0.92)');
    grad.addColorStop(0.88, 'rgba(242, 192, 68, 0.98)');
    grad.addColorStop(1.0, 'rgba(255, 246, 202, 0.98)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Engraved Black Knight golden filigree waves inside pitch-black steel shadow
    ctx.strokeStyle = 'rgba(244, 196, 74, 0.88)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 24; x <= 488; x += 12) {
      const y = 74 + Math.sin(x * 0.055) * 14;
      if (x === 24) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.11, 'rgba(0,0,0,1)');
    mask.addColorStop(0.89, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);

    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 16; i++) {
      const gx = 34 + i * 29;
      const gy = 40 + ((i * 31) % 66);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 244, 186, 0.96)' : 'rgba(18, 18, 24, 0.95)';
      ctx.beginPath();
      ctx.arc(gx, gy, 3 + (i % 3) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'great_stars') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(64, 4, 8, 0)');
    grad.addColorStop(0.26, 'rgba(116, 10, 16, 0.90)');
    grad.addColorStop(0.74, 'rgba(228, 20, 30, 0.96)');
    grad.addColorStop(0.94, 'rgba(255, 62, 62, 0.98)');
    grad.addColorStop(1.0, 'rgba(255, 160, 152, 0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Serrated bloody claw-gashes across the sweep
    ctx.strokeStyle = 'rgba(255, 118, 114, 0.72)';
    ctx.lineWidth = 3.2;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      for (let x = 20; x <= 492; x += 14) {
        const y = 66 + k * 22 + Math.sin(x * 0.08 + k) * 9;
        if (x === 20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.11, 'rgba(0,0,0,1)');
    mask.addColorStop(0.89, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);

    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 22; i++) {
      const bx = 28 + i * 22;
      const by = 32 + ((i * 27) % 76);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 72, 72, 0.96)' : 'rgba(178, 10, 16, 0.95)';
      ctx.beginPath();
      ctx.ellipse(bx, by, 5 + (i % 3) * 2, 2.8 + (i % 2), 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'dancing_blade_of_ranah') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(98, 6, 40, 0)');
    grad.addColorStop(0.24, 'rgba(176, 14, 72, 0.86)');
    grad.addColorStop(0.68, 'rgba(232, 30, 104, 0.96)');
    grad.addColorStop(0.92, 'rgba(255, 114, 168, 0.98)');
    grad.addColorStop(1.0, 'rgba(255, 206, 224, 0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Twin intertwined dancer silk ribbons + rose-gold shimmer thread
    ctx.strokeStyle = 'rgba(255, 164, 204, 0.88)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    for (let x = 20; x <= 492; x += 10) {
      const y = 72 + Math.sin(x * 0.045) * 18;
      if (x === 20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 214, 150, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let x = 20; x <= 492; x += 10) {
      const y = 84 - Math.sin(x * 0.045) * 14;
      if (x === 20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.10, 'rgba(0,0,0,1)');
    mask.addColorStop(0.90, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);

    // Floating rose-crimson petal sparks
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 16; i++) {
      const px = 34 + i * 29;
      const py = 36 + ((i * 25) % 68);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 178, 210, 0.92)' : 'rgba(255, 62, 128, 0.92)';
      ctx.beginPath();
      ctx.ellipse(px, py, 5, 2.4, (i * 0.6) % Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'nature_bow') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(28, 120, 38, 0)');
    grad.addColorStop(0.35, 'rgba(66, 198, 72, 0.56)');
    grad.addColorStop(0.80, 'rgba(138, 246, 108, 0.94)');
    grad.addColorStop(1.0, 'rgba(226, 255, 192, 0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.12, 'rgba(0,0,0,1)');
    mask.addColorStop(0.88, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);

    // Drifting forest leaf silhouettes & sunlit pollen
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const lx = 36 + i * 33;
      const ly = 42 + ((i * 29) % 64);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(240, 224, 96, 0.9)' : 'rgba(156, 255, 130, 0.92)';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 7, 3.2, (i * 0.5) % Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'lion_greatbow') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(12, 11, 16, 0)');
    grad.addColorStop(0.32, 'rgba(16, 15, 20, 0.92)');
    grad.addColorStop(0.76, 'rgba(232, 174, 34, 0.96)');
    grad.addColorStop(0.94, 'rgba(255, 228, 108, 0.98)');
    grad.addColorStop(1.0, 'rgba(255, 248, 204, 0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    ctx.strokeStyle = 'rgba(255, 214, 86, 0.88)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 24; x <= 488; x += 14) {
      const y = 78 + Math.sin(x * 0.05) * 12;
      if (x === 24) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 512, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.12, 'rgba(0,0,0,1)');
    mask.addColorStop(0.88, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 512, 128);
  } else {
    return null;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  SLASH_SKIN_TEX_CACHE.set(skinId, tex);
  return tex;
}

function createSlashTrail(
  chestPivot: THREE.Group,
  innerR: number,
  outerR: number,
  colorHex: number,
  weaponSkinId: WeaponSkinId | null = null,
): { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial } {
  const thetaStart = Math.PI * 0.08;
  const thetaLen = Math.PI * 0.84;
  // Centered around +Y so rotX = +PI/2 places the crescent center straight ahead (+Z)
  const geo = new THREE.RingGeometry(
    innerR,
    outerR,
    28,
    2,
    thetaStart,
    thetaLen,
  );

  const skinTex = weaponSkinId ? getWeaponSkinSlashTexture(weaponSkinId) : null;
  if (skinTex) {
    // Remap RingGeometry planar UVs to polar arc UVs (u along swing arc, v radial)
    const posAttr = geo.attributes.position;
    const uvAttr = geo.attributes.uv;
    const spanR = Math.max(0.001, outerR - innerR);
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const r = Math.hypot(vx, vy);
      const theta = Math.atan2(vy, vx);
      const u = Math.max(0, Math.min(1, (theta - thetaStart) / thetaLen));
      const v = Math.max(0, Math.min(1, (r - innerR) / spanR));
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;
  }

  const useNormalBlend =
    weaponSkinId === 'heibai_dual' ||
    weaponSkinId === 'black_steel_greathammer' ||
    weaponSkinId === 'great_stars' ||
    weaponSkinId === 'dancing_blade_of_ranah' ||
    weaponSkinId === 'lion_greatbow';

  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    map: skinTex ?? null,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: useNormalBlend ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.order = 'ZYX';
  mesh.visible = false;
  mesh.position.set(0, 0.28, 0.12);
  chestPivot.add(mesh);
  return { mesh, mat };
}

export function disposeObjectResources(
  root: THREE.Object3D,
  sharedTextures?: Set<THREE.Texture>,
): void {
  const cachedTex = new Set<THREE.Texture>(SLASH_SKIN_TEX_CACHE.values());
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map && !cachedTex.has(std.map) && !sharedTextures?.has(std.map)) {
        std.map.dispose();
      }
      mat.dispose();
    }
  });
}

interface JointedBodySpec {
  scale: number;
  limbThickness: number;
  torsoMat: THREE.MeshStandardMaterial;
  fleshMat: THREE.MeshStandardMaterial;
  jointMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  slashColor: number;
  slashRadius: number;
  weaponSkinId?: WeaponSkinId | null;
}

/**
 * Builds the shared "fleshed-out stickman" jointed skeleton hierarchy:
 * root -> pelvisPivot -> [chestPivot -> headGroup, L/R shoulders -> elbows -> hands, L/R hips -> knees -> ankles -> feet]
 * In +Z-forward local space: Left = +X, Right = -X.
 */
function buildJointedSkeleton(spec: JointedBodySpec): {
  root: THREE.Group;
  pelvisPivot: THREE.Group;
  chestPivot: THREE.Group;
  headGroup: THREE.Group;
  leftShoulderPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  leftWristPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  weaponPivot: THREE.Group;
  leftHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  leftAnklePivot: THREE.Group;
  rightHipPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  rightAnklePivot: THREE.Group;
  slashTrailMesh: THREE.Mesh;
  slashTrailMat: THREE.MeshBasicMaterial;
  secondarySlashTrailMesh: THREE.Mesh;
  secondarySlashTrailMat: THREE.MeshBasicMaterial;
} {
  const s = spec.scale;
  const w = spec.limbThickness;
  const root = new THREE.Group();

  // Pelvis pivot sits at leg-length height above floor (0.90 * s)
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.y = 0.90 * s;
  root.add(pelvisPivot);

  // Pelvis / Hip block + belt
  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145 * s * w, 0.115 * s * w, 0.14 * s, 10),
    spec.armorMat,
  );
  pelvisMesh.scale.set(1.22, 1, 0.84);
  pelvisMesh.position.y = 0.03 * s;
  pelvisMesh.castShadow = true;
  pelvisPivot.add(pelvisMesh);

  // Abdomen / Spine Ball Joint connecting pelvis to ribcage
  const waistJoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.095 * s * w, 10, 8),
    spec.jointMat,
  );
  waistJoint.position.y = 0.12 * s;
  pelvisPivot.add(waistJoint);

  // Chest / Upper Spine Pivot
  const chestPivot = new THREE.Group();
  chestPivot.position.y = 0.14 * s;
  pelvisPivot.add(chestPivot);

  // Sculpted V-Taper Chest + Pectoral Plate
  const torsoMesh = new THREE.Mesh(
    createTorsoGeometry(0.115 * s * w, 0.215 * s * w, 0.44 * s),
    spec.torsoMat,
  );
  torsoMesh.castShadow = true;
  chestPivot.add(torsoMesh);

  const pectoralPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.32 * s * w, 0.18 * s, 0.19 * s * w),
    spec.armorMat,
  );
  pectoralPlate.position.set(0, 0.30 * s, 0.045 * s);
  pectoralPlate.castShadow = true;
  chestPivot.add(pectoralPlate);

  // Neck Joint + Column
  const neckJoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.068 * s * w, 10, 8),
    spec.jointMat,
  );
  neckJoint.position.y = 0.45 * s;
  chestPivot.add(neckJoint);

  const neckCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052 * s * w, 0.064 * s * w, 0.10 * s, 8),
    spec.fleshMat,
  );
  neckCol.position.y = 0.49 * s;
  chestPivot.add(neckCol);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.52 * s, 0);
  chestPivot.add(headGroup);

  // Arm helper (Left = +X, Right = -X)
  const buildArm = (sideSign: 1 | -1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * 0.28 * s * w, 0.39 * s, 0);
    chestPivot.add(shoulderPivot);

    // Shoulder Ball Joint + Deltoid Cap
    const shoulderBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.072 * s * w, 10, 8),
      spec.jointMat,
    );
    shoulderPivot.add(shoulderBall);

    const upperArm = new THREE.Mesh(
      createMuscledLimbGeometry(0.066 * s * w, 0.072 * s * w, 0.048 * s * w, 0.30 * s),
      spec.fleshMat,
    );
    upperArm.castShadow = true;
    shoulderPivot.add(upperArm);

    // Elbow Pivot + Ball Joint
    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.30 * s, 0);
    shoulderPivot.add(elbowPivot);

    const elbowBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.052 * s * w, 10, 8),
      spec.jointMat,
    );
    elbowPivot.add(elbowBall);

    const forearm = new THREE.Mesh(
      createMuscledLimbGeometry(0.056 * s * w, 0.060 * s * w, 0.040 * s * w, 0.28 * s),
      spec.armorMat,
    );
    forearm.castShadow = true;
    elbowPivot.add(forearm);

    // Wrist Pivot + Ball Joint + Sculpted Fist (15th articulated joint on left arm; right wrist uses weaponPivot)
    const wristPivot = new THREE.Group();
    wristPivot.position.set(0, -0.28 * s, 0);
    elbowPivot.add(wristPivot);

    const wristBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.040 * s * w, 8, 6),
      spec.jointMat,
    );
    wristPivot.add(wristBall);

    const fist = new THREE.Mesh(
      new THREE.BoxGeometry(0.068 * s * w, 0.082 * s, 0.075 * s * w),
      spec.armorMat,
    );
    fist.position.set(0, -0.04 * s, 0.015 * s);
    wristPivot.add(fist);

    return { shoulderPivot, elbowPivot, wristPivot };
  };

  const leftArm = buildArm(1);
  leftArm.elbowPivot.rotation.order = 'ZYX';
  const rightArm = buildArm(-1);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.32 * s, 0.045 * s);
  weaponPivot.rotation.x = Math.PI * 0.45;
  rightArm.elbowPivot.add(weaponPivot);

  // Leg helper (Left = +X, Right = -X)
  const buildLeg = (sideSign: 1 | -1) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideSign * 0.13 * s * w, -0.02 * s, 0);
    pelvisPivot.add(hipPivot);

    const hipBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.074 * s * w, 10, 8),
      spec.jointMat,
    );
    hipPivot.add(hipBall);

    const thigh = new THREE.Mesh(
      createMuscledLimbGeometry(0.084 * s * w, 0.092 * s * w, 0.060 * s * w, 0.42 * s),
      spec.fleshMat,
    );
    thigh.castShadow = true;
    hipPivot.add(thigh);

    // Knee Pivot + Poleyns/Joint Ball
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.42 * s, 0);
    hipPivot.add(kneePivot);

    const kneeBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.058 * s * w, 10, 8),
      spec.jointMat,
    );
    kneePivot.add(kneeBall);

    const kneeCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.08 * s * w, 0.08 * s, 0.065 * s * w),
      spec.accentMat,
    );
    kneeCap.position.set(0, 0, 0.042 * s * w);
    kneePivot.add(kneeCap);

    const shin = new THREE.Mesh(
      createMuscledLimbGeometry(0.060 * s * w, 0.070 * s * w, 0.046 * s * w, 0.41 * s),
      spec.armorMat,
    );
    shin.castShadow = true;
    kneePivot.add(shin);

    // Ankle Pivot + Boot/Sabaton pointing +Z
    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.41 * s, 0);
    kneePivot.add(anklePivot);

    const ankleBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.044 * s * w, 8, 6),
      spec.jointMat,
    );
    anklePivot.add(ankleBall);

    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(0.086 * s * w, 0.07 * s, 0.21 * s),
      spec.armorMat,
    );
    foot.position.set(0, -0.035 * s, 0.065 * s);
    foot.castShadow = true;
    anklePivot.add(foot);

    return { hipPivot, kneePivot, anklePivot };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  const slash = createSlashTrail(
    chestPivot,
    spec.slashRadius * 0.55,
    spec.slashRadius,
    spec.slashColor,
    spec.weaponSkinId ?? null,
  );
  const secondarySlash = createSlashTrail(
    chestPivot,
    spec.slashRadius * 0.55,
    spec.slashRadius,
    spec.slashColor,
    spec.weaponSkinId ?? null,
  );

  return {
    root,
    pelvisPivot,
    chestPivot,
    headGroup,
    leftShoulderPivot: leftArm.shoulderPivot,
    leftElbowPivot: leftArm.elbowPivot,
    leftWristPivot: leftArm.wristPivot,
    rightShoulderPivot: rightArm.shoulderPivot,
    rightElbowPivot: rightArm.elbowPivot,
    weaponPivot,
    leftHipPivot: leftLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    leftAnklePivot: leftLeg.anklePivot,
    rightHipPivot: rightLeg.hipPivot,
    rightKneePivot: rightLeg.kneePivot,
    rightAnklePivot: rightLeg.anklePivot,
    slashTrailMesh: slash.mesh,
    slashTrailMat: slash.mat,
    secondarySlashTrailMesh: secondarySlash.mesh,
    secondarySlashTrailMat: secondarySlash.mat,
  };
}

export function createPlayerKnightRig(
  metalBump: THREE.CanvasTexture,
  contactShadowTex: THREE.CanvasTexture,
  weaponId: PlayerWeaponId = 'sword',
  weaponSkinId: WeaponSkinId | null = null,
): ArticulatedActorRig {
  const effectiveSkin: WeaponSkinId | null =
    weaponId === 'sword' &&
    (weaponSkinId === 'gold_sword' ||
      weaponSkinId === 'fire_sword' ||
      weaponSkinId === 'dark_moon_greatsword')
      ? weaponSkinId
      : weaponId === 'bow' &&
          (weaponSkinId === 'nature_bow' || weaponSkinId === 'lion_greatbow')
        ? weaponSkinId
        : weaponId === 'dagger' && weaponSkinId === 'lightning_dagger'
          ? weaponSkinId
          : weaponId === 'dual_blades' &&
              (weaponSkinId === 'heibai_dual' ||
                weaponSkinId === 'dancing_blade_of_ranah')
            ? weaponSkinId
            : weaponId === 'greathammer' &&
                (weaponSkinId === 'black_steel_greathammer' ||
                  weaponSkinId === 'great_stars')
              ? weaponSkinId
              : null;

  const armorSteel = new THREE.MeshStandardMaterial({
    color: 0x626975,
    metalness: 0.85,
    roughness: 0.26,
    bumpMap: metalBump,
    bumpScale: 0.015,
  });
  const fleshUnderArmor = new THREE.MeshStandardMaterial({
    color: 0x332b2c,
    metalness: 0.22,
    roughness: 0.72,
  });
  const jointMetal = new THREE.MeshStandardMaterial({
    color: 0x1b1d22,
    metalness: 0.78,
    roughness: 0.42,
  });
  const clothCrimson = new THREE.MeshStandardMaterial({
    color: 0x6b1d24,
    metalness: 0.05,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const bronzeTrim = new THREE.MeshStandardMaterial({
    color:
      effectiveSkin === 'gold_sword'
        ? 0xffdf66
        : effectiveSkin === 'dark_moon_greatsword'
          ? 0xbadff5
          : effectiveSkin === 'black_steel_greathammer' ||
              effectiveSkin === 'lion_greatbow' ||
              effectiveSkin === 'dancing_blade_of_ranah'
            ? 0xdfb24c
            : effectiveSkin === 'great_stars'
              ? 0x5c2c28
              : 0xb68d4c,
    metalness: 0.88,
    roughness:
      effectiveSkin === 'gold_sword' || effectiveSkin === 'dark_moon_greatsword'
        ? 0.14
        : 0.22,
  });

  const bladeMat = new THREE.MeshStandardMaterial({
    color:
      effectiveSkin === 'gold_sword'
        ? 0xffe468
        : effectiveSkin === 'fire_sword'
          ? 0xff5a22
          : effectiveSkin === 'dark_moon_greatsword'
            ? 0x169ee8
            : effectiveSkin === 'black_steel_greathammer'
              ? 0x1a1c24
              : effectiveSkin === 'great_stars'
                ? 0x4d3430
                : effectiveSkin === 'nature_bow'
                  ? 0x8ff578
                  : effectiveSkin === 'lion_greatbow'
                    ? 0xf5be3b
                    : effectiveSkin === 'lightning_dagger'
                      ? 0xb8f5ff
                      : effectiveSkin === 'heibai_dual'
                        ? 0x111319
                        : effectiveSkin === 'dancing_blade_of_ranah'
                          ? 0xa1866e
                          : weaponId === 'dual_blades'
                            ? 0xdce4ee
                            : weaponId === 'dagger'
                              ? 0xcbd6eb
                              : weaponId === 'greathammer'
                                ? 0x7b838e
                                : weaponId === 'spear'
                                  ? 0xd9e8ff
                                  : weaponId === 'bow'
                                    ? 0x8ad96b
                                    : 0xcdd5de,
    metalness:
      effectiveSkin === 'gold_sword'
        ? 0.96
        : effectiveSkin === 'fire_sword'
          ? 0.45
          : effectiveSkin === 'dark_moon_greatsword'
            ? 0.56
            : effectiveSkin === 'black_steel_greathammer'
              ? 0.90
              : effectiveSkin === 'great_stars'
                ? 0.72
                : effectiveSkin === 'dancing_blade_of_ranah'
                  ? 0.88
                  : weaponId === 'bow'
                    ? 0.45
                    : 0.92,
    roughness:
      effectiveSkin === 'gold_sword'
        ? 0.08
        : effectiveSkin === 'dark_moon_greatsword'
          ? 0.11
          : effectiveSkin === 'fire_sword'
            ? 0.28
            : effectiveSkin === 'great_stars'
              ? 0.54
              : weaponId === 'bow'
                ? 0.36
                : 0.16,
    emissive:
      effectiveSkin === 'gold_sword'
        ? 0x8a6400
        : effectiveSkin === 'fire_sword'
          ? 0xff2c00
          : effectiveSkin === 'dark_moon_greatsword'
            ? 0x0b73c9
            : effectiveSkin === 'black_steel_greathammer'
              ? 0x1a1306
              : effectiveSkin === 'great_stars'
                ? 0x3b0608
                : effectiveSkin === 'nature_bow'
                  ? 0x2a7a1c
                  : effectiveSkin === 'lion_greatbow'
                    ? 0x8a5c08
                    : effectiveSkin === 'lightning_dagger'
                      ? 0x2ac5ff
                      : effectiveSkin === 'heibai_dual'
                        ? 0x161424
                        : effectiveSkin === 'dancing_blade_of_ranah'
                          ? 0x4c091e
                          : weaponId === 'dual_blades'
                            ? 0x3a0e0c
                            : weaponId === 'dagger'
                              ? 0x261242
                              : weaponId === 'spear'
                                ? 0x163856
                                : weaponId === 'bow'
                                  ? 0x183d10
                                  : 0x000000,
    emissiveIntensity:
      effectiveSkin === 'gold_sword'
        ? 0.55
        : effectiveSkin === 'fire_sword'
          ? 1.95
          : effectiveSkin === 'dark_moon_greatsword'
            ? 0.72
            : effectiveSkin === 'black_steel_greathammer'
              ? 0.32
              : effectiveSkin === 'great_stars'
                ? 0.38
                : effectiveSkin === 'nature_bow'
                  ? 0.72
                  : effectiveSkin === 'lion_greatbow'
                    ? 0.65
                    : effectiveSkin === 'lightning_dagger'
                      ? 1.85
                      : effectiveSkin === 'heibai_dual' ||
                          effectiveSkin === 'dancing_blade_of_ranah'
                        ? 0.42
                        : weaponId === 'dual_blades'
                          ? 0.35
                          : weaponId === 'dagger'
                            ? 0.38
                            : weaponId === 'spear'
                              ? 0.40
                              : weaponId === 'bow'
                                ? 0.4
                                : 0,
  });

  const slashColor =
    effectiveSkin && getWeaponSkinSlashTexture(effectiveSkin)
      ? 0xffffff
      : weaponId === 'dual_blades'
        ? 0xff7050
        : weaponId === 'dagger'
          ? 0xb57aff
          : weaponId === 'greathammer'
            ? 0xffaa38
            : weaponId === 'spear'
              ? 0x6cd8ff
              : weaponId === 'bow'
                ? 0x9aff68
                : 0xffd280;
  const slashRadius =
    weaponId === 'dual_blades'
      ? 1.28
      : weaponId === 'dagger'
        ? 0.98
        : weaponId === 'greathammer'
          ? 1.92
          : weaponId === 'spear'
            ? 1.82
            : effectiveSkin === 'dark_moon_greatsword'
              ? 1.82
              : 1.65;

  const skel = buildJointedSkeleton({
    scale: 1,
    limbThickness: 1.0,
    torsoMat: armorSteel,
    fleshMat: fleshUnderArmor,
    jointMat: jointMetal,
    armorMat: armorSteel,
    accentMat: bronzeTrim,
    slashColor,
    slashRadius,
    weaponSkinId: effectiveSkin,
  });

  const contactShadowMesh = addContactShadow(skel.root, contactShadowTex, 0.95);
  const weaponVfxAnchors: THREE.Object3D[] = [];
  const weaponFlameMeshes: THREE.Mesh[] = [];
  const weaponMoonAuraMeshes: THREE.Mesh[] = [];
  const weaponAuraMeshes: THREE.Mesh[] = [];
  const weaponLightningArcs: THREE.Mesh[] = [];

  // Bronze Gorget & Belt Accent
  const gorget = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 8, 16), bronzeTrim);
  gorget.rotation.x = Math.PI / 2;
  gorget.position.y = 0.44;
  skel.chestPivot.add(gorget);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.06, 10), bronzeTrim);
  belt.scale.set(1.22, 1, 0.86);
  belt.position.y = 0.08;
  skel.pelvisPivot.add(belt);

  // Shoulder Pauldrons
  const lPauldron = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), armorSteel);
  lPauldron.scale.set(1.15, 0.8, 1.1);
  lPauldron.position.set(0.03, 0.02, 0);
  skel.leftShoulderPivot.add(lPauldron);

  const rPauldron = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), armorSteel);
  rPauldron.scale.set(1.15, 0.8, 1.1);
  rPauldron.position.set(-0.03, 0.02, 0);
  skel.rightShoulderPivot.add(rPauldron);

  // Tattered Crimson Cloak on chestPivot
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.42, -0.17);
  const capeGeo = new THREE.PlaneGeometry(0.52, 0.98, 4, 6);
  const capePos = capeGeo.attributes.position;
  for (let i = 0; i < capePos.count; i++) {
    const y = capePos.getY(i);
    const t = 0.5 - y / 0.98;
    capePos.setX(i, capePos.getX(i) * (0.82 + t * 0.42));
    capePos.setZ(i, -Math.sin(t * Math.PI * 0.5) * 0.13);
  }
  capeGeo.computeVertexNormals();
  const capeMesh = new THREE.Mesh(capeGeo, clothCrimson);
  capeMesh.position.y = -0.47;
  capeMesh.rotation.x = 0.12;
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);
  skel.chestPivot.add(capePivot);

  // Visored Knight Helm
  const helmDome = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), armorSteel);
  helmDome.position.y = 0.14;
  helmDome.castShadow = true;
  skel.headGroup.add(helmDome);

  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.115, 0.15, 6), jointMetal);
  visor.position.set(0, 0.09, 0.04);
  visor.rotation.y = Math.PI / 6;
  skel.headGroup.add(visor);

  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.10, 0.22), bronzeTrim);
  crest.position.set(0, 0.25, -0.02);
  skel.headGroup.add(crest);

  if (weaponId === 'sword') {
    // Kite Shield mounted to Left Forearm (leftElbowPivot) so shield tilts naturally with arm!
    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(0, -0.42);
    shieldShape.lineTo(0.22, -0.05);
    shieldShape.lineTo(0.20, 0.32);
    shieldShape.lineTo(-0.20, 0.32);
    shieldShape.lineTo(-0.22, -0.05);
    shieldShape.closePath();
    const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    const shieldMesh = new THREE.Mesh(shieldGeo, jointMetal);
    shieldMesh.position.set(0.08, -0.18, 0.05);
    shieldMesh.rotation.y = Math.PI / 2;
    shieldMesh.castShadow = true;
    skel.leftElbowPivot.add(shieldMesh);

    const shieldBoss = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.055, 12), bronzeTrim);
    shieldBoss.rotation.z = -Math.PI / 2;
    shieldBoss.position.set(0.13, -0.15, 0.05);
    skel.leftElbowPivot.add(shieldBoss);

    // Longsword on Right Wrist (weaponPivot)
    if (effectiveSkin === 'dark_moon_greatsword') {
      const iceSilverMat = new THREE.MeshStandardMaterial({
        color: 0xcbe8f8,
        metalness: 0.78,
        roughness: 0.24,
        emissive: 0x164a78,
        emissiveIntensity: 0.35,
      });
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.027, 0.24, 8),
        iceSilverMat,
      );
      skel.weaponPivot.add(grip);

      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), bladeMat);
      pommel.position.y = -0.13;
      skel.weaponPivot.add(pommel);

      // Swept crescent silver-ice crossguard
      const guardCenter = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.055, 0.06),
        iceSilverMat,
      );
      guardCenter.position.y = 0.12;
      skel.weaponPivot.add(guardCenter);
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(
          new THREE.ConeGeometry(0.036, 0.18, 6),
          iceSilverMat,
        );
        wing.position.set(side * 0.12, 0.145, 0);
        wing.rotation.z = side * -1.15;
        skel.weaponPivot.add(wing);
      }

      // Broad crystalline Dark Moon blade + central frost vein ridge + facets
      const blade = new THREE.Mesh(createSwordGeometry(1.26, 0.128), bladeMat);
      blade.position.y = 0.13;
      blade.castShadow = true;
      skel.weaponPivot.add(blade);

      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 1.02, 0.056),
        iceSilverMat,
      );
      ridge.position.y = 0.68;
      skel.weaponPivot.add(ridge);

      for (let i = 0; i < 4; i++) {
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), bladeMat);
        crystal.scale.set(0.95, 1.85, 0.55);
        crystal.position.set(0, 0.36 + i * 0.22, 0);
        crystal.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.35;
        skel.weaponPivot.add(crystal);
      }

      // Translucent frosty moonlight blade aura shell + crossguard frost halo
      const moonAuraMat = new THREE.MeshBasicMaterial({
        color: 0x36ccff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const auraBlade = new THREE.Mesh(
        createSwordGeometry(1.34, 0.168),
        moonAuraMat,
      );
      auraBlade.position.y = 0.11;
      skel.weaponPivot.add(auraBlade);
      weaponMoonAuraMeshes.push(auraBlade);

      const moonHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.014, 6, 18),
        moonAuraMat.clone(),
      );
      moonHalo.position.y = 0.14;
      skel.weaponPivot.add(moonHalo);
      weaponAuraMeshes.push(moonHalo);

      for (const yOff of [0.28, 0.58, 0.90, 1.20]) {
        const anchor = new THREE.Object3D();
        anchor.position.set(0, yOff, 0);
        skel.weaponPivot.add(anchor);
        weaponVfxAnchors.push(anchor);
      }
    } else {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 8), clothCrimson);
      skel.weaponPivot.add(grip);
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), bronzeTrim);
      pommel.position.y = -0.12;
      skel.weaponPivot.add(pommel);
      const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.036, 0.045), bronzeTrim);
      crossguard.position.y = 0.11;
      skel.weaponPivot.add(crossguard);
      const blade = new THREE.Mesh(createSwordGeometry(1.18, 0.085), bladeMat);
      blade.position.y = 0.12;
      blade.castShadow = true;
      skel.weaponPivot.add(blade);

      if (effectiveSkin === 'gold_sword' || effectiveSkin === 'fire_sword') {
        for (const yOff of [0.26, 0.54, 0.84, 1.14]) {
          const anchor = new THREE.Object3D();
          anchor.position.set(0, yOff, 0);
          skel.weaponPivot.add(anchor);
          weaponVfxAnchors.push(anchor);
        }
      }

      if (effectiveSkin === 'gold_sword') {
        const goldAuraMat = new THREE.MeshBasicMaterial({
          color: 0xffd84d,
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const goldAuraBlade = new THREE.Mesh(
          createSwordGeometry(1.25, 0.122),
          goldAuraMat,
        );
        goldAuraBlade.position.y = 0.10;
        skel.weaponPivot.add(goldAuraBlade);
        weaponAuraMeshes.push(goldAuraBlade);
      }

      if (effectiveSkin === 'fire_sword') {
        const flameMat = new THREE.MeshBasicMaterial({
          color: 0xff5a14,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const coreFlameMat = new THREE.MeshBasicMaterial({
          color: 0xffd046,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        for (let f = 0; f < 5; f++) {
          const flameGeo = new THREE.ConeGeometry(0.060 - f * 0.006, 0.36, 5);
          const flameMesh = new THREE.Mesh(flameGeo, f % 2 === 0 ? flameMat : coreFlameMat);
          flameMesh.position.set(
            (f % 2 === 0 ? 1 : -1) * 0.026,
            0.28 + f * 0.21,
            0,
          );
          flameMesh.rotation.z = (f % 2 === 0 ? -1 : 1) * 0.18;
          skel.weaponPivot.add(flameMesh);
          weaponFlameMeshes.push(flameMesh);
        }
      }
    }
  } else if (weaponId === 'dual_blades') {
    if (effectiveSkin === 'heibai_dual') {
      // Hắc Bạch Vô Thường: Right = Hắc Kiếm (đen), Left = Bạch Kiếm Khuyết (trắng khuyết)
      const rightHolder = new THREE.Group();
      const rGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.19, 8), jointMetal);
      const rGuard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.04), armorSteel);
      rGuard.position.y = 0.095;
      const blackBlade = new THREE.Mesh(createSwordGeometry(0.86, 0.075), bladeMat);
      blackBlade.position.y = 0.105;
      blackBlade.castShadow = true;
      rightHolder.add(rGrip, rGuard, blackBlade);
      const blackAura = new THREE.Mesh(
        createSwordGeometry(0.92, 0.105),
        new THREE.MeshBasicMaterial({
          color: 0x10121a,
          transparent: true,
          opacity: 0.36,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      blackAura.position.y = 0.095;
      rightHolder.add(blackAura);
      weaponAuraMeshes.push(blackAura);
      for (const yOff of [0.35, 0.78]) {
        const a = new THREE.Object3D();
        a.position.set(0, yOff, 0);
        rightHolder.add(a);
        weaponVfxAnchors.push(a);
      }
      skel.weaponPivot.add(rightHolder);

      const whiteBladeMat = new THREE.MeshStandardMaterial({
        color: 0xf4f8ff,
        metalness: 0.58,
        roughness: 0.18,
        emissive: 0xcfe2ff,
        emissiveIntensity: 0.55,
      });
      const leftHolder = new THREE.Group();
      leftHolder.position.set(0, -0.05, 0.045);
      leftHolder.rotation.x = Math.PI * 0.45;
      const lGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.19, 8), whiteBladeMat);
      const lGuard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.04), jointMetal);
      lGuard.position.y = 0.095;
      const whiteNotchedBlade = new THREE.Mesh(
        createNotchedCrescentBladeGeometry(0.86, 0.088),
        whiteBladeMat,
      );
      whiteNotchedBlade.position.y = 0.105;
      whiteNotchedBlade.castShadow = true;
      leftHolder.add(lGrip, lGuard, whiteNotchedBlade);
      const whiteAura = new THREE.Mesh(
        createNotchedCrescentBladeGeometry(0.92, 0.118),
        new THREE.MeshBasicMaterial({
          color: 0xeaf4ff,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      whiteAura.position.y = 0.095;
      leftHolder.add(whiteAura);
      weaponAuraMeshes.push(whiteAura);
      for (const yOff of [0.35, 0.78]) {
        const a = new THREE.Object3D();
        a.position.set(0, yOff, 0);
        leftHolder.add(a);
        weaponVfxAnchors.push(a);
      }
      skel.leftWristPivot.add(leftHolder);
    } else if (effectiveSkin === 'dancing_blade_of_ranah') {
      const ranahRibbonMat = new THREE.MeshStandardMaterial({
        color: 0x991028,
        metalness: 0.08,
        roughness: 0.84,
        emissive: 0x3b0412,
        emissiveIntensity: 0.35,
      });
      const ranahAuraMat = new THREE.MeshBasicMaterial({
        color: 0xf0246b,
        transparent: true,
        opacity: 0.24,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const buildRanahBlade = (parent: THREE.Group, isLeft: boolean) => {
        const holder = new THREE.Group();
        if (isLeft) {
          holder.position.set(0, -0.05, 0.045);
          holder.rotation.x = Math.PI * 0.45;
        }
        const grip = new THREE.Mesh(
          new THREE.CylinderGeometry(0.021, 0.025, 0.22, 8),
          ranahRibbonMat,
        );
        const pommelHook = new THREE.Mesh(
          new THREE.TorusGeometry(0.032, 0.011, 6, 12, Math.PI * 1.4),
          bronzeTrim,
        );
        pommelHook.position.set(-0.02, -0.12, 0);
        pommelHook.rotation.z = 0.8;
        const charmBell = new THREE.Mesh(
          new THREE.SphereGeometry(0.018, 6, 6),
          bronzeTrim,
        );
        charmBell.position.set(-0.05, -0.135, 0);

        const guard = new THREE.Mesh(
          new THREE.BoxGeometry(0.23, 0.032, 0.042),
          bronzeTrim,
        );
        guard.position.y = 0.10;
        const ricassoRibbon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.034, 0.028, 0.16, 8),
          ranahRibbonMat,
        );
        ricassoRibbon.position.set(0.015, 0.175, 0);

        const scimitar = new THREE.Mesh(
          createRanahScimitarGeometry(0.92, 0.072),
          bladeMat,
        );
        scimitar.position.y = 0.11;
        scimitar.castShadow = true;
        const scimitarAura = new THREE.Mesh(
          createRanahScimitarGeometry(0.96, 0.105),
          ranahAuraMat.clone(),
        );
        scimitarAura.position.y = 0.10;
        weaponAuraMeshes.push(scimitarAura);
        holder.add(grip, pommelHook, charmBell, guard, ricassoRibbon, scimitar, scimitarAura);

        for (const [ax, ay] of [
          [0.06, 0.48],
          [0.14, 0.90],
        ]) {
          const anchor = new THREE.Object3D();
          anchor.position.set(ax, ay, 0);
          holder.add(anchor);
          weaponVfxAnchors.push(anchor);
        }
        parent.add(holder);
      };
      buildRanahBlade(skel.weaponPivot, false);
      buildRanahBlade(skel.leftWristPivot, true);
    } else {
      // Song Đao mặc định
      const buildDaggerBlade = (parent: THREE.Group, isLeft: boolean) => {
        const holder = new THREE.Group();
        if (isLeft) {
          holder.position.set(0, -0.05, 0.045);
          holder.rotation.x = Math.PI * 0.45;
        }
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.19, 8), clothCrimson);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.04), bronzeTrim);
        guard.position.y = 0.095;
        const blade = new THREE.Mesh(createSwordGeometry(0.86, 0.075), bladeMat);
        blade.position.y = 0.105;
        blade.castShadow = true;
        holder.add(grip, guard, blade);
        parent.add(holder);
      };
      buildDaggerBlade(skel.weaponPivot, false);
      buildDaggerBlade(skel.leftWristPivot, true);
    }
  } else if (weaponId === 'dagger') {
    // Dao Găm Thích Khách: Compact razor-sharp single assassin dagger on Right hand (no shield)
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.020, 0.16, 8), jointMetal);
    skel.weaponPivot.add(grip);

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), bronzeTrim);
    pommel.position.y = -0.095;
    skel.weaponPivot.add(pommel);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.034), bronzeTrim);
    guard.position.y = 0.08;
    skel.weaponPivot.add(guard);

    const bladeGeo =
      effectiveSkin === 'lightning_dagger'
        ? createLightningDaggerGeometry(0.68, 0.095)
        : createSwordGeometry(0.62, 0.068);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.y = 0.09;
    blade.castShadow = true;
    skel.weaponPivot.add(blade);

    if (effectiveSkin === 'lightning_dagger') {
      const arcMat = new THREE.MeshBasicMaterial({
        color: 0x9cf4ff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let i = 0; i < 3; i++) {
        const arcGeo = createLightningDaggerGeometry(0.58, 0.044);
        const arcMesh = new THREE.Mesh(arcGeo, arcMat);
        arcMesh.position.set((i - 1) * 0.028, 0.13, 0.024 * (i % 2 === 0 ? 1 : -1));
        arcMesh.rotation.y = (i - 1) * 0.45;
        arcMesh.visible = false;
        skel.weaponPivot.add(arcMesh);
        weaponLightningArcs.push(arcMesh);
      }
      const daggerAura = new THREE.Mesh(
        createLightningDaggerGeometry(0.72, 0.125),
        new THREE.MeshBasicMaterial({
          color: 0x4ad4ff,
          transparent: true,
          opacity: 0.20,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      daggerAura.position.y = 0.08;
      skel.weaponPivot.add(daggerAura);
      weaponAuraMeshes.push(daggerAura);
      for (const yOff of [0.22, 0.44, 0.66]) {
        const anchor = new THREE.Object3D();
        anchor.position.set(0, yOff, 0);
        skel.weaponPivot.add(anchor);
        weaponVfxAnchors.push(anchor);
      }
    }
  } else if (weaponId === 'greathammer') {
    if (effectiveSkin === 'black_steel_greathammer') {
      // Black Steel Greathammer: Blackened steel head inlaid with ornate Black Knight gold trim
      const blackSteelMat = new THREE.MeshStandardMaterial({
        color: 0x161820,
        metalness: 0.90,
        roughness: 0.24,
        bumpMap: metalBump,
        bumpScale: 0.014,
      });
      const haft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.034, 1.50, 8),
        blackSteelMat,
      );
      haft.position.y = 0.56;
      haft.castShadow = true;
      skel.weaponPivot.add(haft);

      const pommel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.038, 0.10, 8),
        bronzeTrim,
      );
      pommel.position.y = -0.19;
      skel.weaponPivot.add(pommel);

      for (const cy of [0.88, 0.96]) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.048, 0.012, 6, 12),
          bronzeTrim,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = cy;
        skel.weaponPivot.add(ring);
      }

      // Massive stepped blackened-steel head + golden filigree inlays
      const coreBlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.34, 0.54),
        blackSteelMat,
      );
      coreBlock.position.y = 1.24;
      coreBlock.castShadow = true;
      skel.weaponPivot.add(coreBlock);

      const wingBlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.24, 0.66),
        blackSteelMat,
      );
      wingBlock.position.y = 1.24;
      wingBlock.castShadow = true;
      skel.weaponPivot.add(wingBlock);

      // Ornate Black Knight gold trim frames wrapping sides and shoulder taper
      const goldBand = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.055, 0.68),
        bronzeTrim,
      );
      goldBand.position.y = 1.24;
      skel.weaponPivot.add(goldBand);

      const goldNeck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.048, 0.18, 6),
        bronzeTrim,
      );
      goldNeck.position.y = 1.03;
      skel.weaponPivot.add(goldNeck);

      for (const zSign of [-1, 1]) {
        for (const yOff of [-0.145, 0.145]) {
          const hTrim = new THREE.Mesh(
            new THREE.BoxGeometry(0.35, 0.036, 0.032),
            bronzeTrim,
          );
          hTrim.position.set(0, 1.24 + yOff, zSign * 0.335);
          skel.weaponPivot.add(hTrim);
        }
        for (const xOff of [-0.16, 0.16]) {
          const vTrim = new THREE.Mesh(
            new THREE.BoxGeometry(0.036, 0.31, 0.032),
            bronzeTrim,
          );
          vTrim.position.set(xOff, 1.24, zSign * 0.335);
          skel.weaponPivot.add(vTrim);
        }
      }

      const headAura = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.39, 0.74),
        new THREE.MeshBasicMaterial({
          color: 0xeeb838,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      headAura.position.y = 1.24;
      skel.weaponPivot.add(headAura);
      weaponAuraMeshes.push(headAura);

      for (const [ax, ay, az] of [
        [0, 1.26, 0.34],
        [0, 1.26, -0.34],
        [0, 1.44, 0],
      ]) {
        const anchor = new THREE.Object3D();
        anchor.position.set(ax, ay, az);
        skel.weaponPivot.add(anchor);
        weaponVfxAnchors.push(anchor);
      }
    } else if (effectiveSkin === 'great_stars') {
      // Great Stars: Three stacked blood-stained rusted spiked iron spheres
      const rustedIronMat = new THREE.MeshStandardMaterial({
        color: 0x3b2622,
        metalness: 0.72,
        roughness: 0.56,
        bumpMap: metalBump,
        bumpScale: 0.022,
      });
      const bloodSpikeMat = new THREE.MeshStandardMaterial({
        color: 0x7d1216,
        metalness: 0.55,
        roughness: 0.32,
        emissive: 0x380507,
        emissiveIntensity: 0.45,
      });

      const haft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.032, 1.54, 8),
        rustedIronMat,
      );
      haft.position.y = 0.58;
      haft.castShadow = true;
      skel.weaponPivot.add(haft);

      // Wicked spiked star pommel
      const pommelOrb = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.068, 0),
        rustedIronMat,
      );
      pommelOrb.position.y = -0.19;
      skel.weaponPivot.add(pommelOrb);
      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * Math.PI * 2;
        const pSpike = new THREE.Mesh(
          new THREE.ConeGeometry(0.022, 0.11, 5),
          bloodSpikeMat,
        );
        pSpike.position.set(Math.cos(ang) * 0.07, -0.20, Math.sin(ang) * 0.07);
        pSpike.rotation.z = -Math.cos(ang) * 1.3;
        pSpike.rotation.x = Math.sin(ang) * 1.3;
        skel.weaponPivot.add(pSpike);
      }

      const starSpheres: Array<{ y: number; r: number; spikeCount: number; spikeLen: number }> = [
        { y: 0.80, r: 0.105, spikeCount: 4, spikeLen: 0.11 },
        { y: 1.03, r: 0.15, spikeCount: 7, spikeLen: 0.16 },
        { y: 1.35, r: 0.225, spikeCount: 11, spikeLen: 0.22 },
      ];
      for (const tier of starSpheres) {
        const orb = new THREE.Mesh(
          new THREE.DodecahedronGeometry(tier.r, 1),
          rustedIronMat,
        );
        orb.position.y = tier.y;
        orb.castShadow = true;
        skel.weaponPivot.add(orb);

        for (let s = 0; s < tier.spikeCount; s++) {
          const phi = Math.acos(1 - (2 * (s + 0.5)) / tier.spikeCount);
          const theta = Math.PI * (1 + Math.sqrt(5)) * s;
          const dir = new THREE.Vector3(
            Math.sin(phi) * Math.cos(theta),
            Math.cos(phi),
            Math.sin(phi) * Math.sin(theta),
          ).normalize();
          const spike = new THREE.Mesh(
            new THREE.ConeGeometry(tier.r * 0.24, tier.spikeLen, 5),
            bloodSpikeMat,
          );
          spike.position
            .copy(dir)
            .multiplyScalar(tier.r + tier.spikeLen * 0.35)
            .add(new THREE.Vector3(0, tier.y, 0));
          spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          skel.weaponPivot.add(spike);
        }
      }

      const bloodAura = new THREE.Mesh(
        new THREE.SphereGeometry(0.30, 10, 8),
        new THREE.MeshBasicMaterial({
          color: 0xd61820,
          transparent: true,
          opacity: 0.20,
          blending: THREE.NormalBlending,
          depthWrite: false,
        }),
      );
      bloodAura.position.y = 1.35;
      skel.weaponPivot.add(bloodAura);
      weaponAuraMeshes.push(bloodAura);

      for (const yOff of [0.80, 1.03, 1.35]) {
        const anchor = new THREE.Object3D();
        anchor.position.set(0, yOff, 0.18);
        skel.weaponPivot.add(anchor);
        weaponVfxAnchors.push(anchor);
      }
    } else {
      // Búa Trảm mặc định
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.034, 1.48, 8), jointMetal);
      haft.position.y = 0.56;
      haft.castShadow = true;
      skel.weaponPivot.add(haft);

      const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.34, 8), clothCrimson);
      gripWrap.position.y = 0.04;
      skel.weaponPivot.add(gripWrap);

      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), bronzeTrim);
      pommel.position.y = -0.18;
      skel.weaponPivot.add(pommel);

      const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.30, 0.62), bladeMat);
      hammerHead.position.y = 1.24;
      hammerHead.castShadow = true;
      skel.weaponPivot.add(hammerHead);

      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.22), bronzeTrim);
      collar.position.y = 1.24;
      skel.weaponPivot.add(collar);

      const frontFace = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.08, 8), bronzeTrim);
      frontFace.rotation.x = Math.PI / 2;
      frontFace.position.set(0, 1.24, 0.33);
      skel.weaponPivot.add(frontFace);

      const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 6), bronzeTrim);
      backSpike.rotation.x = -Math.PI / 2;
      backSpike.position.set(0, 1.24, -0.40);
      skel.weaponPivot.add(backSpike);
    }
  } else if (weaponId === 'spear') {
    // Trường Thương Thánh Điện: Long iron-banded Sanctum War Spear with counterweight pommel and leaf-blade spearhead
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 2.15, 8),
      jointMetal,
    );
    shaft.position.y = 0.68;
    shaft.castShadow = true;
    skel.weaponPivot.add(shaft);

    for (const bandY of [-0.06, 0.36, 1.48, 1.62]) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.029, 0.029, 0.06, 8),
        bronzeTrim,
      );
      band.position.y = bandY;
      skel.weaponPivot.add(band);
    }

    const buttCap = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.14, 6), bronzeTrim);
    buttCap.rotation.x = Math.PI;
    buttCap.position.y = -0.46;
    skel.weaponPivot.add(buttCap);

    // Winged cross-lug below spearhead
    const lug = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.038, 0.045), bronzeTrim);
    lug.position.y = 1.72;
    skel.weaponPivot.add(lug);

    // Leaf-shaped steel spearhead
    const spearHead = new THREE.Mesh(createSwordGeometry(0.56, 0.092), bladeMat);
    spearHead.position.y = 1.74;
    spearHead.castShadow = true;
    skel.weaponPivot.add(spearHead);

    const spearAura = new THREE.Mesh(
      createSwordGeometry(0.62, 0.125),
      new THREE.MeshBasicMaterial({
        color: 0x6cd8ff,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    spearAura.position.y = 1.73;
    skel.weaponPivot.add(spearAura);
    weaponAuraMeshes.push(spearAura);

    for (const yOff of [1.86, 2.22]) {
      const anchor = new THREE.Object3D();
      anchor.position.set(0, yOff, 0);
      skel.weaponPivot.add(anchor);
      weaponVfxAnchors.push(anchor);
    }
  } else {
    // Cung Săn Cổ Thụ: Recurve Warbow on Left Wrist + Quiver on Back + Ready Arrow in Right Hand
    const bowWoodMat = new THREE.MeshStandardMaterial({
      color:
        effectiveSkin === 'nature_bow'
          ? 0x2f7532
          : effectiveSkin === 'lion_greatbow'
            ? 0x15161c
            : 0x6b4526,
      roughness: effectiveSkin === 'lion_greatbow' ? 0.30 : 0.48,
      metalness: effectiveSkin === 'lion_greatbow' ? 0.56 : 0.24,
      emissive: effectiveSkin === 'nature_bow' ? 0x103812 : 0x000000,
      emissiveIntensity: effectiveSkin === 'nature_bow' ? 0.45 : 0,
    });
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, -0.04, 0);

    // Orient arc in ZY plane: limbs span ±Z (world UP/DOWN when aiming), belly faces -Y (world +Z forward), string at +Y
    const arcHolder = new THREE.Group();
    arcHolder.position.set(0, 0.54, 0);
    arcHolder.rotation.y = Math.PI / 2;
    const bowArc = new THREE.Mesh(
      new THREE.TorusGeometry(
        effectiveSkin === 'lion_greatbow' ? 0.72 : 0.64,
        effectiveSkin === 'lion_greatbow' ? 0.042 : 0.032,
        8,
        22,
        Math.PI * 1.12,
      ),
      bowWoodMat,
    );
    bowArc.rotation.z = -Math.PI * 1.06;
    bowArc.castShadow = true;
    arcHolder.add(bowArc);

    if (effectiveSkin === 'nature_bow') {
      const leafMat = new THREE.MeshStandardMaterial({
        color: 0x69e858,
        emissive: 0x28781e,
        emissiveIntensity: 0.55,
        roughness: 0.35,
      });
      for (const ang of [-0.85, 0.85]) {
        const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), leafMat);
        leaf.scale.set(0.55, 1.45, 0.22);
        leaf.position.set(Math.cos(ang) * 0.64, Math.sin(ang) * 0.64, 0);
        leaf.rotation.z = ang + 0.5;
        arcHolder.add(leaf);
      }
      const natureAura = new THREE.Mesh(
        new THREE.TorusGeometry(0.64, 0.056, 8, 22, Math.PI * 1.12),
        new THREE.MeshBasicMaterial({
          color: 0x7eff68,
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      natureAura.rotation.z = -Math.PI * 1.06;
      arcHolder.add(natureAura);
      weaponAuraMeshes.push(natureAura);
      for (const tipAng of [-0.15, -Math.PI + 0.15]) {
        const tipAnchor = new THREE.Object3D();
        tipAnchor.position.set(Math.cos(tipAng) * 0.64, Math.sin(tipAng) * 0.64, 0);
        arcHolder.add(tipAnchor);
        weaponVfxAnchors.push(tipAnchor);
      }
    } else if (effectiveSkin === 'lion_greatbow') {
      // Sculpted golden lion-mane centerpiece & coiled golden limb bands + lion-head tips
      const lionCenter = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.088, 0),
        bronzeTrim,
      );
      lionCenter.scale.set(1.05, 1.45, 1.15);
      lionCenter.position.set(0, -0.72, 0);
      arcHolder.add(lionCenter);

      for (const bandAng of [-1.05, -1.28, -1.86, -2.09]) {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.049, 0.011, 6, 12),
          bronzeTrim,
        );
        band.position.set(Math.cos(bandAng) * 0.72, Math.sin(bandAng) * 0.72, 0);
        band.rotation.z = bandAng + Math.PI / 2;
        arcHolder.add(band);
      }

      // Golden lion head tips on upper & lower ends
      for (const tipAng of [-0.08, -Math.PI + 0.08]) {
        const lionTip = new THREE.Mesh(
          new THREE.ConeGeometry(0.072, 0.16, 6),
          bronzeTrim,
        );
        lionTip.position.set(Math.cos(tipAng) * 0.72, Math.sin(tipAng) * 0.72, 0);
        lionTip.rotation.z = tipAng + Math.PI * 0.5;
        arcHolder.add(lionTip);
        const tipAnchor = new THREE.Object3D();
        tipAnchor.position.set(Math.cos(tipAng) * 0.72, Math.sin(tipAng) * 0.72, 0);
        arcHolder.add(tipAnchor);
        weaponVfxAnchors.push(tipAnchor);
      }

      const lionAura = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.064, 8, 22, Math.PI * 1.12),
        new THREE.MeshBasicMaterial({
          color: 0xf5b82e,
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      lionAura.rotation.z = -Math.PI * 1.06;
      arcHolder.add(lionAura);
      weaponAuraMeshes.push(lionAura);
    }

    bowGroup.add(arcHolder);

    const bowGrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.24, 8),
      bronzeTrim,
    );
    bowGrip.rotation.x = Math.PI / 2;
    bowGrip.position.set(0, -0.09, 0);
    bowGroup.add(bowGrip);

    const bowString = new THREE.Mesh(
      new THREE.CylinderGeometry(
        effectiveSkin === 'lion_greatbow' ? 0.011 : 0.008,
        effectiveSkin === 'lion_greatbow' ? 0.011 : 0.008,
        effectiveSkin === 'lion_greatbow' ? 1.38 : 1.24,
        6,
      ),
      bladeMat,
    );
    bowString.rotation.x = Math.PI / 2;
    bowString.position.set(0, effectiveSkin === 'lion_greatbow' ? 0.38 : 0.34, 0);
    bowGroup.add(bowString);

    skel.leftWristPivot.add(bowGroup);

    // Notched arrow held in right hand (weaponPivot)
    const arrowShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.76, 6),
      bowWoodMat,
    );
    arrowShaft.position.y = 0.22;
    skel.weaponPivot.add(arrowShaft);
    const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.15, 6), bladeMat);
    arrowTip.position.y = 0.63;
    skel.weaponPivot.add(arrowTip);

    if (effectiveSkin === 'lion_greatbow' || effectiveSkin === 'nature_bow') {
      const anchor = new THREE.Object3D();
      anchor.position.set(0, 0.60, 0);
      skel.weaponPivot.add(anchor);
      weaponVfxAnchors.push(anchor);
    }

    // Back Quiver with fletched arrows
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.058, 0.56, 8), bowWoodMat);
    quiver.position.set(0.14, 0.26, -0.20);
    quiver.rotation.z = -0.36;
    quiver.rotation.x = 0.14;
    skel.chestPivot.add(quiver);
    for (let q = -1; q <= 1; q++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.10, 0.015), bladeMat);
      f.position.set(0.14 + q * 0.025, 0.56, -0.21);
      f.rotation.z = -0.36;
      skel.chestPivot.add(f);
    }
  }

  const reg = registerFlashMaterials(skel.root);
  return {
    ...skel,
    scale: 1,
    capePivot,
    contactShadowMesh,
    weaponGlowMat: bladeMat,
    weaponSkinId: effectiveSkin,
    weaponVfxAnchors,
    weaponFlameMeshes,
    weaponMoonAuraMeshes,
    weaponAuraMeshes,
    weaponLightningArcs,
    hitFlashMaterials: reg.mats,
    baseEmissiveColors: reg.colors,
    baseEmissiveIntensities: reg.intensities,
  };
}

interface EnemyVisualConfig {
  scale: number;
  limbThickness: number;
  plateColor: number;
  fleshColor: number;
  accentColor: number;
  eyeColor: number;
  slashColor: number;
  weaponKind: 'sword' | 'halberd' | 'staff' | 'greatsword' | 'claws' | 'unarmed_claws' | 'twin_blades' | 'spear' | 'mace' | 'scythe' | 'glaive' | 'forge_hammer' | 'bow' | 'dagger' | 'dual_daggers';
  hasShield?: boolean;
  hasHorns?: boolean;
  hasHalo?: boolean;
  hasCape?: boolean;
  hasCrown?: boolean;
  hasPauldrons?: boolean;
  hasTail?: boolean;
  hasCrocHead?: boolean;
  emissiveWeapon?: boolean;
}

const ENEMY_VISUALS: Record<EnemyArchetype, EnemyVisualConfig> = {
  hollow: {
    scale: 0.96,
    limbThickness: 0.86,
    plateColor: 0x3b3536,
    fleshColor: 0x524542,
    accentColor: 0x706254,
    eyeColor: 0xff7b1c,
    slashColor: 0xff8a40,
    weaponKind: 'sword',
  },
  sentinel: {
    scale: 1.24,
    limbThickness: 1.18,
    plateColor: 0x4b505a,
    fleshColor: 0x24262b,
    accentColor: 0x99845a,
    eyeColor: 0xff7b1c,
    slashColor: 0xffbe66,
    weaponKind: 'halberd',
    hasShield: true,
    hasHorns: true,
    hasPauldrons: true,
  },
  pyromancer: {
    scale: 1.05,
    limbThickness: 0.82,
    plateColor: 0x451f24,
    fleshColor: 0x2c1b20,
    accentColor: 0xff5b24,
    eyeColor: 0xff5b24,
    slashColor: 0xff6a24,
    weaponKind: 'staff',
    hasHalo: true,
    emissiveWeapon: true,
  },
  ash_hound: {
    scale: 0.88,
    limbThickness: 0.9,
    plateColor: 0x2e2625,
    fleshColor: 0x4d3a35,
    accentColor: 0xc45829,
    eyeColor: 0xff4c1a,
    slashColor: 0xff6229,
    weaponKind: 'claws',
  },
  frost_stalker: {
    scale: 0.98,
    limbThickness: 0.84,
    plateColor: 0x273545,
    fleshColor: 0x3c4b5c,
    accentColor: 0x67d8ff,
    eyeColor: 0x6fe3ff,
    slashColor: 0x7be3ff,
    weaponKind: 'twin_blades',
    emissiveWeapon: true,
  },
  bone_lancer: {
    scale: 1.1,
    limbThickness: 0.92,
    plateColor: 0x626770,
    fleshColor: 0x9c988e,
    accentColor: 0x5682a6,
    eyeColor: 0x7ad6ff,
    slashColor: 0x9ee5ff,
    weaponKind: 'spear',
    hasPauldrons: true,
  },
  ember_brute: {
    scale: 1.32,
    limbThickness: 1.28,
    plateColor: 0x331d19,
    fleshColor: 0x4d251b,
    accentColor: 0xff6c1f,
    eyeColor: 0xff5500,
    slashColor: 0xff7024,
    weaponKind: 'mace',
    hasPauldrons: true,
    emissiveWeapon: true,
  },
  forest_archer: {
    scale: 0.98,
    limbThickness: 0.84,
    plateColor: 0x24422a,
    fleshColor: 0x3d2b1f,
    accentColor: 0x8ad63e,
    eyeColor: 0xa8ff42,
    slashColor: 0x9bff4d,
    weaponKind: 'bow',
    hasCape: true,
    emissiveWeapon: true,
  },
  moss_stalker: {
    scale: 0.94,
    limbThickness: 0.95,
    plateColor: 0x1e3322,
    fleshColor: 0x2e4228,
    accentColor: 0x7ab83d,
    eyeColor: 0xb8ff38,
    slashColor: 0x8cff4d,
    weaponKind: 'claws',
    emissiveWeapon: true,
  },
  swamp_croc: {
    scale: 0.98,
    limbThickness: 1.08,
    plateColor: 0x26422b,
    fleshColor: 0x3b5936,
    accentColor: 0x87b844,
    eyeColor: 0xffe033,
    slashColor: 0x92ff52,
    weaponKind: 'unarmed_claws',
    hasTail: true,
    hasCrocHead: true,
  },
  silent_assassin: {
    scale: 0.92,
    limbThickness: 0.82,
    plateColor: 0x1a1b28,
    fleshColor: 0x252638,
    accentColor: 0x9570eb,
    eyeColor: 0xc28cff,
    slashColor: 0xaa75ff,
    weaponKind: 'dagger',
    hasCape: true,
    emissiveWeapon: true,
  },
  miniboss_iron_warden: {
    scale: 1.42,
    limbThickness: 1.24,
    plateColor: 0x3d414a,
    fleshColor: 0x202227,
    accentColor: 0xc29c59,
    eyeColor: 0xff8c2b,
    slashColor: 0xffcb78,
    weaponKind: 'halberd',
    hasShield: true,
    hasHorns: true,
    hasPauldrons: true,
    hasCape: true,
  },
  miniboss_cinder_witch: {
    scale: 1.22,
    limbThickness: 0.86,
    plateColor: 0x541822,
    fleshColor: 0x29151a,
    accentColor: 0xff6a24,
    eyeColor: 0xff4510,
    slashColor: 0xff591c,
    weaponKind: 'staff',
    hasHalo: true,
    hasCrown: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  miniboss_frost_duelist: {
    scale: 1.28,
    limbThickness: 0.92,
    plateColor: 0x20354a,
    fleshColor: 0x2d4357,
    accentColor: 0x73e4ff,
    eyeColor: 0x8af0ff,
    slashColor: 0x7ee6ff,
    weaponKind: 'twin_blades',
    hasHorns: true,
    hasPauldrons: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  miniboss_crimson_reaper: {
    scale: 1.38,
    limbThickness: 1.0,
    plateColor: 0x2b141c,
    fleshColor: 0x1c1216,
    accentColor: 0xd93855,
    eyeColor: 0xff294d,
    slashColor: 0xff3b5c,
    weaponKind: 'scythe',
    hasHorns: true,
    hasHalo: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  miniboss_magma_colossus: {
    scale: 1.48,
    limbThickness: 1.34,
    plateColor: 0x291815,
    fleshColor: 0x3b1b14,
    accentColor: 0xff7724,
    eyeColor: 0xff4800,
    slashColor: 0xff681c,
    weaponKind: 'mace',
    hasHorns: true,
    hasPauldrons: true,
    emissiveWeapon: true,
  },
  miniboss_void_paladin: {
    scale: 1.38,
    limbThickness: 1.12,
    plateColor: 0x1e1b29,
    fleshColor: 0x15131c,
    accentColor: 0x9c6be6,
    eyeColor: 0xc18fff,
    slashColor: 0xb782ff,
    weaponKind: 'spear',
    hasShield: true,
    hasHorns: true,
    hasCrown: true,
    hasPauldrons: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  miniboss_thorn_ranger: {
    scale: 1.26,
    limbThickness: 0.92,
    plateColor: 0x1e3824,
    fleshColor: 0x38281c,
    accentColor: 0xb8e642,
    eyeColor: 0xd4ff52,
    slashColor: 0xb4ff4d,
    weaponKind: 'bow',
    hasCrown: true,
    hasPauldrons: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  miniboss_ancient_treant: {
    scale: 1.46,
    limbThickness: 1.32,
    plateColor: 0x38291d,
    fleshColor: 0x4c8c38,
    accentColor: 0x6dff59,
    eyeColor: 0x9eff6e,
    slashColor: 0x73ff59,
    weaponKind: 'mace',
    hasHorns: true,
    hasPauldrons: true,
    emissiveWeapon: true,
  },
  miniboss_bog_warden: {
    scale: 1.44,
    limbThickness: 1.28,
    plateColor: 0x2a3629,
    fleshColor: 0x1d241c,
    accentColor: 0x73c25b,
    eyeColor: 0x9bff4d,
    slashColor: 0x82ff52,
    weaponKind: 'halberd',
    hasShield: true,
    hasHorns: true,
    hasPauldrons: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  miniboss_mire_hag: {
    scale: 1.24,
    limbThickness: 0.88,
    plateColor: 0x1f332c,
    fleshColor: 0x2d4736,
    accentColor: 0x52ff96,
    eyeColor: 0x88ff66,
    slashColor: 0x5eff88,
    weaponKind: 'staff',
    hasHalo: true,
    hasCrown: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  miniboss_shadow_blade: {
    scale: 1.24,
    limbThickness: 0.90,
    plateColor: 0x171826,
    fleshColor: 0x212336,
    accentColor: 0xa46eff,
    eyeColor: 0xd06bff,
    slashColor: 0xb875ff,
    weaponKind: 'dual_daggers',
    hasHorns: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  miniboss_silent_warden: {
    scale: 1.36,
    limbThickness: 1.12,
    plateColor: 0x202232,
    fleshColor: 0x181a24,
    accentColor: 0x7aa4f0,
    eyeColor: 0x9cc6ff,
    slashColor: 0x8cb8ff,
    weaponKind: 'halberd',
    hasCrown: true,
    hasPauldrons: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  boss_malakor: {
    scale: 1.62,
    limbThickness: 1.16,
    plateColor: 0x241e26,
    fleshColor: 0x261a1d,
    accentColor: 0xd68c3a,
    eyeColor: 0xff4400,
    slashColor: 0xff5a1a,
    weaponKind: 'greatsword',
    hasHorns: true,
    hasCrown: true,
    hasPauldrons: true,
    hasCape: true,
  },
  boss_veldris: {
    scale: 1.56,
    limbThickness: 0.98,
    plateColor: 0x1c2c3d,
    fleshColor: 0x263445,
    accentColor: 0x7ee6ff,
    eyeColor: 0xff2e55,
    slashColor: 0x70e2ff,
    weaponKind: 'glaive',
    hasHorns: true,
    hasCrown: true,
    hasHalo: true,
    hasPauldrons: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  boss_kaelgor: {
    scale: 1.72,
    limbThickness: 1.28,
    plateColor: 0x261614,
    fleshColor: 0x3b1812,
    accentColor: 0xff7b24,
    eyeColor: 0xff3b08,
    slashColor: 0xff621a,
    weaponKind: 'forge_hammer',
    hasHorns: true,
    hasCrown: true,
    hasPauldrons: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  boss_sylvarok: {
    scale: 1.66,
    limbThickness: 1.12,
    plateColor: 0x1d2b1f,
    fleshColor: 0x2b3b24,
    accentColor: 0x70ff5e,
    eyeColor: 0xc2ff4d,
    slashColor: 0x7dff5e,
    weaponKind: 'scythe',
    hasHorns: true,
    hasCrown: true,
    hasHalo: true,
    hasPauldrons: true,
    hasCape: true,
    emissiveWeapon: true,
  },
  boss_kroxar: {
    scale: 1.76,
    limbThickness: 1.34,
    plateColor: 0x213d29,
    fleshColor: 0x385734,
    accentColor: 0xb8d44c,
    eyeColor: 0xff3b1a,
    slashColor: 0x98ff4d,
    weaponKind: 'unarmed_claws',
    hasHorns: true,
    hasPauldrons: true,
    hasTail: true,
    hasCrocHead: true,
  },
  boss_kage: {
    scale: 1.26,
    limbThickness: 0.94,
    plateColor: 0x161724,
    fleshColor: 0x1e2030,
    accentColor: 0xa66eff,
    eyeColor: 0xd65cff,
    slashColor: 0xb874ff,
    weaponKind: 'dual_daggers',
    hasHorns: true,
    hasCrown: true,
    hasCape: true,
    emissiveWeapon: true,
  },
};

export function createEnemyRig(
  archetype: EnemyArchetype,
  metalBump: THREE.CanvasTexture,
  contactShadowTex: THREE.CanvasTexture,
): ArticulatedActorRig {
  const cfg = ENEMY_VISUALS[archetype];
  const scale = cfg.scale;
  const isBossOrMini =
    archetype.startsWith('boss_') || archetype.startsWith('miniboss_');

  const torsoMat = new THREE.MeshStandardMaterial({
    color: cfg.plateColor,
    metalness: cfg.weaponKind === 'staff' ? 0.2 : 0.74,
    roughness: cfg.weaponKind === 'staff' ? 0.78 : 0.36,
    bumpMap: metalBump,
    bumpScale: 0.02,
  });
  const fleshMat = new THREE.MeshStandardMaterial({
    color: cfg.fleshColor,
    metalness: cfg.hasShield ? 0.42 : 0.18,
    roughness: 0.74,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x161418,
    metalness: 0.72,
    roughness: 0.45,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: cfg.plateColor,
    metalness: cfg.weaponKind === 'staff' ? 0.28 : 0.82,
    roughness: cfg.weaponKind === 'staff' ? 0.62 : 0.32,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: cfg.accentColor,
    metalness: cfg.emissiveWeapon ? 0.35 : 0.88,
    roughness: cfg.emissiveWeapon ? 0.35 : 0.22,
    emissive: cfg.emissiveWeapon ? cfg.accentColor : 0x000000,
    emissiveIntensity: cfg.emissiveWeapon ? 0.9 : 0,
  });
  const weaponGlowMat = new THREE.MeshStandardMaterial({
    color: cfg.emissiveWeapon ? cfg.accentColor : 0xa5adb8,
    metalness: 0.9,
    roughness: 0.18,
    emissive: cfg.emissiveWeapon ? cfg.accentColor : 0x220800,
    emissiveIntensity: cfg.emissiveWeapon ? 1.55 : 0.15,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: cfg.eyeColor,
    emissive: cfg.eyeColor,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });

  const skel = buildJointedSkeleton({
    scale,
    limbThickness: cfg.limbThickness,
    torsoMat,
    fleshMat,
    jointMat,
    armorMat,
    accentMat,
    slashColor: cfg.slashColor,
    slashRadius: archetype.startsWith('boss_') ? 3.2 : isBossOrMini ? 2.4 : 1.55,
  });

  addContactShadow(
    skel.root,
    contactShadowTex,
    archetype.startsWith('boss_') ? 1.85 : 0.92 * scale,
  );

  // Head & glowing eyes
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145 * scale, 12, 10), torsoMat);
  skull.position.y = 0.14 * scale;
  skull.castShadow = true;
  skel.headGroup.add(skull);

  const eyeGeo = new THREE.SphereGeometry(0.025 * scale, 6, 6);
  const lEye = new THREE.Mesh(eyeGeo, eyeMat);
  lEye.position.set(0.052 * scale, 0.13 * scale, 0.125 * scale);
  const rEye = new THREE.Mesh(eyeGeo, eyeMat);
  rEye.position.set(-0.052 * scale, 0.13 * scale, 0.125 * scale);
  skel.headGroup.add(lEye, rEye);

  if (archetype === 'ash_hound' || archetype === 'moss_stalker') {
    // Beast snout & dorsal back spikes
    const snout = new THREE.Mesh(
      new THREE.ConeGeometry(0.085 * scale, 0.22 * scale, 6),
      torsoMat,
    );
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.11 * scale, 0.17 * scale);
    skel.headGroup.add(snout);
    for (let sp = 0; sp < 3; sp++) {
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.04 * scale, 0.18 * scale, 5),
        accentMat,
      );
      spike.position.set(0, (0.38 - sp * 0.12) * scale, -0.14 * scale);
      spike.rotation.x = -0.75;
      skel.chestPivot.add(spike);
    }
  }

  if (cfg.hasCrocHead) {
    // Heavy crocodilian upper snout, hinged lower jaw, jagged teeth & dorsal scutes
    const upperJaw = new THREE.Mesh(
      new THREE.BoxGeometry(0.18 * scale, 0.095 * scale, 0.34 * scale),
      torsoMat,
    );
    upperJaw.position.set(0, 0.135 * scale, 0.24 * scale);
    upperJaw.castShadow = true;
    skel.headGroup.add(upperJaw);

    const lowerJaw = new THREE.Mesh(
      new THREE.BoxGeometry(0.16 * scale, 0.065 * scale, 0.30 * scale),
      fleshMat,
    );
    lowerJaw.position.set(0, 0.055 * scale, 0.22 * scale);
    lowerJaw.rotation.x = 0.12;
    skel.headGroup.add(lowerJaw);

    const fangMat = new THREE.MeshStandardMaterial({
      color: 0xe6dec3,
      roughness: 0.42,
      metalness: 0.1,
    });
    const fangGeo = new THREE.ConeGeometry(0.017 * scale, 0.058 * scale, 4);
    for (let f = 0; f < 4; f++) {
      const fz = (0.14 + f * 0.065) * scale;
      for (const sx of [-1, 1]) {
        const topTooth = new THREE.Mesh(fangGeo, fangMat);
        topTooth.position.set(sx * 0.072 * scale, 0.088 * scale, fz);
        topTooth.rotation.x = Math.PI;
        skel.headGroup.add(topTooth);

        const botTooth = new THREE.Mesh(fangGeo, fangMat);
        botTooth.position.set(sx * 0.064 * scale, 0.082 * scale, fz + 0.02 * scale);
        skel.headGroup.add(botTooth);
      }
    }

    // Armored dorsal scute plates along spine
    for (let sc = 0; sc < 4; sc++) {
      const scute = new THREE.Mesh(
        new THREE.ConeGeometry(0.048 * scale, 0.14 * scale, 4),
        accentMat,
      );
      scute.position.set(0, (0.41 - sc * 0.11) * scale, -0.155 * scale);
      scute.rotation.x = -0.9;
      skel.chestPivot.add(scute);
    }
  }

  if (cfg.hasHorns) {
    const hornGeo = new THREE.ConeGeometry(0.042 * scale, 0.27 * scale, 6);
    const lHorn = new THREE.Mesh(hornGeo, accentMat);
    lHorn.position.set(0.13 * scale, 0.25 * scale, 0);
    lHorn.rotation.z = -0.45;
    const rHorn = new THREE.Mesh(hornGeo, accentMat);
    rHorn.position.set(-0.13 * scale, 0.25 * scale, 0);
    rHorn.rotation.z = 0.45;
    skel.headGroup.add(lHorn, rHorn);
  }

  if (cfg.hasPauldrons) {
    const pauldronGeo = new THREE.SphereGeometry(0.135 * scale, 10, 8);
    const lPauldron = new THREE.Mesh(pauldronGeo, accentMat);
    lPauldron.scale.set(1.15, 0.85, 1.1);
    skel.leftShoulderPivot.add(lPauldron);
    const rPauldron = new THREE.Mesh(pauldronGeo, accentMat);
    rPauldron.scale.set(1.15, 0.85, 1.1);
    skel.rightShoulderPivot.add(rPauldron);
  }

  if (cfg.hasCrown) {
    const crownRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.175 * scale, 0.022 * scale, 6, 16),
      accentMat,
    );
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 0.26 * scale;
    skel.headGroup.add(crownRing);
  }

  if (archetype.startsWith('boss_') || archetype === 'ember_brute' || archetype === 'miniboss_magma_colossus' || archetype === 'miniboss_ancient_treant') {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095 * scale, 0),
      eyeMat,
    );
    core.position.set(0, 0.30 * scale, 0.145 * scale);
    skel.chestPivot.add(core);
  }

  let capePivot: THREE.Group | undefined;
  let haloPivot: THREE.Group | undefined;
  let tailPivot: THREE.Group | undefined;
  let tailMidPivot: THREE.Group | undefined;
  let tailTipPivot: THREE.Group | undefined;

  if (cfg.hasTail) {
    // Chunky, muscular 3-joint articulated crocodile tail (tailPivot -> tailMidPivot -> tailTipPivot)
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.04 * scale, -0.13 * scale);

    const rootJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.175 * scale, 10, 8),
      jointMat,
    );
    rootJoint.scale.set(1.22, 0.95, 1.0);
    tailPivot.add(rootJoint);

    const tailBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15 * scale, 0.22 * scale, 0.62 * scale, 10),
      torsoMat,
    );
    tailBase.scale.set(1.22, 1.0, 0.88);
    tailBase.rotation.x = -Math.PI * 0.45;
    tailBase.position.set(0, -0.04 * scale, -0.28 * scale);
    tailBase.castShadow = true;
    tailPivot.add(tailBase);

    for (let s1 = 0; s1 < 2; s1++) {
      const scute1 = new THREE.Mesh(
        new THREE.ConeGeometry(0.052 * scale, 0.16 * scale, 4),
        accentMat,
      );
      scute1.position.set(0, (0.14 - s1 * 0.03) * scale, (-0.16 - s1 * 0.24) * scale);
      scute1.rotation.x = -0.38;
      tailPivot.add(scute1);
    }

    // Mid-Tail Articulated Joint
    tailMidPivot = new THREE.Group();
    tailMidPivot.position.set(0, -0.05 * scale, -0.56 * scale);
    tailPivot.add(tailMidPivot);

    const midJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.135 * scale, 10, 8),
      jointMat,
    );
    midJoint.scale.set(1.14, 0.92, 1.0);
    tailMidPivot.add(midJoint);

    const tailMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105 * scale, 0.155 * scale, 0.58 * scale, 9),
      fleshMat,
    );
    tailMid.scale.set(1.14, 1.0, 0.86);
    tailMid.rotation.x = -Math.PI * 0.47;
    tailMid.position.set(0, -0.03 * scale, -0.27 * scale);
    tailMid.castShadow = true;
    tailMidPivot.add(tailMid);

    for (let s2 = 0; s2 < 2; s2++) {
      const scute2 = new THREE.Mesh(
        new THREE.ConeGeometry(0.044 * scale, 0.14 * scale, 4),
        accentMat,
      );
      scute2.position.set(0, (0.11 - s2 * 0.02) * scale, (-0.12 - s2 * 0.24) * scale);
      scute2.rotation.x = -0.42;
      tailMidPivot.add(scute2);
    }

    // Tail Tip Whip Joint
    tailTipPivot = new THREE.Group();
    tailTipPivot.position.set(0, -0.03 * scale, -0.54 * scale);
    tailMidPivot.add(tailTipPivot);

    const tipJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.095 * scale, 8, 6),
      jointMat,
    );
    tailTipPivot.add(tipJoint);

    const tailTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.105 * scale, 0.68 * scale, 8),
      fleshMat,
    );
    tailTip.scale.set(1.08, 1.0, 0.88);
    tailTip.rotation.x = -Math.PI * 0.5;
    tailTip.position.set(0, -0.01 * scale, -0.32 * scale);
    tailTip.castShadow = true;
    tailTipPivot.add(tailTip);

    for (let s3 = 0; s3 < 2; s3++) {
      const scute3 = new THREE.Mesh(
        new THREE.ConeGeometry(0.034 * scale, 0.11 * scale, 4),
        accentMat,
      );
      scute3.position.set(0, (0.075 - s3 * 0.025) * scale, (-0.12 - s3 * 0.20) * scale);
      scute3.rotation.x = -0.45;
      tailTipPivot.add(scute3);
    }

    skel.pelvisPivot.add(tailPivot);
  }

  if (cfg.hasCape) {
    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.42 * scale, -0.18 * scale);
    const capeColor =
      archetype === 'boss_veldris' || archetype === 'miniboss_frost_duelist'
        ? 0x162230
        : archetype === 'miniboss_crimson_reaper'
          ? 0x3b0f18
          : archetype === 'miniboss_void_paladin'
            ? 0x1d1429
            : archetype === 'forest_archer' ||
                archetype === 'miniboss_thorn_ranger' ||
                archetype === 'boss_sylvarok' ||
                archetype === 'miniboss_bog_warden' ||
                archetype === 'miniboss_mire_hag'
              ? 0x19301e
              : archetype === 'silent_assassin' ||
                  archetype === 'miniboss_shadow_blade' ||
                  archetype === 'miniboss_silent_warden' ||
                  archetype === 'boss_kage'
                ? 0x161526
                : 0x1a1013;
    const capeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85 * scale, 1.25 * scale, 4, 4),
      new THREE.MeshStandardMaterial({
        color: capeColor,
        roughness: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    capeMesh.position.y = -0.58 * scale;
    capeMesh.rotation.x = 0.16;
    capePivot.add(capeMesh);
    skel.chestPivot.add(capePivot);
  }

  if (cfg.hasHalo) {
    haloPivot = new THREE.Group();
    haloPivot.position.set(0, 0.22 * scale, -0.11 * scale);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28 * scale, 0.02, 8, 20),
      accentMat,
    );
    haloPivot.add(halo);
    skel.headGroup.add(haloPivot);
  }

  if (cfg.hasShield) {
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.92 * scale, 0.56 * scale),
      armorMat,
    );
    shield.position.set(0.10 * scale, -0.15 * scale, 0.10 * scale);
    shield.castShadow = true;
    skel.leftElbowPivot.add(shield);
    const boss = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.22), accentMat);
    boss.position.set(0.11 * scale, -0.15 * scale, 0.10 * scale);
    skel.leftElbowPivot.add(boss);
  }

  // Right-hand (and optional Left-hand) Weapon Geometry
  if (cfg.weaponKind === 'sword') {
    const blade = new THREE.Mesh(createSwordGeometry(1.05, 0.085), weaponGlowMat);
    blade.castShadow = true;
    skel.weaponPivot.add(blade);
  } else if (cfg.weaponKind === 'unarmed_claws') {
    // Natural reptilian claws attached directly to bare fists (no handheld weapon!)
    for (const offset of [-0.042 * scale, 0, 0.042 * scale]) {
      const rClaw = new THREE.Mesh(
        new THREE.ConeGeometry(0.018 * scale, 0.16 * scale, 5),
        accentMat,
      );
      rClaw.position.set(offset, 0.06 * scale, 0.02 * scale);
      skel.weaponPivot.add(rClaw);

      const lClaw = new THREE.Mesh(
        new THREE.ConeGeometry(0.018 * scale, 0.16 * scale, 5),
        accentMat,
      );
      lClaw.position.set(offset, -0.08 * scale, 0.045 * scale);
      lClaw.rotation.x = Math.PI * 0.62;
      skel.leftWristPivot.add(lClaw);
    }
  } else if (cfg.weaponKind === 'claws') {
    for (const offset of [-0.045, 0.045]) {
      const rClaw = new THREE.Mesh(createSwordGeometry(0.62, 0.045), weaponGlowMat);
      rClaw.position.set(offset, 0, 0);
      skel.weaponPivot.add(rClaw);

      const lClaw = new THREE.Mesh(createSwordGeometry(0.62, 0.045), weaponGlowMat);
      lClaw.position.set(offset, -0.04 * scale, 0.045 * scale);
      lClaw.rotation.x = Math.PI * 0.45;
      skel.leftWristPivot.add(lClaw);
    }
  } else if (cfg.weaponKind === 'twin_blades') {
    const rBlade = new THREE.Mesh(createSwordGeometry(1.08 * scale * 0.85, 0.075), weaponGlowMat);
    rBlade.castShadow = true;
    skel.weaponPivot.add(rBlade);

    const offPivot = new THREE.Group();
    offPivot.position.set(0, -0.04 * scale, 0.045 * scale);
    offPivot.rotation.x = Math.PI * 0.45;
    const lBlade = new THREE.Mesh(createSwordGeometry(1.0 * scale * 0.85, 0.07), weaponGlowMat);
    lBlade.castShadow = true;
    offPivot.add(lBlade);
    skel.leftWristPivot.add(offPivot);
  } else if (cfg.weaponKind === 'dagger' || cfg.weaponKind === 'dual_daggers') {
    const rGuard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.045), accentMat);
    rGuard.position.y = 0.08;
    skel.weaponPivot.add(rGuard);
    const rDagger = new THREE.Mesh(createSwordGeometry(0.46, 0.052), weaponGlowMat);
    rDagger.position.y = 0.09;
    rDagger.castShadow = true;
    skel.weaponPivot.add(rDagger);

    if (cfg.weaponKind === 'dual_daggers') {
      const offPivot = new THREE.Group();
      offPivot.position.set(0, -0.04 * scale, 0.04 * scale);
      offPivot.rotation.x = Math.PI * 0.45;
      const lGuard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.045), accentMat);
      lGuard.position.y = 0.08;
      offPivot.add(lGuard);
      const lDagger = new THREE.Mesh(createSwordGeometry(0.46, 0.052), weaponGlowMat);
      lDagger.position.y = 0.09;
      lDagger.castShadow = true;
      offPivot.add(lDagger);
      skel.leftWristPivot.add(offPivot);
    }
  } else if (cfg.weaponKind === 'spear') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 2.35 * scale * 0.85, 8), jointMat);
    shaft.position.y = 0.85;
    skel.weaponPivot.add(shaft);
    const tip = new THREE.Mesh(createSwordGeometry(0.55, 0.11), weaponGlowMat);
    tip.position.y = 1.95;
    tip.castShadow = true;
    skel.weaponPivot.add(tip);
  } else if (cfg.weaponKind === 'halberd') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.85, 8), jointMat);
    shaft.position.y = 0.7;
    skel.weaponPivot.add(shaft);
    const axeHead = new THREE.Mesh(createSwordGeometry(0.55, 0.28), weaponGlowMat);
    axeHead.position.y = 1.35;
    axeHead.castShadow = true;
    skel.weaponPivot.add(axeHead);
  } else if (cfg.weaponKind === 'staff') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.025, 1.75, 8), jointMat);
    staff.position.y = 0.65;
    skel.weaponPivot.add(staff);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), weaponGlowMat);
    orb.position.y = 1.62;
    skel.weaponPivot.add(orb);
  } else if (cfg.weaponKind === 'scythe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 2.25, 8), jointMat);
    shaft.position.y = 0.9;
    skel.weaponPivot.add(shaft);
    const reaperBlade = new THREE.Mesh(createSwordGeometry(0.95, 0.22), weaponGlowMat);
    reaperBlade.position.set(0, 1.88, 0.2);
    reaperBlade.rotation.x = Math.PI * 0.62;
    reaperBlade.castShadow = true;
    skel.weaponPivot.add(reaperBlade);
  } else if (cfg.weaponKind === 'mace' || cfg.weaponKind === 'forge_hammer') {
    const len = cfg.weaponKind === 'forge_hammer' ? 2.2 : 1.75;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, len, 8), jointMat);
    shaft.position.y = len * 0.42;
    skel.weaponPivot.add(shaft);
    const headW = cfg.weaponKind === 'forge_hammer' ? 0.68 : 0.48;
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(headW, headW * 0.65, headW * 0.65), weaponGlowMat);
    hammerHead.position.y = len * 0.85;
    hammerHead.castShadow = true;
    skel.weaponPivot.add(hammerHead);
  } else if (cfg.weaponKind === 'glaive') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.5, 8), jointMat);
    shaft.position.y = 0.55;
    skel.weaponPivot.add(shaft);
    const glaiveBlade = new THREE.Mesh(createSwordGeometry(1.55, 0.16), weaponGlowMat);
    glaiveBlade.position.y = 1.15;
    glaiveBlade.castShadow = true;
    skel.weaponPivot.add(glaiveBlade);

    // Secondary frost off-hand blade for Boss Veldris
    const offPivot = new THREE.Group();
    offPivot.position.set(0, -0.04 * scale, 0.045 * scale);
    offPivot.rotation.x = Math.PI * 0.45;
    const offBlade = new THREE.Mesh(createSwordGeometry(1.15, 0.1), weaponGlowMat);
    offPivot.add(offBlade);
    skel.leftWristPivot.add(offPivot);
  } else if (cfg.weaponKind === 'bow') {
    // Curved Recurve/Greatbow mounted on Left Hand + Quiver on Back + Nocked Arrow in Right Hand
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0.03 * scale, -0.02 * scale, 0.06 * scale);
    const bowArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.56 * scale, 0.028 * scale, 6, 16, Math.PI * 1.08),
      accentMat,
    );
    bowArc.rotation.y = Math.PI / 2;
    bowArc.rotation.z = -Math.PI * 0.54;
    bowArc.castShadow = true;
    bowGroup.add(bowArc);

    const bowString = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008 * scale, 0.008 * scale, 1.06 * scale, 4),
      weaponGlowMat,
    );
    bowString.position.set(0, 0, -0.05 * scale);
    bowGroup.add(bowString);
    skel.leftWristPivot.add(bowGroup);

    // Back quiver
    const quiver = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068 * scale, 0.05 * scale, 0.52 * scale, 7),
      fleshMat,
    );
    quiver.position.set(-0.14 * scale, 0.30 * scale, -0.18 * scale);
    quiver.rotation.z = -0.32;
    quiver.rotation.x = -0.15;
    skel.chestPivot.add(quiver);

    // Arrow held in right hand
    const arrowShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014 * scale, 0.014 * scale, 0.85 * scale, 6),
      jointMat,
    );
    arrowShaft.position.y = 0.38 * scale;
    skel.weaponPivot.add(arrowShaft);
    const arrowTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.036 * scale, 0.14 * scale, 5),
      weaponGlowMat,
    );
    arrowTip.position.y = 0.82 * scale;
    skel.weaponPivot.add(arrowTip);
  } else {
    // Runed Greatsword
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.09), accentMat);
    guard.position.y = 0.16;
    skel.weaponPivot.add(guard);
    const greatsword = new THREE.Mesh(createSwordGeometry(2.35, 0.18), weaponGlowMat);
    greatsword.position.y = 0.18;
    greatsword.castShadow = true;
    skel.weaponPivot.add(greatsword);
  }

  // Optional glowing arrow held by Boss Sylvarok during Chapter 4 intro cutscene
  let cutsceneArrowMesh: THREE.Group | undefined;
  if (archetype === 'boss_sylvarok') {
    cutsceneArrowMesh = new THREE.Group();
    const cShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018 * scale, 0.018 * scale, 1.05 * scale, 6),
      jointMat,
    );
    cShaft.position.y = 0.45 * scale;
    const cTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.055 * scale, 0.22 * scale, 6),
      weaponGlowMat,
    );
    cTip.position.y = 1.04 * scale;
    const cFletch = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 * scale, 0.18 * scale, 0.02 * scale),
      weaponGlowMat,
    );
    cFletch.position.y = -0.02 * scale;
    cutsceneArrowMesh.add(cShaft, cTip, cFletch);
    cutsceneArrowMesh.visible = false;
    skel.weaponPivot.add(cutsceneArrowMesh);
  }

  // Ground attack telegraph ring
  const telegraphGeo = new THREE.RingGeometry(0.75, 1.0, 32);
  const telegraphMat = new THREE.MeshBasicMaterial({
    color: cfg.slashColor,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const telegraphMesh = new THREE.Mesh(telegraphGeo, telegraphMat);
  telegraphMesh.rotation.x = -Math.PI / 2;
  telegraphMesh.position.y = 0.04;
  telegraphMesh.visible = false;
  skel.root.add(telegraphMesh);

  const reg = registerFlashMaterials(skel.root, new Set<THREE.Material>([eyeMat]));
  return {
    ...skel,
    scale,
    capePivot,
    haloPivot,
    tailPivot,
    tailMidPivot,
    tailTipPivot,
    weaponGlowMat,
    eyeMat,
    cutsceneArrowMesh,
    telegraphMesh,
    hitFlashMaterials: reg.mats,
    baseEmissiveColors: reg.colors,
    baseEmissiveIntensities: reg.intensities,
  };
}
