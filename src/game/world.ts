import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ProceduralTextureSet } from './textures';
import { ARENA_RADIUS } from './combatLogic';
import { getChapterGroundHeight, getChapterObstacles } from './maps';

import { CH2_CUTSCENE_ICE_SHARD_COUNT, CH3_BOSS_LAVA_SAFE_RADIUS } from './bossCutscenes';

export interface ObstacleCylinder {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface BossCutscenePropsUpdate {
  chapterIndex: number;
  active: boolean;
  elapsedSec: number;
  dt: number;
  crackProgress: number;
  iceBlockVisible: boolean;
  iceShattered: boolean;
  bushPartAmount: number;
  cutsceneArrowVisible: boolean;
  cutsceneArrowProgress: number;
  lakeRippleIntensity: number;
  playerZ: number;
}

export interface SanctumWorld {
  obstacles: ObstacleCylinder[];
  bonfireLight: THREE.PointLight;
  altarLight: THREE.PointLight;
  bonfireFlameMesh: THREE.Mesh;
  setChapterTheme: (chapterIndex: number, isBossStage?: boolean) => void;
  resetBossCutsceneProps: () => void;
  triggerIceShatter: () => void;
  updateBossCutsceneProps: (params: BossCutscenePropsUpdate) => void;
  dispose: () => void;
}

export function groundHeightAt(
  x: number,
  z: number,
  chapterIndex = 0,
  isBossStage = false,
): number {
  return getChapterGroundHeight(chapterIndex, x, z, isBossStage);
}

export function buildSanctumWorld(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): SanctumWorld {
  const disposables: Array<{ dispose: () => void }> = [];

  // Sky & Fog continuity
  const skyColor = new THREE.Color(0x131018);
  scene.background = skyColor;
  scene.fog = new THREE.FogExp2(0x131018, 0.0175);

  // Studio PBR reflections (RoomEnvironment) on all devices
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
  disposables.push(envTex);

  // Warm / Cool Lighting Rig (single shadow caster for optimal perf)
  const hemi = new THREE.HemisphereLight(0x6b7aa8, 0x2a1d19, 0.85);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffbe7d, 2.35);
  keyLight.position.set(18, 28, 16);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 75;
    const d = 28;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x6f85c9, 0.9);
  rimLight.position.set(-16, 12, -24);
  scene.add(rimLight);

  // Shared materials & helper geometry
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x8a6a3b,
    metalness: 0.86,
    roughness: 0.34,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x35313a,
    bumpMap: textures.stoneBump,
    bumpScale: 0.03,
    roughness: 0.88,
    metalness: 0.1,
  });
  const carvedStoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.045,
    roughness: 0.84,
    metalness: 0.08,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff621a,
    emissive: 0xff5212,
    emissiveIntensity: 2.6,
    roughness: 0.3,
  });
  const ashMoundMat = new THREE.MeshStandardMaterial({
    color: 0x262126,
    map: textures.ashGroundAlbedo,
    roughness: 0.94,
    metalness: 0.04,
  });
  disposables.push(bronzeMat, darkStoneMat, carvedStoneMat, emberMat, ashMoundMat);

  // Helper: build chapter-specific heightfield terrain mesh with subtle elevation vertex shading
  const buildTerrainMesh = (
    chapterIndex: number,
    mat: THREE.MeshStandardMaterial,
    isBossStage = false,
  ): THREE.Mesh => {
    const geo = new THREE.PlaneGeometry(210, 210, 84, 84);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const hy = getChapterGroundHeight(chapterIndex, vx, vz, isBossStage);
      pos.setY(i, hy);
      const shade = THREE.MathUtils.clamp(0.84 + hy * 0.18, 0.72, 1.12);
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    disposables.push(geo);
    return mesh;
  };

  const dummy = new THREE.Object3D();
  const chapterGroups: THREE.Group[] = [
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
  ];
  const bossGroups: THREE.Group[] = [
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
  ];
  for (let i = 0; i < chapterGroups.length; i++) {
    chapterGroups[i].visible = i === 0;
    scene.add(chapterGroups[i]);
    bossGroups[i].visible = false;
    scene.add(bossGroups[i]);
  }

  // =========================================================================
  // MAP 1 (Chapter 0): Thánh Điện Tro Tàn (Stepped Cathedral Dais & Colonnade)
  // =========================================================================
  {
    const g = chapterGroups[0];
    const terrainMat0 = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.stoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.04,
      roughness: 0.86,
      metalness: 0.08,
      vertexColors: true,
    });
    disposables.push(terrainMat0);
    g.add(buildTerrainMesh(0, terrainMat0));

    // Raised Central Ritual Dais bronze inlay ring & outer stone curb
    const daisRingGeo = new THREE.RingGeometry(4.2, 4.55, 48);
    daisRingGeo.rotateX(-Math.PI / 2);
    const daisRing = new THREE.Mesh(daisRingGeo, bronzeMat);
    daisRing.position.y = getChapterGroundHeight(0, 4.35, 0) + 0.025;
    daisRing.receiveShadow = true;
    g.add(daisRing);

    const outerRingGeo = new THREE.RingGeometry(11.4, 11.75, 64);
    outerRingGeo.rotateX(-Math.PI / 2);
    const outerRing = new THREE.Mesh(outerRingGeo, bronzeMat);
    outerRing.position.y = 0.025;
    outerRing.receiveShadow = true;
    g.add(outerRing);

    const curbGeo = new THREE.TorusGeometry(ARENA_RADIUS + 0.5, 0.42, 8, 48);
    curbGeo.rotateX(Math.PI / 2);
    const curb = new THREE.Mesh(curbGeo, darkStoneMat);
    curb.position.y = 0.06;
    curb.receiveShadow = true;
    g.add(curb);
    disposables.push(daisRingGeo, outerRingGeo, curbGeo);

    // Colonnade pillars from CHAPTER_OBSTACLES[0]
    const pillarBaseGeo = new THREE.CylinderGeometry(1.12, 1.28, 0.9, 8);
    const pillarShaftGeo = new THREE.CylinderGeometry(0.86, 0.94, 6.4, 8);
    const pillarCapGeo = new THREE.CylinderGeometry(1.18, 0.88, 0.65, 8);
    const brazierBowlGeo = new THREE.CylinderGeometry(0.54, 0.24, 0.4, 8);
    const coalGeo = new THREE.SphereGeometry(0.32, 8, 6);
    disposables.push(pillarBaseGeo, pillarShaftGeo, pillarCapGeo, brazierBowlGeo, coalGeo);

    const obsList = getChapterObstacles(0);
    obsList.forEach((obs, idx) => {
      const gy = getChapterGroundHeight(0, obs.x, obs.z);
      const broken = obs.height < 5.0;
      const shaftH = broken ? 3.5 : 6.4;
      const pGroup = new THREE.Group();
      pGroup.position.set(obs.x, gy, obs.z);

      const base = new THREE.Mesh(pillarBaseGeo, darkStoneMat);
      base.position.y = 0.42;
      base.castShadow = true;
      base.receiveShadow = true;
      pGroup.add(base);

      const shaft = new THREE.Mesh(pillarShaftGeo, carvedStoneMat);
      shaft.scale.y = shaftH / 6.4;
      shaft.position.y = 0.85 + shaftH * 0.5;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      pGroup.add(shaft);

      if (!broken) {
        const cap = new THREE.Mesh(pillarCapGeo, darkStoneMat);
        cap.position.y = 0.85 + shaftH + 0.32;
        cap.castShadow = true;
        pGroup.add(cap);
      } else {
        const bowl = new THREE.Mesh(brazierBowlGeo, bronzeMat);
        bowl.position.y = 0.85 + shaftH + 0.2;
        pGroup.add(bowl);
        const coal = new THREE.Mesh(coalGeo, emberMat);
        coal.position.y = 0.85 + shaftH + 0.42 + (idx % 2) * 0.02;
        pGroup.add(coal);
      }
      g.add(pGroup);
    });

    // Grand Gothic Boss Archway at North
    const archGroup = new THREE.Group();
    archGroup.position.set(0, getChapterGroundHeight(0, 0, -24.2), -24.2);
    const archPillarGeo = new THREE.BoxGeometry(2.2, 11.5, 2.2);
    const lintelGeo = new THREE.BoxGeometry(13.4, 2.0, 2.6);
    const crestGeo = new THREE.ConeGeometry(2.4, 4.2, 4);
    const leftArch = new THREE.Mesh(archPillarGeo, darkStoneMat);
    leftArch.position.set(-5.2, 5.75, 0);
    leftArch.castShadow = true;
    const rightArch = new THREE.Mesh(archPillarGeo, darkStoneMat);
    rightArch.position.set(5.2, 5.75, 0);
    rightArch.castShadow = true;
    const lintel = new THREE.Mesh(lintelGeo, darkStoneMat);
    lintel.position.set(0, 11.4, 0);
    lintel.castShadow = true;
    const crest = new THREE.Mesh(crestGeo, bronzeMat);
    crest.rotation.y = Math.PI / 4;
    crest.position.set(0, 14.3, 0);
    archGroup.add(leftArch, rightArch, lintel, crest);
    g.add(archGroup);
    disposables.push(archPillarGeo, lintelGeo, crestGeo);

    // Outer Jagged Basalt Monoliths
    const rockCount = 44;
    const rockGeo = new THREE.ConeGeometry(2.6, 11.0, 5);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x211e26,
      roughness: 0.92,
      metalness: 0.08,
    });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2 + (i % 3) * 0.08;
      const dist = 33 + (i % 5) * 6.5;
      const rx = Math.cos(a) * dist;
      const rz = Math.sin(a) * dist;
      const hScale = 0.7 + ((i * 37) % 10) * 0.14;
      const wScale = 0.8 + ((i * 19) % 7) * 0.18;
      dummy.position.set(rx, getChapterGroundHeight(0, rx, rz) + 2.2 * hScale, rz);
      dummy.rotation.set(((i % 3) - 1) * 0.12, a * 1.7, ((i % 4) - 1.5) * 0.1);
      dummy.scale.set(wScale, hScale, wScale);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    g.add(rockInst);
    disposables.push(rockGeo, rockMat);
  }

  // =========================================================================
  // MAP 2 (Chapter 1): Hầm Mộ Huyết Băng (Sunken Frozen Lake & Crystal Spires)
  // =========================================================================
  {
    const g = chapterGroups[1];
    const iceTerrainMat = new THREE.MeshStandardMaterial({
      color: 0xdff2ff,
      map: textures.iceAlbedo,
      bumpMap: textures.iceBump,
      bumpScale: 0.035,
      roughness: 0.24,
      metalness: 0.18,
      vertexColors: true,
    });
    const glacierCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x9bdcff,
      emissive: 0x164c78,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.35,
    });
    const crimsonIceMat = new THREE.MeshStandardMaterial({
      color: 0x9c2038,
      emissive: 0x5c0c1e,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.3,
    });
    disposables.push(iceTerrainMat, glacierCrystalMat, crimsonIceMat);
    g.add(buildTerrainMesh(1, iceTerrainMat));

    // Mirror-slick sunken central ice lake disc (-0.21m) + blood-ice rune inlay
    const lakeGeo = new THREE.CircleGeometry(10.0, 48);
    lakeGeo.rotateX(-Math.PI / 2);
    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0x76b8e0,
      map: textures.iceAlbedo,
      roughness: 0.07,
      metalness: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
    lakeMesh.position.y = -0.21;
    lakeMesh.receiveShadow = true;
    g.add(lakeMesh);

    const bloodRingGeo = new THREE.RingGeometry(7.2, 7.65, 48);
    bloodRingGeo.rotateX(-Math.PI / 2);
    const bloodRing = new THREE.Mesh(bloodRingGeo, crimsonIceMat);
    bloodRing.position.y = -0.195;
    g.add(bloodRing);

    const frostRimGeo = new THREE.TorusGeometry(ARENA_RADIUS + 0.5, 0.55, 7, 48);
    frostRimGeo.rotateX(Math.PI / 2);
    const frostRim = new THREE.Mesh(frostRimGeo, glacierCrystalMat);
    frostRim.position.y = getChapterGroundHeight(1, ARENA_RADIUS, 0) + 0.08;
    g.add(frostRim);
    disposables.push(lakeGeo, lakeMat, bloodRingGeo, frostRimGeo);

    // Composite jagged ice spire clusters at CHAPTER_OBSTACLES[1]
    const mainSpireGeo = new THREE.ConeGeometry(1.15, 6.4, 6);
    const sideSpireGeo = new THREE.ConeGeometry(0.65, 3.8, 5);
    const plinthGeo = new THREE.CylinderGeometry(1.25, 1.45, 0.7, 6);
    disposables.push(mainSpireGeo, sideSpireGeo, plinthGeo);

    getChapterObstacles(1).forEach((obs, idx) => {
      const gy = getChapterGroundHeight(1, obs.x, obs.z);
      const cluster = new THREE.Group();
      cluster.position.set(obs.x, gy, obs.z);
      cluster.rotation.y = idx * 1.1;

      const plinth = new THREE.Mesh(plinthGeo, darkStoneMat);
      plinth.position.y = 0.25;
      plinth.receiveShadow = true;
      cluster.add(plinth);

      const core = new THREE.Mesh(mainSpireGeo, glacierCrystalMat);
      core.scale.y = obs.height / 6.4;
      core.position.y = obs.height * 0.48;
      core.castShadow = true;
      cluster.add(core);

      for (let s = 0; s < 3; s++) {
        const a = (s / 3) * Math.PI * 2 + 0.4;
        const shard = new THREE.Mesh(sideSpireGeo, s === 0 ? crimsonIceMat : glacierCrystalMat);
        shard.position.set(Math.cos(a) * 0.68, 1.6, Math.sin(a) * 0.68);
        shard.rotation.set(Math.sin(a) * 0.24, a, -Math.cos(a) * 0.24);
        shard.castShadow = true;
        cluster.add(shard);
      }
      g.add(cluster);
    });

    // Twin Frozen Crypt Obelisk Gate at North
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, getChapterGroundHeight(1, 0, -24.2), -24.2);
    const obeliskGeo = new THREE.CylinderGeometry(0.7, 1.65, 12.2, 6);
    const shardL = new THREE.Mesh(obeliskGeo, glacierCrystalMat);
    shardL.position.set(-5.0, 5.8, 0);
    shardL.rotation.z = 0.08;
    const shardR = new THREE.Mesh(obeliskGeo, glacierCrystalMat);
    shardR.position.set(5.0, 5.8, 0);
    shardR.rotation.z = -0.08;
    const crownGeo = new THREE.OctahedronGeometry(1.6, 0);
    const crown = new THREE.Mesh(crownGeo, crimsonIceMat);
    crown.position.set(0, 11.4, 0);
    gateGroup.add(shardL, shardR, crown);
    g.add(gateGroup);
    disposables.push(obeliskGeo, crownGeo);

    // Perimeter glacier peaks
    const peakCount = 42;
    const peakGeo = new THREE.ConeGeometry(3.2, 13.5, 6);
    const peakInst = new THREE.InstancedMesh(peakGeo, glacierCrystalMat, peakCount);
    for (let i = 0; i < peakCount; i++) {
      const a = (i / peakCount) * Math.PI * 2 + (i % 3) * 0.06;
      const dist = 32 + (i % 4) * 6.5;
      const rx = Math.cos(a) * dist;
      const rz = Math.sin(a) * dist;
      const hs = 0.78 + ((i * 29) % 9) * 0.14;
      const ws = 0.85 + ((i * 17) % 6) * 0.16;
      dummy.position.set(rx, getChapterGroundHeight(1, rx, rz) + 2.8 * hs, rz);
      dummy.rotation.set(((i % 3) - 1) * 0.12, a * 1.4, ((i % 2) - 0.5) * 0.12);
      dummy.scale.set(ws, hs, ws);
      dummy.updateMatrix();
      peakInst.setMatrixAt(i, dummy.matrix);
    }
    peakInst.instanceMatrix.needsUpdate = true;
    peakInst.computeBoundingSphere();
    g.add(peakInst);
    disposables.push(peakGeo);
  }

  // =========================================================================
  // MAP 3 (Chapter 2): Lò Rèn Hỗn Mang (Elevated Forge Terrace + Molten Lava Moat)
  // =========================================================================
  {
    const g = chapterGroups[2];
    const lavaTerrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.lavaBasaltAlbedo,
      emissiveMap: textures.lavaEmissive,
      emissive: 0xff4510,
      emissiveIntensity: 0.95,
      roughness: 0.85,
      metalness: 0.15,
      vertexColors: true,
    });
    const moltenMagmaMat = new THREE.MeshStandardMaterial({
      color: 0xff5a14,
      emissive: 0xff3b08,
      emissiveIntensity: 1.85,
      roughness: 0.25,
      metalness: 0.1,
    });
    const ironForgeMat = new THREE.MeshStandardMaterial({
      color: 0x2b2324,
      bumpMap: textures.metalBump,
      bumpScale: 0.05,
      roughness: 0.52,
      metalness: 0.72,
    });
    disposables.push(lavaTerrainMat, moltenMagmaMat, ironForgeMat);
    g.add(buildTerrainMesh(2, lavaTerrainMat));

    // Elevated central octagonal anvil terrace rim
    const anvilTrimGeo = new THREE.TorusGeometry(7.2, 0.22, 6, 8);
    anvilTrimGeo.rotateX(Math.PI / 2);
    anvilTrimGeo.rotateY(Math.PI / 8);
    const anvilTrim = new THREE.Mesh(anvilTrimGeo, bronzeMat);
    anvilTrim.position.y = getChapterGroundHeight(2, 0, 0) + 0.03;
    g.add(anvilTrim);

    // Molten magma moat ring inside outer sunken trench (13.2..24.4) underneath 4 stone bridges
    const moatGeo = new THREE.RingGeometry(13.2, 24.4, 48);
    moatGeo.rotateX(-Math.PI / 2);
    const moatMesh = new THREE.Mesh(moatGeo, moltenMagmaMat);
    moatMesh.position.y = -0.17;
    g.add(moatMesh);

    const bridgeGeo = new THREE.BoxGeometry(4.8, 0.34, 12.4);
    const bridgeOffsets: Array<[number, number, number]> = [
      [0, -18.8, 0],
      [0, 18.8, 0],
      [-18.8, 0, Math.PI / 2],
      [18.8, 0, Math.PI / 2],
    ];
    for (const [bx, bz, rotY] of bridgeOffsets) {
      const bridge = new THREE.Mesh(bridgeGeo, ironForgeMat);
      bridge.position.set(bx, -0.06, bz);
      bridge.rotation.y = rotY;
      bridge.receiveShadow = true;
      g.add(bridge);
    }
    disposables.push(anvilTrimGeo, moatGeo, bridgeGeo);

    // Heavy iron forge columns with glowing ember grates at CHAPTER_OBSTACLES[2]
    const colBaseGeo = new THREE.BoxGeometry(2.3, 1.0, 2.3);
    const colShaftGeo = new THREE.BoxGeometry(1.8, 7.2, 1.8);
    const colGrateGeo = new THREE.BoxGeometry(1.94, 0.65, 1.94);
    disposables.push(colBaseGeo, colShaftGeo, colGrateGeo);

    getChapterObstacles(2).forEach((obs) => {
      const gy = getChapterGroundHeight(2, obs.x, obs.z);
      const colGroup = new THREE.Group();
      colGroup.position.set(obs.x, gy, obs.z);

      const base = new THREE.Mesh(colBaseGeo, ironForgeMat);
      base.position.y = 0.45;
      base.castShadow = true;
      base.receiveShadow = true;
      colGroup.add(base);

      const shaft = new THREE.Mesh(colShaftGeo, ironForgeMat);
      shaft.scale.y = obs.height / 7.8;
      shaft.position.y = 0.9 + obs.height * 0.46;
      shaft.castShadow = true;
      colGroup.add(shaft);

      const grateLow = new THREE.Mesh(colGrateGeo, moltenMagmaMat);
      grateLow.position.y = 2.4;
      colGroup.add(grateLow);

      const grateTop = new THREE.Mesh(colGrateGeo, moltenMagmaMat);
      grateTop.position.y = Math.min(obs.height - 0.6, 5.8);
      colGroup.add(grateTop);

      g.add(colGroup);
    });

    // Monumental Forge Crucible Arch at North
    const forgeGate = new THREE.Group();
    forgeGate.position.set(0, getChapterGroundHeight(2, 0, -24.2), -24.2);
    const fColGeo = new THREE.BoxGeometry(2.6, 12.0, 2.6);
    const fBeamGeo = new THREE.BoxGeometry(14.5, 2.4, 2.8);
    const fCoreGeo = new THREE.OctahedronGeometry(1.8, 0);
    const fL = new THREE.Mesh(fColGeo, ironForgeMat);
    fL.position.set(-5.4, 6.0, 0);
    const fR = new THREE.Mesh(fColGeo, ironForgeMat);
    fR.position.set(5.4, 6.0, 0);
    const fTop = new THREE.Mesh(fBeamGeo, ironForgeMat);
    fTop.position.set(0, 12.0, 0);
    const fOrb = new THREE.Mesh(fCoreGeo, moltenMagmaMat);
    fOrb.position.set(0, 14.4, 0);
    forgeGate.add(fL, fR, fTop, fOrb);
    g.add(forgeGate);
    disposables.push(fColGeo, fBeamGeo, fCoreGeo);

    // Outer Volcanic Cinder Cones
    const coneCount = 40;
    const coneGeo = new THREE.ConeGeometry(3.4, 12.5, 7);
    const coneInst = new THREE.InstancedMesh(coneGeo, ironForgeMat, coneCount);
    for (let i = 0; i < coneCount; i++) {
      const a = (i / coneCount) * Math.PI * 2 + (i % 3) * 0.07;
      const dist = 33 + (i % 5) * 6.2;
      const rx = Math.cos(a) * dist;
      const rz = Math.sin(a) * dist;
      const hs = 0.8 + ((i * 31) % 8) * 0.14;
      const ws = 0.9 + ((i * 13) % 5) * 0.18;
      dummy.position.set(rx, getChapterGroundHeight(2, rx, rz) + 2.6 * hs, rz);
      dummy.rotation.set(0, a * 1.3, 0);
      dummy.scale.set(ws, hs, ws);
      dummy.updateMatrix();
      coneInst.setMatrixAt(i, dummy.matrix);
    }
    coneInst.instanceMatrix.needsUpdate = true;
    coneInst.computeBoundingSphere();
    g.add(coneInst);
    disposables.push(coneGeo);
  }

  // =========================================================================
  // MAP 4 (Chapter 3): Rừng Rậm Cổ Thụ (Rolling Forest Hills & Ancient Grove)
  // =========================================================================
  {
    const g = chapterGroups[3];
    const jungleTerrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.jungleAlbedo,
      roughness: 0.92,
      metalness: 0.03,
      vertexColors: true,
    });
    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x3b2a1c,
      roughness: 0.94,
      metalness: 0.04,
    });
    const mossyStoneMat = new THREE.MeshStandardMaterial({
      color: 0x45593f,
      bumpMap: textures.stoneBump,
      bumpScale: 0.04,
      roughness: 0.88,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.02,
    });
    const emeraldRunesMat = new THREE.MeshStandardMaterial({
      color: 0x6dff59,
      emissive: 0x37b830,
      emissiveIntensity: 1.5,
      roughness: 0.35,
    });
    disposables.push(jungleTerrainMat, barkMat, mossyStoneMat, canopyMat, emeraldRunesMat);
    g.add(buildTerrainMesh(3, jungleTerrainMat));

    // Ancient mossy stone circle markers following terrain height
    const stoneMarkerGeo = new THREE.BoxGeometry(1.1, 0.24, 0.65);
    disposables.push(stoneMarkerGeo);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rx = Math.cos(a) * 8.2;
      const rz = Math.sin(a) * 8.2;
      const slab = new THREE.Mesh(stoneMarkerGeo, mossyStoneMat);
      slab.position.set(rx, getChapterGroundHeight(3, rx, rz) + 0.06, rz);
      slab.rotation.y = -a;
      slab.receiveShadow = true;
      g.add(slab);
    }

    // Ancient Clearing Trees at CHAPTER_OBSTACLES[3]
    const treeBaseGeo = new THREE.CylinderGeometry(0.95, 1.42, 1.6, 8);
    const treeTrunkGeo = new THREE.CylinderGeometry(0.68, 0.96, 8.6, 8);
    const crownLowGeo = new THREE.ConeGeometry(3.4, 4.2, 8);
    const crownTopGeo = new THREE.ConeGeometry(2.4, 3.6, 8);
    const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x265c29, roughness: 0.86 });
    const vineRingGeo = new THREE.TorusGeometry(0.92, 0.1, 6, 12);
    vineRingGeo.rotateX(Math.PI / 2);
    disposables.push(treeBaseGeo, treeTrunkGeo, crownLowGeo, crownTopGeo, leafGreenMat, vineRingGeo);

    getChapterObstacles(3).forEach((obs, idx) => {
      const gy = getChapterGroundHeight(3, obs.x, obs.z);
      const tGroup = new THREE.Group();
      tGroup.position.set(obs.x, gy, obs.z);

      const roots = new THREE.Mesh(treeBaseGeo, barkMat);
      roots.position.y = 0.65;
      roots.castShadow = true;
      roots.receiveShadow = true;
      tGroup.add(roots);

      const trunk = new THREE.Mesh(treeTrunkGeo, barkMat);
      trunk.scale.y = obs.height / 9.4;
      trunk.position.y = obs.height * 0.45;
      trunk.castShadow = true;
      tGroup.add(trunk);

      const glowVine = new THREE.Mesh(vineRingGeo, emeraldRunesMat);
      glowVine.position.y = 2.6;
      glowVine.rotation.z = idx % 2 === 0 ? 0.2 : -0.2;
      tGroup.add(glowVine);

      const cLow = new THREE.Mesh(crownLowGeo, leafGreenMat);
      cLow.position.y = obs.height - 0.6;
      cLow.castShadow = true;
      tGroup.add(cLow);

      const cTop = new THREE.Mesh(crownTopGeo, leafGreenMat);
      cTop.position.y = obs.height + 1.8;
      tGroup.add(cTop);

      g.add(tGroup);
    });

    // Overgrown Forest Shrine Gate at North
    const shrineGate = new THREE.Group();
    shrineGate.position.set(0, getChapterGroundHeight(3, 0, -24.2), -24.2);
    const sPilGeo = new THREE.BoxGeometry(2.0, 10.6, 2.0);
    const sLintGeo = new THREE.BoxGeometry(12.2, 1.8, 2.4);
    const sL = new THREE.Mesh(sPilGeo, mossyStoneMat);
    sL.position.set(-4.8, 5.2, 0);
    const sR = new THREE.Mesh(sPilGeo, mossyStoneMat);
    sR.position.set(4.8, 5.2, 0);
    const sT = new THREE.Mesh(sLintGeo, mossyStoneMat);
    sT.position.set(0, 10.6, 0);
    const sRune = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), emeraldRunesMat);
    sRune.position.set(0, 12.6, 0);
    shrineGate.add(sL, sR, sT, sRune);
    g.add(shrineGate);
    disposables.push(sPilGeo, sLintGeo);

    // Dense Outer Ancient Forest Canopy (InstancedMesh)
    const treeCount = 34;
    const trunkGeo = new THREE.CylinderGeometry(0.46, 0.72, 10.5, 7);
    const canopyLowerGeo = new THREE.ConeGeometry(3.6, 5.2, 8);
    const canopyUpperGeo = new THREE.ConeGeometry(2.6, 4.4, 8);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, treeCount);
    const canopyLowerInst = new THREE.InstancedMesh(canopyLowerGeo, canopyMat, treeCount);
    const canopyUpperInst = new THREE.InstancedMesh(canopyUpperGeo, canopyMat, treeCount);
    const fCol = new THREE.Color();
    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2 + (i % 3) * 0.08;
      const dist = 28.5 + (i % 4) * 5.8;
      const tx = Math.cos(a) * dist;
      const tz = Math.sin(a) * dist;
      const baseH = getChapterGroundHeight(3, tx, tz) - 0.15;
      const s = 0.85 + ((i * 23) % 10) * 0.032;

      dummy.position.set(tx, baseH + 5.1 * s, tz);
      dummy.rotation.set(((i % 3) - 1) * 0.04, a * 1.4, ((i % 2) - 0.5) * 0.04);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, baseH + 9.2 * s, tz);
      dummy.rotation.set(0, a * 1.9, 0);
      dummy.scale.set(s * 1.08, s, s * 1.08);
      dummy.updateMatrix();
      canopyLowerInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, baseH + 11.9 * s, tz);
      dummy.rotation.set(0, a * 2.5 + 0.5, 0);
      dummy.scale.set(s * 1.02, s * 1.05, s * 1.02);
      dummy.updateMatrix();
      canopyUpperInst.setMatrixAt(i, dummy.matrix);

      const shade = 0.85 + ((i * 17) % 7) * 0.05;
      fCol.setRGB(0.14 * shade, 0.36 * shade, 0.16 * shade);
      canopyLowerInst.setColorAt(i, fCol);
      fCol.setRGB(0.19 * shade, 0.46 * shade, 0.20 * shade);
      canopyUpperInst.setColorAt(i, fCol);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyLowerInst.instanceMatrix.needsUpdate = true;
    canopyUpperInst.instanceMatrix.needsUpdate = true;
    if (canopyLowerInst.instanceColor) canopyLowerInst.instanceColor.needsUpdate = true;
    if (canopyUpperInst.instanceColor) canopyUpperInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyLowerInst.computeBoundingSphere();
    canopyUpperInst.computeBoundingSphere();
    g.add(trunkInst, canopyLowerInst, canopyUpperInst);
    disposables.push(trunkGeo, canopyLowerGeo, canopyUpperGeo);

    // Ground fern & underbrush clusters for organic jungle floor depth
    const fernCount = 36;
    const fernGeo = new THREE.DodecahedronGeometry(0.65, 0);
    const fernMat = new THREE.MeshStandardMaterial({
      color: 0x2a692c,
      roughness: 0.88,
      metalness: 0.02,
    });
    const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
    for (let i = 0; i < fernCount; i++) {
      const a = (i / fernCount) * Math.PI * 2 + (i % 5) * 0.07;
      const dist = 17.5 + (i % 4) * 2.8;
      const fx = Math.cos(a) * dist;
      const fz = Math.sin(a) * dist;
      const fs = 0.75 + ((i * 19) % 7) * 0.11;
      dummy.position.set(fx, getChapterGroundHeight(3, fx, fz) + 0.22 * fs, fz);
      dummy.rotation.set(0, a * 1.9, 0);
      dummy.scale.set(fs * 1.25, fs * 0.62, fs * 1.25);
      dummy.updateMatrix();
      fernInst.setMatrixAt(i, dummy.matrix);
    }
    fernInst.instanceMatrix.needsUpdate = true;
    fernInst.computeBoundingSphere();
    g.add(fernInst);
    disposables.push(fernGeo, fernMat);
  }

  // =========================================================================
  // MAP 5 (Chapter 4): Đầm Lầy Tội Lỗi (Submerged Toxic Bog & Mangrove Islands)
  // =========================================================================
  {
    const g = chapterGroups[4];
    const swampTerrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.swampMudAlbedo,
      roughness: 0.88,
      metalness: 0.06,
      vertexColors: true,
    });
    const swampWaterMat = new THREE.MeshStandardMaterial({
      color: 0x163822,
      emissive: 0x1d592c,
      emissiveIntensity: 0.62,
      roughness: 0.12,
      metalness: 0.34,
      transparent: true,
      opacity: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const swampWoodMat = new THREE.MeshStandardMaterial({
      color: 0x2c241b,
      roughness: 0.94,
      metalness: 0.03,
    });
    const bogLanternMat = new THREE.MeshStandardMaterial({
      color: 0x7eff5e,
      emissive: 0x4de639,
      emissiveIntensity: 2.2,
      roughness: 0.25,
    });
    disposables.push(swampTerrainMat, swampWaterMat, swampWoodMat, bogLanternMat);
    g.add(buildTerrainMesh(4, swampTerrainMat));

    // Submerged murky bog water plane at y = -0.04m: mud islands (+0.18..+0.42m) protrude organically above water!
    const waterPlaneGeo = new THREE.CircleGeometry(30.5, 48);
    waterPlaneGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterPlaneGeo, swampWaterMat);
    waterMesh.position.y = -0.04;
    waterMesh.receiveShadow = true;
    g.add(waterMesh);
    disposables.push(waterPlaneGeo);

    // Gnarled mangrove root totems with glowing bog lanterns at CHAPTER_OBSTACLES[4]
    const totemTrunkGeo = new THREE.CylinderGeometry(0.45, 0.88, 6.2, 7);
    const rootLegGeo = new THREE.CylinderGeometry(0.16, 0.34, 2.2, 6);
    const lanternGeo = new THREE.OctahedronGeometry(0.32, 0);
    disposables.push(totemTrunkGeo, rootLegGeo, lanternGeo);

    getChapterObstacles(4).forEach((obs, idx) => {
      const gy = getChapterGroundHeight(4, obs.x, obs.z);
      const tGroup = new THREE.Group();
      tGroup.position.set(obs.x, gy, obs.z);
      tGroup.rotation.y = idx * 0.9;

      const mainTrunk = new THREE.Mesh(totemTrunkGeo, swampWoodMat);
      mainTrunk.scale.y = obs.height / 6.0;
      mainTrunk.position.y = obs.height * 0.46;
      mainTrunk.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.08;
      mainTrunk.castShadow = true;
      tGroup.add(mainTrunk);

      for (let r = 0; r < 4; r++) {
        const ra = (r / 4) * Math.PI * 2;
        const root = new THREE.Mesh(rootLegGeo, swampWoodMat);
        root.position.set(Math.cos(ra) * 0.65, 0.72, Math.sin(ra) * 0.65);
        root.rotation.set(Math.sin(ra) * 0.45, ra, -Math.cos(ra) * 0.45);
        tGroup.add(root);
      }

      const lantern = new THREE.Mesh(lanternGeo, bogLanternMat);
      lantern.position.set(0.55, Math.min(obs.height - 0.8, 3.6), 0);
      tGroup.add(lantern);

      g.add(tGroup);
    });

    // Rotting Wooden Pier & Skull Totem Gate at North
    const pierGate = new THREE.Group();
    pierGate.position.set(0, getChapterGroundHeight(4, 0, -24.2), -24.2);
    const pPostGeo = new THREE.CylinderGeometry(0.55, 0.82, 10.4, 7);
    const pCrossGeo = new THREE.BoxGeometry(11.8, 1.1, 1.1);
    const pL = new THREE.Mesh(pPostGeo, swampWoodMat);
    pL.position.set(-4.6, 5.0, 0);
    pL.rotation.z = -0.06;
    const pR = new THREE.Mesh(pPostGeo, swampWoodMat);
    pR.position.set(4.6, 5.0, 0);
    pR.rotation.z = 0.06;
    const pTop = new THREE.Mesh(pCrossGeo, swampWoodMat);
    pTop.position.set(0, 9.6, 0);
    const pBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), bogLanternMat);
    pBeacon.position.set(0, 11.4, 0);
    pierGate.add(pL, pR, pTop, pBeacon);
    g.add(pierGate);
    disposables.push(pPostGeo, pCrossGeo);

    // Dead Leaning Mangroves & Swamp Canopy around perimeter
    const deadTreeCount = 30;
    const deadTrunkGeo = new THREE.CylinderGeometry(0.24, 0.66, 9.4, 7);
    const deadCanopyGeo = new THREE.DodecahedronGeometry(2.4, 1);
    const deadCanopyMat = new THREE.MeshStandardMaterial({
      color: 0x233b27,
      roughness: 0.9,
      metalness: 0.02,
    });
    const deadTrunkInst = new THREE.InstancedMesh(deadTrunkGeo, swampWoodMat, deadTreeCount);
    const deadCanopyInst = new THREE.InstancedMesh(deadCanopyGeo, deadCanopyMat, deadTreeCount);
    for (let i = 0; i < deadTreeCount; i++) {
      const a = (i / deadTreeCount) * Math.PI * 2 + (i % 3) * 0.1;
      const dist = 28.0 + (i % 4) * 5.6;
      const tx = Math.cos(a) * dist;
      const tz = Math.sin(a) * dist;
      const baseH = getChapterGroundHeight(4, tx, tz) - 0.15;
      const s = 0.85 + ((i * 29) % 10) * 0.036;
      const leanX = ((i % 3) - 1) * 0.14;
      const leanZ = ((i % 2) - 0.5) * 0.16;

      dummy.position.set(tx, baseH + 4.4 * s, tz);
      dummy.rotation.set(leanX, a * 1.5, leanZ);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      deadTrunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + leanZ * 1.2, baseH + 8.6 * s, tz + leanX * 1.2);
      dummy.rotation.set(0, a * 2.1, 0);
      dummy.scale.set(s * 1.35, s * 0.58, s * 1.22);
      dummy.updateMatrix();
      deadCanopyInst.setMatrixAt(i, dummy.matrix);
    }
    deadTrunkInst.instanceMatrix.needsUpdate = true;
    deadCanopyInst.instanceMatrix.needsUpdate = true;
    deadTrunkInst.computeBoundingSphere();
    deadCanopyInst.computeBoundingSphere();
    g.add(deadTrunkInst, deadCanopyInst);
    disposables.push(deadTrunkGeo, deadCanopyGeo, deadCanopyMat);
  }

  // =========================================================================
  // BOSS ARENAS & INTERACTIVE CUTSCENE PROPS (bossGroups[0..4])
  // =========================================================================

  // --- BOSS 1 (Chapter 0): Interior Gothic Castle Hall + Royal Throne ---
  {
    const bg = bossGroups[0];
    const castleFloorMat = new THREE.MeshStandardMaterial({
      color: 0x7a727c,
      map: textures.stoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.055,
      roughness: 0.68,
      metalness: 0.16,
      vertexColors: true,
    });
    const carpetMat = new THREE.MeshStandardMaterial({
      color: 0x6b121c,
      roughness: 0.85,
      metalness: 0.05,
    });
    const stainedGlassMat = new THREE.MeshStandardMaterial({
      color: 0xff8c38,
      emissive: 0xc94218,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    });
    disposables.push(castleFloorMat, carpetMat, stainedGlassMat);

    bg.add(buildTerrainMesh(0, castleFloorMat, true));

    // Royal Crimson Carpet Runner leading up to Throne
    const carpetGeo = new THREE.BoxGeometry(4.0, 0.04, 28.0);
    const carpet = new THREE.Mesh(carpetGeo, carpetMat);
    carpet.position.set(0, 0.03, 3.5);
    carpet.receiveShadow = true;
    bg.add(carpet);

    const trimGeo = new THREE.BoxGeometry(0.18, 0.05, 28.0);
    const trimL = new THREE.Mesh(trimGeo, bronzeMat);
    trimL.position.set(-2.05, 0.035, 3.5);
    const trimR = new THREE.Mesh(trimGeo, bronzeMat);
    trimR.position.set(2.05, 0.035, 3.5);
    bg.add(trimL, trimR);
    disposables.push(carpetGeo, trimGeo);

    // Enclosing octagonal stone fortress walls + gothic windows + wall torches + ceiling ribs
    const wallCount = 12;
    const wallR = 26.8;
    const wallSegGeo = new THREE.BoxGeometry(15.2, 16.5, 1.8);
    const windowGeo = new THREE.BoxGeometry(2.2, 6.4, 0.45);
    const bannerGeo = new THREE.PlaneGeometry(1.8, 5.4);
    const wallTorchGeo = new THREE.SphereGeometry(0.28, 8, 6);
    disposables.push(wallSegGeo, windowGeo, bannerGeo, wallTorchGeo);

    for (let i = 0; i < wallCount; i++) {
      const a = (i / wallCount) * Math.PI * 2;
      const wx = Math.sin(a) * wallR;
      const wz = Math.cos(a) * wallR;
      const wall = new THREE.Mesh(wallSegGeo, darkStoneMat);
      wall.position.set(wx, 8.0, wz);
      wall.rotation.y = a;
      wall.receiveShadow = true;
      bg.add(wall);

      const win = new THREE.Mesh(windowGeo, stainedGlassMat);
      win.position.set(Math.sin(a) * (wallR - 0.85), 7.8, Math.cos(a) * (wallR - 0.85));
      win.rotation.y = a;
      bg.add(win);

      if (i % 2 === 0) {
        const banner = new THREE.Mesh(bannerGeo, carpetMat);
        banner.position.set(Math.sin(a) * (wallR - 1.15), 5.0, Math.cos(a) * (wallR - 1.15));
        banner.rotation.y = a + Math.PI;
        bg.add(banner);
      }

      const torch = new THREE.Mesh(wallTorchGeo, emberMat);
      torch.position.set(Math.sin(a) * (wallR - 1.35), 4.2, Math.cos(a) * (wallR - 1.35));
      bg.add(torch);
    }

    // Overhead Gothic Ceiling Rib Arches
    const beamGeo = new THREE.BoxGeometry(54, 1.4, 1.6);
    const beamZPositions = [-16, -6, 4, 14];
    for (const bz of beamZPositions) {
      const beam = new THREE.Mesh(beamGeo, darkStoneMat);
      beam.position.set(0, 14.2, bz);
      bg.add(beam);
    }
    disposables.push(beamGeo);

    // Side Castle Pillars matching getChapterObstacles(0, true)
    const cpBaseGeo = new THREE.CylinderGeometry(1.15, 1.32, 1.0, 8);
    const cpShaftGeo = new THREE.CylinderGeometry(0.88, 0.96, 12.8, 8);
    disposables.push(cpBaseGeo, cpShaftGeo);
    for (const obs of getChapterObstacles(0, true)) {
      const pg = new THREE.Group();
      pg.position.set(obs.x, getChapterGroundHeight(0, obs.x, obs.z, true), obs.z);
      const b = new THREE.Mesh(cpBaseGeo, darkStoneMat);
      b.position.y = 0.5;
      b.castShadow = true;
      const sh = new THREE.Mesh(cpShaftGeo, carvedStoneMat);
      sh.position.y = 7.4;
      sh.castShadow = true;
      const torchCup = new THREE.Mesh(wallTorchGeo, emberMat);
      torchCup.position.set(obs.x < 0 ? 0.95 : -0.95, 3.8, 0);
      pg.add(b, sh, torchCup);
      bg.add(pg);
    }

    // Grand Royal Throne at (0, daisY, -15.5) facing +Z
    const throneY = getChapterGroundHeight(0, 0, -15.5, true);
    const throne = new THREE.Group();
    throne.position.set(0, throneY, -15.5);

    const daisStep = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.35, 5.2), darkStoneMat);
    daisStep.position.set(0, 0.12, 0.4);
    daisStep.receiveShadow = true;
    const seatBlock = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.12, 1.9), carvedStoneMat);
    seatBlock.position.set(0, 0.65, -0.15);
    seatBlock.castShadow = true;
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 1.55), carpetMat);
    cushion.position.set(0, 1.24, -0.05);
    const backSlab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.4, 0.55), darkStoneMat);
    backSlab.position.set(0, 2.55, -0.95);
    backSlab.castShadow = true;
    const backCrest = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.0, 4), bronzeMat);
    backCrest.rotation.y = Math.PI / 4;
    backCrest.position.set(0, 5.4, -0.95);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 1.85), bronzeMat);
    armL.position.set(1.25, 1.38, -0.1);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 1.85), bronzeMat);
    armR.position.set(-1.25, 1.38, -0.1);
    // Footrest block on boss's right (-X) side for Malakor's propped foot!
    const footProp = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.68, 0.95), carvedStoneMat);
    footProp.position.set(-0.55, 0.58, 0.92);
    // Flanking Royal Throne Torches on Dais
    const brazierColGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.55, 8);
    const brazierFlameGeo = new THREE.OctahedronGeometry(0.28, 0);
    for (const bx of [-2.45, 2.45]) {
      const stand = new THREE.Mesh(brazierColGeo, bronzeMat);
      stand.position.set(bx, 0.98, 1.15);
      const flame = new THREE.Mesh(brazierFlameGeo, emberMat);
      flame.position.set(bx, 1.95, 1.15);
      throne.add(stand, flame);
    }
    disposables.push(brazierColGeo, brazierFlameGeo);
    throne.add(daisStep, seatBlock, cushion, backSlab, backCrest, armL, armR, footProp);
    bg.add(throne);
  }

  // --- BOSS 2 (Chapter 1): Massive Ice Prison Block + Crack Plates + 100 Ice Shards ---
  const icePrisonY = getChapterGroundHeight(1, 0, -11.5, true);
  const icePrisonGroup = new THREE.Group();
  icePrisonGroup.position.set(0, icePrisonY, -11.5);
  const iceBlockMat = new THREE.MeshStandardMaterial({
    color: 0xa6e4ff,
    emissive: 0x165e94,
    emissiveIntensity: 0.72,
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const iceCrackMat = new THREE.MeshStandardMaterial({
    color: 0xe6fbff,
    emissive: 0x3bd8ff,
    emissiveIntensity: 0.2,
    roughness: 0.15,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  const iceBlockGeo = new THREE.CylinderGeometry(1.85, 2.28, 4.5, 7);
  const iceBlockMesh = new THREE.Mesh(iceBlockGeo, iceBlockMat);
  iceBlockMesh.position.y = 2.18;
  icePrisonGroup.add(iceBlockMesh);

  const iceCrackMeshes: THREE.Mesh[] = [];
  const crackGeo = new THREE.PlaneGeometry(0.22, 3.6);
  for (let c = 0; c < 10; c++) {
    const a = (c / 10) * Math.PI * 2;
    const cm = new THREE.Mesh(crackGeo, iceCrackMat);
    cm.position.set(Math.sin(a) * 1.98, 2.15, Math.cos(a) * 1.98);
    cm.rotation.set(0, a, ((c % 3) - 1) * 0.42);
    icePrisonGroup.add(cm);
    iceCrackMeshes.push(cm);
  }
  bossGroups[1].add(icePrisonGroup);

  // 100 Flying Ice Shards InstancedMesh
  const shardGeo = new THREE.ConeGeometry(0.18, 0.72, 4);
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0xbeecff,
    emissive: 0x2ca8f0,
    emissiveIntensity: 0.85,
    roughness: 0.12,
    metalness: 0.35,
  });
  const iceShardInst = new THREE.InstancedMesh(
    shardGeo,
    shardMat,
    CH2_CUTSCENE_ICE_SHARD_COUNT,
  );
  iceShardInst.visible = false;
  iceShardInst.frustumCulled = false;
  bossGroups[1].add(iceShardInst);
  disposables.push(iceBlockMat, iceCrackMat, iceBlockGeo, crackGeo, shardGeo, shardMat);

  interface IceShardState {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    spinX: number;
    spinZ: number;
    scale: number;
  }
  const iceShards: IceShardState[] = Array.from(
    { length: CH2_CUTSCENE_ICE_SHARD_COUNT },
    () => ({
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      spinX: 0,
      spinZ: 0,
      scale: 1,
    }),
  );

  // --- BOSS 3 (Chapter 2): Volcanic Island Surrounded 360° by Lethal Lava River ---
  const lavaRiverMat = new THREE.MeshStandardMaterial({
    color: 0xff3b08,
    emissive: 0xff2800,
    emissiveMap: textures.lavaEmissive,
    emissiveIntensity: 1.55,
    roughness: 0.28,
    metalness: 0.08,
  });
  {
    const bg = bossGroups[2];
    const bossLavaTerrainMat = new THREE.MeshStandardMaterial({
      color: 0xc2b2ae,
      map: textures.lavaBasaltAlbedo,
      emissiveMap: textures.lavaEmissive,
      emissive: 0xd93008,
      emissiveIntensity: 0.42,
      roughness: 0.88,
      metalness: 0.16,
      vertexColors: true,
    });
    const bossIronMat = new THREE.MeshStandardMaterial({
      color: 0x261f20,
      bumpMap: textures.metalBump,
      bumpScale: 0.05,
      roughness: 0.56,
      metalness: 0.68,
    });
    bg.add(buildTerrainMesh(2, bossLavaTerrainMat, true));

    // Lethal 360° Molten Lava River Plane surrounding the 16.5m island
    const lavaRingGeo = new THREE.RingGeometry(CH3_BOSS_LAVA_SAFE_RADIUS - 0.35, 50.0, 64);
    lavaRingGeo.rotateX(-Math.PI / 2);
    const lavaRiverMesh = new THREE.Mesh(lavaRingGeo, lavaRiverMat);
    lavaRiverMesh.position.y = -0.26;
    bg.add(lavaRiverMesh);

    // Clear jagged volcanic curb stone markers right on the island cliff edge (r = 16.5)
    const rimMarkGeo = new THREE.DodecahedronGeometry(0.62, 0);
    const rimCount = 36;
    const rimInst = new THREE.InstancedMesh(rimMarkGeo, bossIronMat, rimCount);
    for (let i = 0; i < rimCount; i++) {
      const a = (i / rimCount) * Math.PI * 2;
      const rx = Math.cos(a) * (CH3_BOSS_LAVA_SAFE_RADIUS - 0.1);
      const rz = Math.sin(a) * (CH3_BOSS_LAVA_SAFE_RADIUS - 0.1);
      dummy.position.set(rx, getChapterGroundHeight(2, rx, rz, true) + 0.08, rz);
      dummy.rotation.set(0, a * 1.7, 0);
      dummy.scale.set(1.3, 0.42, 0.9);
      dummy.updateMatrix();
      rimInst.setMatrixAt(i, dummy.matrix);
    }
    rimInst.instanceMatrix.needsUpdate = true;
    bg.add(rimInst);

    // Outer Volcano Cinder Cliffs framing the lava river
    const outerConeGeo = new THREE.ConeGeometry(3.8, 13.5, 6);
    const outerConeCount = 34;
    const outerCones = new THREE.InstancedMesh(outerConeGeo, bossIronMat, outerConeCount);
    for (let i = 0; i < outerConeCount; i++) {
      const a = (i / outerConeCount) * Math.PI * 2;
      const dist = 34.5 + (i % 4) * 5.2;
      const rx = Math.cos(a) * dist;
      const rz = Math.sin(a) * dist;
      const hs = 0.85 + ((i * 23) % 7) * 0.16;
      dummy.position.set(rx, 2.5 * hs, rz);
      dummy.rotation.set(0, a * 1.3, 0);
      dummy.scale.set(1.1, hs, 1.1);
      dummy.updateMatrix();
      outerCones.setMatrixAt(i, dummy.matrix);
    }
    outerCones.instanceMatrix.needsUpdate = true;
    bg.add(outerCones);
    disposables.push(bossLavaTerrainMat, bossIronMat, lavaRiverMat, lavaRingGeo, rimMarkGeo, outerConeGeo);
  }

  // --- BOSS 4 (Chapter 3): Dense Forest Ambush Bush + Cutscene Arrow ---
  const bushGroup = new THREE.Group();
  const bushY = getChapterGroundHeight(3, 0, -12.6, true);
  bushGroup.position.set(0, bushY, -12.6);
  const bushLeftHalf = new THREE.Group();
  const bushRightHalf = new THREE.Group();
  const bushLeafMat = new THREE.MeshStandardMaterial({ color: 0x1d4f22, roughness: 0.9 });
  const bushHighlightMat = new THREE.MeshStandardMaterial({
    color: 0x3c7d32,
    emissive: 0x164218,
    emissiveIntensity: 0.45,
    roughness: 0.85,
  });
  const bushClumpGeo = new THREE.DodecahedronGeometry(1.15, 1);
  for (let i = 0; i < 6; i++) {
    const isLeft = i < 3;
    const sub = isLeft ? bushLeftHalf : bushRightHalf;
    const idx = i % 3;
    const clump = new THREE.Mesh(bushClumpGeo, idx === 1 ? bushHighlightMat : bushLeafMat);
    clump.position.set((isLeft ? -0.95 : 0.95) + (idx - 1) * 0.35, 1.05 + idx * 0.42, (idx % 2) * 0.55);
    clump.scale.set(1.25, 0.95, 1.15);
    clump.castShadow = true;
    sub.add(clump);
  }
  bushGroup.add(bushLeftHalf, bushRightHalf);
  bossGroups[3].add(bushGroup);

  // Flying Cutscene Arrow shooting from Bush
  const csArrowGroup = new THREE.Group();
  const csArrowShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 1.35, 6),
    new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.8 }),
  );
  csArrowShaft.rotation.x = Math.PI / 2;
  const csArrowTipMat = new THREE.MeshStandardMaterial({
    color: 0xaaff44,
    emissive: 0x6dff24,
    emissiveIntensity: 2.5,
  });
  const csArrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), csArrowTipMat);
  csArrowTip.rotation.x = Math.PI / 2;
  csArrowTip.position.z = 0.78;
  csArrowGroup.add(csArrowShaft, csArrowTip);
  csArrowGroup.visible = false;
  bossGroups[3].add(csArrowGroup);
  disposables.push(bushLeafMat, bushHighlightMat, bushClumpGeo, csArrowTipMat);

  // --- BOSS 5 (Chapter 4): Large Swamp Lake + Ripple Splash Rings ---
  const lakeCenterZ = -11.6;
  const lakeBaseY = getChapterGroundHeight(4, 0, lakeCenterZ, true);
  const swampLakeGroup = new THREE.Group();
  swampLakeGroup.position.set(0, Math.max(-0.02, lakeBaseY + 0.05), lakeCenterZ);
  const bossLakeMat = new THREE.MeshStandardMaterial({
    color: 0x164226,
    emissive: 0x246b34,
    emissiveIntensity: 0.88,
    roughness: 0.1,
    metalness: 0.32,
  });
  const lakeBasin = new THREE.Mesh(new THREE.CircleGeometry(6.8, 48), bossLakeMat);
  lakeBasin.rotation.x = -Math.PI / 2;
  swampLakeGroup.add(lakeBasin);

  const lakeRim = new THREE.Mesh(
    new THREE.TorusGeometry(6.85, 0.48, 7, 36),
    new THREE.MeshStandardMaterial({ color: 0x262119, roughness: 0.94 }),
  );
  lakeRim.rotation.x = Math.PI / 2;
  lakeRim.position.y = -0.04;
  swampLakeGroup.add(lakeRim);

  const lakeRippleMat = new THREE.MeshBasicMaterial({
    color: 0x9bff6b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lakeRippleGeo = new THREE.RingGeometry(0.85, 1.15, 36);
  lakeRippleGeo.rotateX(-Math.PI / 2);
  const lakeRipple1 = new THREE.Mesh(lakeRippleGeo, lakeRippleMat);
  lakeRipple1.position.y = 0.04;
  const lakeRipple2 = new THREE.Mesh(lakeRippleGeo, lakeRippleMat);
  lakeRipple2.position.y = 0.04;
  swampLakeGroup.add(lakeRipple1, lakeRipple2);
  bossGroups[4].add(swampLakeGroup);
  disposables.push(bossLakeMat, lakeRippleMat, lakeRippleGeo);

  // =========================================================================
  // MAP 6 (Chapter 5): Vùng Đất Thầm Lặng (Moonlit Flagstone Courtyard, Torii & Bamboo)
  // =========================================================================
  {
    const g = chapterGroups[5];
    const silentTerrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.silentStoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.036,
      roughness: 0.82,
      metalness: 0.14,
      vertexColors: true,
    });
    const lacquerRedMat = new THREE.MeshStandardMaterial({
      color: 0x3b1830,
      roughness: 0.52,
      metalness: 0.25,
    });
    const moonVioletGlowMat = new THREE.MeshStandardMaterial({
      color: 0xc29eff,
      emissive: 0x8d57ff,
      emissiveIntensity: 2.2,
      roughness: 0.22,
    });
    const bambooMat = new THREE.MeshStandardMaterial({
      color: 0x202736,
      roughness: 0.72,
      metalness: 0.08,
    });
    disposables.push(silentTerrainMat, lacquerRedMat, moonVioletGlowMat, bambooMat);

    g.add(buildTerrainMesh(5, silentTerrainMat));

    // Moonlit Courtyard Stone Ring (conformed to terrain elevation)
    const buildContouredRingGeo = (
      innerR: number,
      outerR: number,
      segs: number,
      yOffset: number,
      isBossArena: boolean,
    ) => {
      const geo = new THREE.RingGeometry(innerR, outerR, segs);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        pos.setY(i, getChapterGroundHeight(5, vx, vz, isBossArena) + yOffset);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      return geo;
    };

    const moonRingGeo = buildContouredRingGeo(8.2, 8.6, 64, 0.045, false);
    const moonRing = new THREE.Mesh(moonRingGeo, moonVioletGlowMat);
    g.add(moonRing);
    disposables.push(moonRingGeo);

    // Stone Torii Pillars & Moon Lanterns matching CHAPTER_OBSTACLES[5]
    const lanternPostGeo = new THREE.CylinderGeometry(0.46, 0.62, 3.6, 8);
    const lanternCapGeo = new THREE.ConeGeometry(1.15, 0.75, 4);
    const lanternCoreGeo = new THREE.OctahedronGeometry(0.32, 0);
    disposables.push(lanternPostGeo, lanternCapGeo, lanternCoreGeo);

    for (const obs of getChapterObstacles(5)) {
      const gy = getChapterGroundHeight(5, obs.x, obs.z);
      const lg = new THREE.Group();
      lg.position.set(obs.x, gy, obs.z);
      const post = new THREE.Mesh(lanternPostGeo, darkStoneMat);
      post.position.y = 1.8;
      post.castShadow = true;
      post.receiveShadow = true;
      const core = new THREE.Mesh(lanternCoreGeo, moonVioletGlowMat);
      core.position.y = 3.95;
      const cap = new THREE.Mesh(lanternCapGeo, lacquerRedMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 4.65;
      cap.castShadow = true;
      lg.add(post, core, cap);
      g.add(lg);
    }

    // North Sanctuary Torii Gate
    const toriiZ = -19.5;
    const toriiY = getChapterGroundHeight(5, 0, toriiZ);
    const torii = new THREE.Group();
    torii.position.set(0, toriiY, toriiZ);
    const tColGeo = new THREE.CylinderGeometry(0.45, 0.56, 8.2, 10);
    const tBeamTopGeo = new THREE.BoxGeometry(9.6, 0.68, 0.85);
    const tBeamSubGeo = new THREE.BoxGeometry(7.8, 0.42, 0.58);
    const tColL = new THREE.Mesh(tColGeo, lacquerRedMat);
    tColL.position.set(-3.1, 4.1, 0);
    const tColR = new THREE.Mesh(tColGeo, lacquerRedMat);
    tColR.position.set(3.1, 4.1, 0);
    const tTop = new THREE.Mesh(tBeamTopGeo, darkStoneMat);
    tTop.position.set(0, 8.35, 0);
    const tSub = new THREE.Mesh(tBeamSubGeo, lacquerRedMat);
    tSub.position.set(0, 6.85, 0);
    const tMoon = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), moonVioletGlowMat);
    tMoon.position.set(0, 7.6, 0);
    torii.add(tColL, tColR, tTop, tSub, tMoon);
    g.add(torii);
    disposables.push(tColGeo, tBeamTopGeo, tBeamSubGeo);

    // Outer Moonlit Bamboo Stalks Ring (InstancedMesh)
    const bambooCount = 64;
    const bambooGeo = new THREE.CylinderGeometry(0.16, 0.22, 11.5, 6);
    const bambooInst = new THREE.InstancedMesh(bambooGeo, bambooMat, bambooCount);
    for (let i = 0; i < bambooCount; i++) {
      const a = (i / bambooCount) * Math.PI * 2 + (i % 5) * 0.04;
      const dist = 25.5 + (i % 4) * 3.8;
      const bx = Math.cos(a) * dist;
      const bz = Math.sin(a) * dist;
      const by = getChapterGroundHeight(5, bx, bz);
      const bs = 0.8 + ((i * 19) % 7) * 0.09;
      dummy.position.set(bx, by + 5.2 * bs, bz);
      dummy.rotation.set(((i % 3) - 1) * 0.05, a, (((i + 1) % 3) - 1) * 0.05);
      dummy.scale.set(1, bs, 1);
      dummy.updateMatrix();
      bambooInst.setMatrixAt(i, dummy.matrix);
    }
    bambooInst.instanceMatrix.needsUpdate = true;
    bambooInst.computeBoundingSphere();
    g.add(bambooInst);
    disposables.push(bambooGeo);
  }

  // --- BOSS 6 (Chapter 5): Silent Land Moonlit Duel Circle ---
  {
    const bg6 = bossGroups[5];
    const bossMoonMat = new THREE.MeshStandardMaterial({
      color: 0xc29eff,
      emissive: 0x7b42f5,
      emissiveIntensity: 2.1,
      roughness: 0.25,
    });
    const duelRingGeo = new THREE.RingGeometry(10.8, 11.15, 72);
    duelRingGeo.rotateX(-Math.PI / 2);
    {
      const pos = duelRingGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        pos.setY(i, getChapterGroundHeight(5, vx, vz, true) + 0.045);
      }
      pos.needsUpdate = true;
      duelRingGeo.computeVertexNormals();
    }
    const duelRing = new THREE.Mesh(duelRingGeo, bossMoonMat);
    bg6.add(duelRing);

    const kageShrineGeo = new THREE.BoxGeometry(1.1, 5.2, 1.1);
    for (const sx of [-4.2, 4.2]) {
      const gy = getChapterGroundHeight(5, sx, -16.8, true);
      const pillar = new THREE.Mesh(kageShrineGeo, darkStoneMat);
      pillar.position.set(sx, gy + 2.6, -16.8);
      pillar.castShadow = true;
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), bossMoonMat);
      beacon.position.set(sx, gy + 5.65, -16.8);
      bg6.add(pillar, beacon);
    }
    disposables.push(bossMoonMat, duelRingGeo, kageShrineGeo);
  }

  // =========================================================================
  // SHARED BONFIRE & LIGHTS (Dynamically grounded on active chapter height)
  // =========================================================================
  const altarLight = new THREE.PointLight(0xff7728, 12, 26, 1.5);
  altarLight.position.set(0, getChapterGroundHeight(0, 0, -19.5) + 4.2, -19.5);
  scene.add(altarLight);

  const bonfireGroup = new THREE.Group();
  bonfireGroup.position.set(-4.8, getChapterGroundHeight(0, -4.8, 11.5), 11.5);
  const ashMound = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.45, 10), ashMoundMat);
  ashMound.position.y = 0.22;
  bonfireGroup.add(ashMound);

  const coiledBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.45, 0.14), bronzeMat);
  coiledBlade.position.y = 0.85;
  coiledBlade.rotation.z = 0.14;
  bonfireGroup.add(coiledBlade);
  const coiledGuard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.09), bronzeMat);
  coiledGuard.position.set(-0.08, 1.25, 0);
  coiledGuard.rotation.z = 0.14;
  bonfireGroup.add(coiledGuard);

  const flameGeo = new THREE.OctahedronGeometry(0.26, 1);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff6d1c });
  const bonfireFlameMesh = new THREE.Mesh(flameGeo, flameMat);
  bonfireFlameMesh.position.y = 0.56;
  const innerFlameMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
  const innerFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), innerFlameMat);
  bonfireFlameMesh.add(innerFlame);
  bonfireGroup.add(bonfireFlameMesh);

  const hearthStoneGeo = new THREE.DodecahedronGeometry(0.18, 0);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const stone = new THREE.Mesh(hearthStoneGeo, darkStoneMat);
    stone.position.set(Math.cos(a) * 0.95, 0.14, Math.sin(a) * 0.95);
    stone.scale.set(1.2, 0.7, 1.0);
    bonfireGroup.add(stone);
  }
  scene.add(bonfireGroup);
  disposables.push(flameGeo, flameMat, innerFlameMat, hearthStoneGeo);

  const bonfireLight = new THREE.PointLight(0xff7b24, 9.5, 15, 1.6);
  bonfireLight.position.set(-4.8, bonfireGroup.position.y + 1.2, 11.5);
  scene.add(bonfireLight);

  // Dynamic obstacle array synced with active chapter & boss stage
  const obstacles: ObstacleCylinder[] = getChapterObstacles(0, false).map((o) => ({
    x: o.x,
    z: o.z,
    radius: o.radius,
    height: o.height,
  }));

  const resetBossCutsceneProps = () => {
    iceBlockMesh.visible = true;
    iceCrackMat.opacity = 0;
    iceCrackMat.emissiveIntensity = 0.2;
    iceShardInst.visible = false;
    for (let i = 0; i < iceShards.length; i++) {
      iceShards[i].y = -50;
    }
    bushLeftHalf.position.set(0, 0, 0);
    bushRightHalf.position.set(0, 0, 0);
    csArrowGroup.visible = false;
    lakeRippleMat.opacity = 0;
  };

  const triggerIceShatter = () => {
    iceBlockMesh.visible = false;
    iceCrackMat.opacity = 0;
    iceShardInst.visible = true;
    for (let i = 0; i < iceShards.length; i++) {
      const a = (i / iceShards.length) * Math.PI * 2 + (i % 5) * 0.13;
      const spd = 4.2 + ((i * 29) % 11) * 1.15;
      const up = 2.5 + ((i * 17) % 9) * 1.1;
      const s = iceShards[i];
      s.x = Math.cos(a) * 0.85;
      s.y = 0.7 + ((i * 7) % 10) * 0.34;
      s.z = -11.5 + Math.sin(a) * 0.85;
      s.vx = Math.cos(a) * spd;
      s.vy = up;
      s.vz = Math.sin(a) * spd;
      s.rx = i * 0.7;
      s.ry = a;
      s.rz = i * 0.4;
      s.spinX = 4 + (i % 7) * 1.5;
      s.spinZ = 3 + (i % 5) * 1.8;
      s.scale = 0.55 + (i % 6) * 0.18;
    }
  };

  const updateBossCutsceneProps = (p: BossCutscenePropsUpdate) => {
    // Animate pulsing lava river glow on Chapter 3 boss island
    if (p.chapterIndex === 2) {
      lavaRiverMat.emissiveIntensity = 1.9 + Math.sin(p.elapsedSec * 3.8) * 0.35;
    }

    // Chapter 2 Ice Block cracks & 100 flying ice shards physics
    if (p.chapterIndex === 1) {
      iceBlockMesh.visible = p.iceBlockVisible && !p.iceShattered;
      const crackVis = p.iceBlockVisible && !p.iceShattered && p.crackProgress > 0.04;
      iceCrackMat.opacity = crackVis ? Math.min(0.95, p.crackProgress * 1.15) : 0;
      iceCrackMat.emissiveIntensity = 0.8 + p.crackProgress * 5.2;
      for (let i = 0; i < iceCrackMeshes.length; i++) {
        const cm = iceCrackMeshes[i];
        cm.visible = crackVis && p.crackProgress >= (i / iceCrackMeshes.length) * 0.65;
        cm.scale.set(1 + p.crackProgress * 0.8, 0.35 + p.crackProgress * 0.75, 1);
      }

      if (iceShardInst.visible) {
        const stepDt = Math.min(0.05, Math.max(0.001, p.dt));
        for (let i = 0; i < iceShards.length; i++) {
          const s = iceShards[i];
          const floorY = getChapterGroundHeight(1, s.x, s.z, true) + 0.12;
          if (s.y > floorY || s.vy > 0.2) {
            s.vy -= 18.5 * stepDt;
            s.x += s.vx * stepDt;
            s.y += s.vy * stepDt;
            s.z += s.vz * stepDt;
            s.rx += s.spinX * stepDt;
            s.rz += s.spinZ * stepDt;
            if (s.y <= floorY) {
              s.y = floorY;
              s.vy = -s.vy * 0.28;
              s.vx *= 0.45;
              s.vz *= 0.45;
            }
          }
          dummy.position.set(s.x, s.y, s.z);
          dummy.rotation.set(s.rx, s.ry, s.rz);
          dummy.scale.setScalar(s.scale);
          dummy.updateMatrix();
          iceShardInst.setMatrixAt(i, dummy.matrix);
        }
        iceShardInst.instanceMatrix.needsUpdate = true;
      }
    }

    // Chapter 4 Forest Bush parting & cutscene flying arrow
    if (p.chapterIndex === 3) {
      const shake =
        p.bushPartAmount > 0.05 && p.bushPartAmount < 0.85
          ? Math.sin(p.elapsedSec * 36) * 0.14
          : 0;
      bushLeftHalf.position.set(-p.bushPartAmount * 2.15 + shake, 0, p.bushPartAmount * 0.4);
      bushRightHalf.position.set(p.bushPartAmount * 2.15 - shake, 0, p.bushPartAmount * 0.4);

      csArrowGroup.visible = p.cutsceneArrowVisible;
      if (p.cutsceneArrowVisible) {
        const az = THREE.MathUtils.lerp(-12.4, p.playerZ + 4.5, p.cutsceneArrowProgress);
        const ax = THREE.MathUtils.lerp(0, 0.28, p.cutsceneArrowProgress);
        const ay = getChapterGroundHeight(3, ax, az, true) + 1.42;
        csArrowGroup.position.set(ax, ay, az);
      }
    }

    // Chapter 5 Swamp Lake concentric emergence ripples
    if (p.chapterIndex === 4) {
      if (p.lakeRippleIntensity > 0.02) {
        const r1 = (p.elapsedSec * 1.45) % 1;
        const r2 = (p.elapsedSec * 1.45 + 0.5) % 1;
        lakeRipple1.scale.setScalar(1.0 + r1 * 5.2);
        lakeRipple2.scale.setScalar(1.0 + r2 * 5.2);
        lakeRippleMat.opacity = p.lakeRippleIntensity * (1 - r1 * 0.55) * 0.72;
      } else {
        lakeRippleMat.opacity = 0;
      }
    }
  };

  const setChapterTheme = (chapterIndex: number, isBossStage = false) => {
    const safeIdx = Math.max(0, Math.min(5, Math.floor(chapterIndex)));
    const replaceBase = (safeIdx === 0 || safeIdx === 2) && isBossStage;
    for (let i = 0; i < chapterGroups.length; i++) {
      chapterGroups[i].visible = i === safeIdx && !(replaceBase && i === safeIdx);
      bossGroups[i].visible = i === safeIdx && isBossStage;
    }

    obstacles.length = 0;
    for (const o of getChapterObstacles(safeIdx, isBossStage)) {
      obstacles.push({
        x: o.x,
        z: o.z,
        radius: o.radius,
        height: o.height,
      });
    }

    const bfY = getChapterGroundHeight(safeIdx, -4.8, 11.5, isBossStage);
    bonfireGroup.visible = !isBossStage;
    bonfireLight.visible = !isBossStage;
    bonfireGroup.position.set(-4.8, Math.max(-0.04, bfY), 11.5);
    bonfireLight.position.set(-4.8, bonfireGroup.position.y + 1.2, 11.5);
    altarLight.position.set(0, getChapterGroundHeight(safeIdx, 0, -19.5, isBossStage) + 4.2, -19.5);

    const fog = scene.fog as THREE.FogExp2;
    if (safeIdx === 1) {
      // Chương II: Hầm Mộ Huyết Băng
      skyColor.setHex(0x0c131c);
      fog.color.setHex(0x0c131c);
      hemi.color.setHex(0x88b4e6);
      hemi.groundColor.setHex(0x1f1924);
      keyLight.color.setHex(0xa8d6ff);
      rimLight.color.setHex(0xd13b52);
      altarLight.color.setHex(0x56c8ff);
      bonfireLight.color.setHex(0x52caff);
      emberMat.color.setHex(0x52caff);
      emberMat.emissive.setHex(0x2898e8);
      flameMat.color.setHex(0x52caff);
      innerFlameMat.color.setHex(0xdaf5ff);
    } else if (safeIdx === 2) {
      // Chương III: Lò Rèn Hỗn Mang
      skyColor.setHex(0x190b0c);
      fog.color.setHex(0x190b0c);
      hemi.color.setHex(0xb86652);
      hemi.groundColor.setHex(0x2a100c);
      keyLight.color.setHex(0xff9c5c);
      rimLight.color.setHex(0xd4381c);
      altarLight.color.setHex(0xff3b14);
      bonfireLight.color.setHex(0xff5214);
      emberMat.color.setHex(0xff4210);
      emberMat.emissive.setHex(0xe82808);
      flameMat.color.setHex(0xff4812);
      innerFlameMat.color.setHex(0xffcf78);
    } else if (safeIdx === 3) {
      // Chương IV: Rừng Rậm Cổ Thụ
      skyColor.setHex(0x0b1610);
      fog.color.setHex(0x0b1610);
      hemi.color.setHex(0x6ab586);
      hemi.groundColor.setHex(0x1a2618);
      keyLight.color.setHex(0xd6edb2);
      rimLight.color.setHex(0x3fa673);
      altarLight.color.setHex(0x5eff88);
      bonfireLight.color.setHex(0x52ff7d);
      emberMat.color.setHex(0x4aff73);
      emberMat.emissive.setHex(0x29c94e);
      flameMat.color.setHex(0x4dff7d);
      innerFlameMat.color.setHex(0xdcffdf);
    } else if (safeIdx === 4) {
      // Chương V: Đầm Lầy Tội Lỗi
      skyColor.setHex(0x0d1511);
      fog.color.setHex(0x0d1511);
      hemi.color.setHex(0x739c79);
      hemi.groundColor.setHex(0x161f16);
      keyLight.color.setHex(0xc4d998);
      rimLight.color.setHex(0x3ba87a);
      altarLight.color.setHex(0x6fff54);
      bonfireLight.color.setHex(0x66ff52);
      emberMat.color.setHex(0x63ff4d);
      emberMat.emissive.setHex(0x33c43e);
      flameMat.color.setHex(0x63ff4d);
      innerFlameMat.color.setHex(0xe2ffd4);
    } else if (safeIdx === 5) {
      // Chương VI: Vùng Đất Thầm Lặng (Sương Mù Ánh Trăng Tím)
      skyColor.setHex(0x0d0e1a);
      fog.color.setHex(0x0d0e1a);
      hemi.color.setHex(0x8892c9);
      hemi.groundColor.setHex(0x181526);
      keyLight.color.setHex(0xc7d2ff);
      rimLight.color.setHex(0x9a6bff);
      altarLight.color.setHex(0xa875ff);
      bonfireLight.color.setHex(0xa875ff);
      emberMat.color.setHex(0xa875ff);
      emberMat.emissive.setHex(0x7240e0);
      flameMat.color.setHex(0xa875ff);
      innerFlameMat.color.setHex(0xebd9ff);
    } else {
      // Chương I: Thánh Điện Tro Tàn
      skyColor.setHex(0x131018);
      fog.color.setHex(0x131018);
      hemi.color.setHex(0x6b7aa8);
      hemi.groundColor.setHex(0x2a1d19);
      keyLight.color.setHex(0xffbe7d);
      rimLight.color.setHex(0x6f85c9);
      altarLight.color.setHex(0xff7728);
      bonfireLight.color.setHex(0xff7b24);
      emberMat.color.setHex(0xff621a);
      emberMat.emissive.setHex(0xff5212);
      flameMat.color.setHex(0xff6d1c);
      innerFlameMat.color.setHex(0xffe49e);
    }
  };

  return {
    obstacles,
    bonfireLight,
    altarLight,
    bonfireFlameMesh,
    setChapterTheme,
    resetBossCutsceneProps,
    triggerIceShatter,
    updateBossCutsceneProps,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
