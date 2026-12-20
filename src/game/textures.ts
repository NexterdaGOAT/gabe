import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTexturePack {
  desertGround: THREE.CanvasTexture;
  highwayAsphalt: THREE.CanvasTexture;
  cityRoad: THREE.CanvasTexture;
  bridgeDeck: THREE.CanvasTexture;
  parkingLot: THREE.CanvasTexture;
  mallFacade: THREE.CanvasTexture;
  mallSign: THREE.CanvasTexture;
  buildingWindowsA: THREE.CanvasTexture;
  buildingWindowsB: THREE.CanvasTexture;
  trailerRed: THREE.CanvasTexture;
  trailerBlue: THREE.CanvasTexture;
  trailerGold: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  waterRipples: THREE.CanvasTexture;
  dispose: () => void;
}

export function createSignTexture(
  topText: string,
  bottomText: string,
  bg = '#0c5c3e',
  border = '#f4f7f5'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px "Barlow Condensed", sans-serif';
  ctx.fillText(topText, c.width / 2, 58, c.width - 52);
  ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#e7f5ee';
  ctx.fillText(bottomText, c.width / 2, 114, c.width - 56);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildTexturePack(maxAniso: number): ProceduralTexturePack {
  const disposables: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    disposables.push(t);
    return t;
  };

  // 1. Eastern Washington Desert Sagebrush Ground
  const [dC, dCtx] = makeCanvas(512, 512);
  dCtx.fillStyle = '#b99d73';
  dCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 5;
    const pick = Math.random();
    dCtx.fillStyle =
      pick < 0.4 ? 'rgba(155, 128, 86, 0.36)' :
      pick < 0.75 ? 'rgba(196, 170, 128, 0.32)' :
      'rgba(116, 122, 82, 0.25)';
    dCtx.beginPath();
    dCtx.arc(x, y, r, 0, Math.PI * 2);
    dCtx.fill();
  }
  const desertGround = track(finalizeTexture(dC, maxAniso, 28, 28, true));

  // 2. Divided 4-Lane Highway 395 Asphalt
  const [hC, hCtx] = makeCanvas(512, 512);
  hCtx.fillStyle = '#33363b';
  hCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3800; i++) {
    const v = 42 + Math.floor(Math.random() * 28);
    hCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    hCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Shoulders
  hCtx.fillStyle = '#e5e7eb';
  hCtx.fillRect(24, 0, 8, 512);
  hCtx.fillRect(480, 0, 8, 512);
  // Rumble strips
  hCtx.fillStyle = 'rgba(20, 22, 26, 0.5)';
  for (let y = 0; y < 512; y += 16) {
    hCtx.fillRect(10, y, 10, 6);
    hCtx.fillRect(492, y, 10, 6);
  }
  // Center double yellow lines
  hCtx.fillStyle = '#f1b82d';
  hCtx.fillRect(246, 0, 7, 512);
  hCtx.fillRect(259, 0, 7, 512);
  // Dashed lane lines
  hCtx.fillStyle = '#f3f4f6';
  for (let y = 18; y < 512; y += 96) {
    hCtx.fillRect(136, y, 6, 48);
    hCtx.fillRect(370, y, 6, 48);
  }
  const highwayAsphalt = track(finalizeTexture(hC, maxAniso, 1, 18, true));

  // 3. City 2-lane road
  const [rC, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#3a3d42';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 50 + Math.floor(Math.random() * 24);
    rCtx.fillStyle = `rgb(${v},${v},${v + 2})`;
    rCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  rCtx.fillStyle = '#e4e7ec';
  rCtx.fillRect(12, 0, 5, 256);
  rCtx.fillRect(239, 0, 5, 256);
  rCtx.fillStyle = '#eab308';
  for (let y = 12; y < 256; y += 64) {
    rCtx.fillRect(125, y, 6, 36);
  }
  const cityRoad = track(finalizeTexture(rC, maxAniso, 1, 14, true));

  // 4. Bridge concrete deck
  const [bC, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#6f7378';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const v = 95 + Math.floor(Math.random() * 34);
    bCtx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    bCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  bCtx.fillStyle = '#f59e0b';
  bCtx.fillRect(122, 0, 4, 256);
  bCtx.fillRect(130, 0, 4, 256);
  bCtx.fillStyle = '#f3f4f6';
  bCtx.fillRect(16, 0, 5, 256);
  bCtx.fillRect(235, 0, 5, 256);
  const bridgeDeck = track(finalizeTexture(bC, maxAniso, 1, 12, true));

  // 5. Columbia Center Mall Parking Lot
  const [pC, pCtx] = makeCanvas(512, 512);
  pCtx.fillStyle = '#40444a';
  pCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2000; i++) {
    const v = 54 + Math.floor(Math.random() * 20);
    pCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    pCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  pCtx.strokeStyle = 'rgba(244, 244, 245, 0.72)';
  pCtx.lineWidth = 4;
  for (let row = 0; row < 2; row++) {
    const baseY = row * 256 + 40;
    pCtx.beginPath();
    pCtx.moveTo(0, baseY + 60);
    pCtx.lineTo(512, baseY + 60);
    pCtx.stroke();
    for (let x = 0; x <= 512; x += 64) {
      pCtx.beginPath();
      pCtx.moveTo(x, baseY);
      pCtx.lineTo(x, baseY + 120);
      pCtx.stroke();
    }
  }
  const parkingLot = track(finalizeTexture(pC, maxAniso, 5, 3, true));

  // 6. Columbia Center Mall facade (warm sandstone + retail glass)
  const [mC, mCtx] = makeCanvas(512, 256);
  mCtx.fillStyle = '#d7ccb9';
  mCtx.fillRect(0, 0, 512, 256);
  // Roof parapet stripe
  mCtx.fillStyle = '#2d4659';
  mCtx.fillRect(0, 0, 512, 34);
  mCtx.fillStyle = '#e08e45';
  mCtx.fillRect(0, 34, 512, 8);
  // Storefront bays
  for (let x = 18; x < 500; x += 96) {
    mCtx.fillStyle = '#c4b69e';
    mCtx.fillRect(x - 6, 70, 84, 176);
    mCtx.fillStyle = '#233b4d';
    mCtx.fillRect(x, 128, 72, 118);
    // Glass sheen
    mCtx.fillStyle = 'rgba(130, 195, 232, 0.35)';
    mCtx.beginPath();
    mCtx.moveTo(x, 128);
    mCtx.lineTo(x + 36, 128);
    mCtx.lineTo(x + 12, 246);
    mCtx.lineTo(x, 246);
    mCtx.closePath();
    mCtx.fill();
    // Awning
    mCtx.fillStyle = (Math.floor(x / 96) % 2 === 0) ? '#2f5d6e' : '#b85d38';
    mCtx.fillRect(x - 2, 112, 76, 18);
  }
  const mallFacade = track(finalizeTexture(mC, maxAniso, 3, 1, true));

  // 7. Columbia Center Mall Marquee Sign
  const [msC, msCtx] = makeCanvas(512, 160);
  msCtx.fillStyle = '#1b3142';
  msCtx.fillRect(0, 0, 512, 160);
  msCtx.strokeStyle = '#e5a44d';
  msCtx.lineWidth = 8;
  msCtx.strokeRect(8, 8, 496, 144);
  msCtx.fillStyle = '#fff9ee';
  msCtx.textAlign = 'center';
  msCtx.font = '800 54px "Barlow Condensed", sans-serif';
  msCtx.fillText('COLUMBIA CENTER', 256, 78);
  msCtx.fillStyle = '#f2b866';
  msCtx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  msCtx.fillText('KENNEWICK · WASHINGTON', 256, 124);
  const mallSign = track(finalizeTexture(msC, maxAniso, 1, 1, true));

  // 8. Building windows A (warm sandstone/concrete office)
  const [wAC, wACtx] = makeCanvas(256, 512);
  wACtx.fillStyle = '#c5bfb4';
  wACtx.fillRect(0, 0, 256, 512);
  for (let y = 24; y < 480; y += 44) {
    for (let x = 20; x < 236; x += 44) {
      wACtx.fillStyle = Math.random() < 0.25 ? '#ffe7a6' : '#2f4556';
      wACtx.fillRect(x, y, 28, 28);
      wACtx.strokeStyle = '#8b8a84';
      wACtx.lineWidth = 2;
      wACtx.strokeRect(x, y, 28, 28);
    }
  }
  const buildingWindowsA = track(finalizeTexture(wAC, maxAniso, 1, 1, true));

  // 9. Building windows B (reddish brick Tri-Cities downtown)
  const [wBC, wBCtx] = makeCanvas(256, 512);
  wBCtx.fillStyle = '#8f5d47';
  wBCtx.fillRect(0, 0, 256, 512);
  for (let y = 26; y < 480; y += 48) {
    wBCtx.fillStyle = '#734836';
    wBCtx.fillRect(0, y - 6, 256, 4);
    for (let x = 22; x < 230; x += 50) {
      wBCtx.fillStyle = Math.random() < 0.22 ? '#ffd98e' : '#2b3944';
      wBCtx.fillRect(x, y, 30, 32);
    }
  }
  const buildingWindowsB = track(finalizeTexture(wBC, maxAniso, 1, 1, true));

  // 10. Trailer Liveries (1024x256 = 4:1 ratio matching the 12.6m x 3.25m 53ft trailer!)
  const makeTrailer = (bg: string, stripe: string, title: string, sub: string) => {
    const W = 1024;
    const H = 256;
    const [tC, tCtx] = makeCanvas(W, H);
    tCtx.fillStyle = bg;
    tCtx.fillRect(0, 0, W, H);
    // Vertical aluminum corrugation ribs
    tCtx.fillStyle = 'rgba(0,0,0,0.065)';
    for (let x = 0; x < W; x += 18) tCtx.fillRect(x, 0, 3, H);
    // Subtle top rail border
    tCtx.fillStyle = 'rgba(17,24,39,0.22)';
    tCtx.fillRect(0, 0, W, 12);
    // Bold side accent stripe
    tCtx.fillStyle = stripe;
    tCtx.fillRect(0, 178, W, 24);
    // Lower skirt
    tCtx.fillStyle = '#111827';
    tCtx.fillRect(0, 224, W, 32);
    // DOT reflective red/white conspicuity tape
    for (let x = 16; x < W - 16; x += 44) {
      tCtx.fillStyle = (Math.floor(x / 44) % 2 === 0) ? '#dc2626' : '#f8fafc';
      tCtx.fillRect(x, 232, 34, 8);
    }
    // Crisp centered lettering with generous side margins & maxWidth clamping
    tCtx.textAlign = 'center';
    tCtx.textBaseline = 'middle';
    tCtx.fillStyle = bg === '#f1efe9' ? '#1e293b' : '#ffffff';
    tCtx.font = '800 68px "Barlow Condensed", sans-serif';
    tCtx.fillText(title, W / 2, 92, W - 110);
    tCtx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    tCtx.fillStyle = bg === '#f1efe9' ? stripe : '#fde68a';
    tCtx.fillText(sub, W / 2, 146, W - 130);
    return track(finalizeTexture(tC, maxAniso, 1, 1, true));
  };

  const trailerRed = makeTrailer('#f1efe9', '#c23a2b', 'TRI-CITIES FREIGHT', 'US-395 EXPRESS · WA');
  const trailerBlue = makeTrailer('#1f4b6e', '#e5a44d', 'COLUMBIA BASIN', 'PRODUCE & HAULING');
  const trailerGold = makeTrailer('#2c2f34', '#f59e0b', 'GABE HAULING CO.', 'KENNEWICK · PASCO · RICHLAND');

  // 11. Soft radial contact shadow decal
  const [sC, sCtx] = makeCanvas(128, 128);
  const grad = sCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = track(finalizeTexture(sC, maxAniso, 1, 1, true));

  // 12. Subtle water ripples texture
  const [waC, waCtx] = makeCanvas(256, 256);
  waCtx.fillStyle = '#256c85';
  waCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 14 + Math.random() * 34;
    waCtx.fillStyle = i % 2 === 0 ? 'rgba(130, 210, 232, 0.2)' : 'rgba(14, 58, 78, 0.24)';
    waCtx.fillRect(x, y, len, 3);
  }
  const waterRipples = track(finalizeTexture(waC, maxAniso, 14, 3, true));

  return {
    desertGround,
    highwayAsphalt,
    cityRoad,
    bridgeDeck,
    parkingLot,
    mallFacade,
    mallSign,
    buildingWindowsA,
    buildingWindowsB,
    trailerRed,
    trailerBlue,
    trailerGold,
    contactShadow,
    waterRipples,
    dispose: () => disposables.forEach((t) => t.dispose()),
  };
}
