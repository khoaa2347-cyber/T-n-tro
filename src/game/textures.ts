import * as THREE from 'three';

export interface ProceduralTextureSet {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  ashGroundAlbedo: THREE.CanvasTexture;
  iceAlbedo: THREE.CanvasTexture;
  iceBump: THREE.CanvasTexture;
  lavaBasaltAlbedo: THREE.CanvasTexture;
  lavaEmissive: THREE.CanvasTexture;
  jungleAlbedo: THREE.CanvasTexture;
  swampMudAlbedo: THREE.CanvasTexture;
  silentStoneAlbedo: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function pseudoNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Weathered gothic stone flagstone albedo + bump (Map 1)
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 512;
  stoneCanvas.height = 512;
  const sCtx = stoneCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;

  sCtx.fillStyle = '#2b2830';
  sCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = 512 / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const shade = 36 + Math.floor(pseudoNoise(c + 10, r + 3, 1) * 18);
      const warm = Math.floor(pseudoNoise(c + 5, r + 9, 2) * 8);
      sCtx.fillStyle = `rgb(${shade + warm}, ${shade}, ${shade + 6})`;
      sCtx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      const bVal = 128 + Math.floor(pseudoNoise(c + 2, r + 7, 3) * 40);
      bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bCtx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);
    }
  }

  for (let i = 0; i < 2400; i++) {
    const px = pseudoNoise(i, 1, 4) * 512;
    const py = pseudoNoise(1, i, 5) * 512;
    const sz = 1 + pseudoNoise(i, i, 6) * 3.5;
    const light = pseudoNoise(i, 3, 7) > 0.5;
    sCtx.fillStyle = light ? 'rgba(130, 122, 114, 0.08)' : 'rgba(12, 10, 14, 0.22)';
    sCtx.fillRect(px, py, sz, sz);
    bCtx.fillStyle = light ? 'rgba(210, 210, 210, 0.14)' : 'rgba(30, 30, 30, 0.22)';
    bCtx.fillRect(px, py, sz, sz);
  }

  const stoneAlbedo = new THREE.CanvasTexture(stoneCanvas);
  stoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  stoneAlbedo.wrapS = THREE.RepeatWrapping;
  stoneAlbedo.wrapT = THREE.RepeatWrapping;
  stoneAlbedo.repeat.set(9, 9);
  stoneAlbedo.anisotropy = aniso;

  const stoneBump = new THREE.CanvasTexture(bumpCanvas);
  stoneBump.wrapS = THREE.RepeatWrapping;
  stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.repeat.set(9, 9);
  stoneBump.anisotropy = aniso;

  // 2. Outer ash & volcanic basalt ground
  const ashCanvas = document.createElement('canvas');
  ashCanvas.width = 256;
  ashCanvas.height = 256;
  const aCtx = ashCanvas.getContext('2d')!;
  aCtx.fillStyle = '#1b181d';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const px = pseudoNoise(i, 2, 11) * 256;
    const py = pseudoNoise(3, i, 12) * 256;
    const r = 1 + pseudoNoise(i, 7, 13) * 4;
    aCtx.fillStyle =
      pseudoNoise(i, 9, 14) > 0.65
        ? 'rgba(85, 76, 70, 0.12)'
        : 'rgba(10, 8, 12, 0.24)';
    aCtx.fillRect(px, py, r, r);
  }
  const ashGroundAlbedo = new THREE.CanvasTexture(ashCanvas);
  ashGroundAlbedo.colorSpace = THREE.SRGBColorSpace;
  ashGroundAlbedo.wrapS = THREE.RepeatWrapping;
  ashGroundAlbedo.wrapT = THREE.RepeatWrapping;
  ashGroundAlbedo.repeat.set(16, 16);
  ashGroundAlbedo.anisotropy = aniso;

  // 3. Glacial Ice + Frost Cracks (Map 2)
  const iceCanvas = document.createElement('canvas');
  iceCanvas.width = 256;
  iceCanvas.height = 256;
  const iCtx = iceCanvas.getContext('2d')!;
  const iceBumpCanvas = document.createElement('canvas');
  iceBumpCanvas.width = 256;
  iceBumpCanvas.height = 256;
  const ibCtx = iceBumpCanvas.getContext('2d')!;

  iCtx.fillStyle = '#5f8eb8';
  iCtx.fillRect(0, 0, 256, 256);
  ibCtx.fillStyle = '#909090';
  ibCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 220; i++) {
    const cx = pseudoNoise(i, 1, 31) * 256;
    const cy = pseudoNoise(2, i, 32) * 256;
    const rad = 10 + pseudoNoise(i, 4, 33) * 28;
    const bright = pseudoNoise(i, 5, 34) > 0.5;
    iCtx.fillStyle = bright ? 'rgba(215, 240, 255, 0.12)' : 'rgba(34, 66, 108, 0.16)';
    iCtx.beginPath();
    iCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    iCtx.fill();
  }
  for (let i = 0; i < 42; i++) {
    const x1 = pseudoNoise(i, 3, 35) * 256;
    const y1 = pseudoNoise(4, i, 36) * 256;
    const x2 = x1 + (pseudoNoise(i, 6, 37) - 0.5) * 90;
    const y2 = y1 + (pseudoNoise(i, 7, 38) - 0.5) * 90;
    iCtx.strokeStyle = i % 5 === 0 ? 'rgba(190, 48, 72, 0.32)' : 'rgba(232, 248, 255, 0.42)';
    iCtx.lineWidth = i % 5 === 0 ? 1.8 : 1.1;
    iCtx.beginPath();
    iCtx.moveTo(x1, y1);
    iCtx.lineTo(x2, y2);
    iCtx.stroke();

    ibCtx.strokeStyle = 'rgba(40, 40, 40, 0.65)';
    ibCtx.lineWidth = 1.5;
    ibCtx.beginPath();
    ibCtx.moveTo(x1, y1);
    ibCtx.lineTo(x2, y2);
    ibCtx.stroke();
  }

  const iceAlbedo = new THREE.CanvasTexture(iceCanvas);
  iceAlbedo.colorSpace = THREE.SRGBColorSpace;
  iceAlbedo.wrapS = THREE.RepeatWrapping;
  iceAlbedo.wrapT = THREE.RepeatWrapping;
  iceAlbedo.repeat.set(7, 7);
  iceAlbedo.anisotropy = aniso;

  const iceBump = new THREE.CanvasTexture(iceBumpCanvas);
  iceBump.wrapS = THREE.RepeatWrapping;
  iceBump.wrapT = THREE.RepeatWrapping;
  iceBump.repeat.set(7, 7);
  iceBump.anisotropy = aniso;

  // 4. Volcanic Lava Basalt + Glowing Magma Cracks (Map 3)
  const lavaCanvas = document.createElement('canvas');
  lavaCanvas.width = 256;
  lavaCanvas.height = 256;
  const lCtx = lavaCanvas.getContext('2d')!;
  const lavaEmCanvas = document.createElement('canvas');
  lavaEmCanvas.width = 256;
  lavaEmCanvas.height = 256;
  const leCtx = lavaEmCanvas.getContext('2d')!;

  lCtx.fillStyle = '#1b1416';
  lCtx.fillRect(0, 0, 256, 256);
  leCtx.fillStyle = '#000000';
  leCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const px = pseudoNoise(i, 2, 41) * 256;
    const py = pseudoNoise(5, i, 42) * 256;
    const sz = 2 + pseudoNoise(i, 8, 43) * 5;
    lCtx.fillStyle = pseudoNoise(i, 1, 44) > 0.5 ? '#261c1d' : '#130e10';
    lCtx.fillRect(px, py, sz, sz);
  }
  for (let i = 0; i < 32; i++) {
    const x1 = pseudoNoise(i, 2, 45) * 256;
    const y1 = pseudoNoise(6, i, 46) * 256;
    const xm = x1 + (pseudoNoise(i, 7, 47) - 0.5) * 55;
    const ym = y1 + (pseudoNoise(i, 8, 48) - 0.5) * 55;
    const x2 = xm + (pseudoNoise(i, 9, 49) - 0.5) * 55;
    const y2 = ym + (pseudoNoise(i, 3, 50) - 0.5) * 55;

    lCtx.strokeStyle = '#ff651c';
    lCtx.lineWidth = 2.4;
    lCtx.beginPath();
    lCtx.moveTo(x1, y1);
    lCtx.lineTo(xm, ym);
    lCtx.lineTo(x2, y2);
    lCtx.stroke();

    leCtx.strokeStyle = i % 2 === 0 ? '#ff4f14' : '#ff9224';
    leCtx.lineWidth = 2.6;
    leCtx.beginPath();
    leCtx.moveTo(x1, y1);
    leCtx.lineTo(xm, ym);
    leCtx.lineTo(x2, y2);
    leCtx.stroke();
  }

  const lavaBasaltAlbedo = new THREE.CanvasTexture(lavaCanvas);
  lavaBasaltAlbedo.colorSpace = THREE.SRGBColorSpace;
  lavaBasaltAlbedo.wrapS = THREE.RepeatWrapping;
  lavaBasaltAlbedo.wrapT = THREE.RepeatWrapping;
  lavaBasaltAlbedo.repeat.set(8, 8);
  lavaBasaltAlbedo.anisotropy = aniso;

  const lavaEmissive = new THREE.CanvasTexture(lavaEmCanvas);
  lavaEmissive.colorSpace = THREE.SRGBColorSpace;
  lavaEmissive.wrapS = THREE.RepeatWrapping;
  lavaEmissive.wrapT = THREE.RepeatWrapping;
  lavaEmissive.repeat.set(8, 8);
  lavaEmissive.anisotropy = aniso;

  // 5. Ancient Jungle Moss & Earth Trail (Map 4)
  const jungleCanvas = document.createElement('canvas');
  jungleCanvas.width = 256;
  jungleCanvas.height = 256;
  const jCtx = jungleCanvas.getContext('2d')!;
  jCtx.fillStyle = '#253821';
  jCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const px = pseudoNoise(i, 1, 61) * 256;
    const py = pseudoNoise(2, i, 62) * 256;
    const sz = 2 + pseudoNoise(i, 3, 63) * 6;
    const r = pseudoNoise(i, 4, 64);
    jCtx.fillStyle =
      r > 0.65
        ? 'rgba(58, 92, 42, 0.25)'
        : r > 0.3
          ? 'rgba(42, 34, 24, 0.24)'
          : 'rgba(18, 30, 16, 0.28)';
    jCtx.fillRect(px, py, sz, sz);
  }
  const jungleAlbedo = new THREE.CanvasTexture(jungleCanvas);
  jungleAlbedo.colorSpace = THREE.SRGBColorSpace;
  jungleAlbedo.wrapS = THREE.RepeatWrapping;
  jungleAlbedo.wrapT = THREE.RepeatWrapping;
  jungleAlbedo.repeat.set(10, 10);
  jungleAlbedo.anisotropy = aniso;

  // 6. Dark Toxic Swamp Mud & Peat Moss (Map 5)
  const swampCanvas = document.createElement('canvas');
  swampCanvas.width = 256;
  swampCanvas.height = 256;
  const swCtx = swampCanvas.getContext('2d')!;
  swCtx.fillStyle = '#1b2419';
  swCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const px = pseudoNoise(i, 2, 71) * 256;
    const py = pseudoNoise(3, i, 72) * 256;
    const sz = 2 + pseudoNoise(i, 4, 73) * 7;
    const r = pseudoNoise(i, 5, 74);
    swCtx.fillStyle =
      r > 0.68
        ? 'rgba(44, 78, 42, 0.22)'
        : r > 0.35
          ? 'rgba(26, 22, 16, 0.32)'
          : 'rgba(12, 18, 12, 0.34)';
    swCtx.fillRect(px, py, sz, sz);
  }
  const swampMudAlbedo = new THREE.CanvasTexture(swampCanvas);
  swampMudAlbedo.colorSpace = THREE.SRGBColorSpace;
  swampMudAlbedo.wrapS = THREE.RepeatWrapping;
  swampMudAlbedo.wrapT = THREE.RepeatWrapping;
  swampMudAlbedo.repeat.set(10, 10);
  swampMudAlbedo.anisotropy = aniso;

  // 6b. Silent Land Zen Indigo-Slate Flagstones (Map 6)
  const silentCanvas = document.createElement('canvas');
  silentCanvas.width = 256;
  silentCanvas.height = 256;
  const slCtx = silentCanvas.getContext('2d')!;
  slCtx.fillStyle = '#181924';
  slCtx.fillRect(0, 0, 256, 256);
  const slRows = 6;
  const slRowH = 256 / slRows;
  for (let r = 0; r < slRows; r++) {
    const slCols = 4;
    const slColW = 256 / slCols;
    const off = (r % 2) * (slColW * 0.5);
    for (let c = -1; c <= slCols; c++) {
      const shade = 24 + Math.floor(pseudoNoise(c + 4, r + 6, 81) * 14);
      slCtx.fillStyle = `rgb(${shade + 2}, ${shade + 4}, ${shade + 16})`;
      slCtx.fillRect(c * slColW + off + 2, r * slRowH + 2, slColW - 4, slRowH - 4);
    }
  }
  for (let i = 0; i < 900; i++) {
    const px = pseudoNoise(i, 3, 82) * 256;
    const py = pseudoNoise(5, i, 83) * 256;
    const sz = 1 + pseudoNoise(i, 7, 84) * 3;
    slCtx.fillStyle =
      pseudoNoise(i, 9, 85) > 0.6
        ? 'rgba(130, 145, 200, 0.08)'
        : 'rgba(8, 8, 16, 0.25)';
    slCtx.fillRect(px, py, sz, sz);
  }
  const silentStoneAlbedo = new THREE.CanvasTexture(silentCanvas);
  silentStoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  silentStoneAlbedo.wrapS = THREE.RepeatWrapping;
  silentStoneAlbedo.wrapT = THREE.RepeatWrapping;
  silentStoneAlbedo.repeat.set(10, 10);
  silentStoneAlbedo.anisotropy = aniso;

  // 7. Brushed / hammered armor metal bump map
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 256;
  metalCanvas.height = 256;
  const mCtx = metalCanvas.getContext('2d')!;
  mCtx.fillStyle = '#808080';
  mCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const y = pseudoNoise(i, 4, 21) * 256;
    mCtx.strokeStyle =
      pseudoNoise(i, 8, 22) > 0.5
        ? 'rgba(220,220,220,0.16)'
        : 'rgba(40,40,40,0.18)';
    mCtx.lineWidth = 1;
    mCtx.beginPath();
    mCtx.moveTo(0, y);
    mCtx.lineTo(256, y + (pseudoNoise(i, 2, 23) - 0.5) * 14);
    mCtx.stroke();
  }
  const metalBump = new THREE.CanvasTexture(metalCanvas);
  metalBump.wrapS = THREE.RepeatWrapping;
  metalBump.wrapT = THREE.RepeatWrapping;
  metalBump.anisotropy = aniso;

  // 8. Soft radial contact shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  return {
    stoneAlbedo,
    stoneBump,
    ashGroundAlbedo,
    iceAlbedo,
    iceBump,
    lavaBasaltAlbedo,
    lavaEmissive,
    jungleAlbedo,
    swampMudAlbedo,
    silentStoneAlbedo,
    metalBump,
    contactShadow,
    dispose: () => {
      stoneAlbedo.dispose();
      stoneBump.dispose();
      ashGroundAlbedo.dispose();
      iceAlbedo.dispose();
      iceBump.dispose();
      lavaBasaltAlbedo.dispose();
      lavaEmissive.dispose();
      jungleAlbedo.dispose();
      swampMudAlbedo.dispose();
      silentStoneAlbedo.dispose();
      metalBump.dispose();
      contactShadow.dispose();
    },
  };
}
