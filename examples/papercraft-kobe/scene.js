/*
 * 科比·布萊恩特橫向紙雕時間軸（1978–2020）：Dear Basketball & Mamba Mentality
 *
 * BESPOKE TIMELINE STYLE: Maple Basketball Court Lines + Playbook Dashed Arcs
 * + Royal Purple & Gold Championship Banner Pennant Shields.
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { prismFold, imageCard, paperMaterial } from 'papercraft/lib/paperkit-3d.js';
import { polarCameraPos, checkContinuity, smootherstep } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { createHarness, MOODS } from './harness.js';

const [timeline, rigManifest] = await Promise.all([
  fetch('./timeline.json').then((r) => r.json()),
  fetch('./assets/puppets/rig_manifest.json').then((r) => r.json()),
]);
const TOTAL_DUR = timeline.totalDur;
const BEATS = timeline.beats;
const SHOT_TIMES = timeline.shotTimes || [];

const PROP_NAMES = [
  'prop_4am_clock', 'prop_hoop', 'prop_trophies', 'prop_free_throw_ball', 'prop_dear_letter',
];
const POSE_NAMES = [
  'pose_teen_shoot_load', 'pose_teen_shoot_release',
  'pose_achilles_crouch', 'pose_achilles_freethrow',
  'pose_dynasty_roar', 'pose_mamba_mic',
];
const PUPPET_NAMES = Object.keys(rigManifest);
const PART_KEYS = ['body', 'head', 'arm_l', 'arm_r'];

async function loadImg(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

const imgs = Object.fromEntries(
  await Promise.all(PROP_NAMES.map(async (n) => [n, await loadImg(`./assets/cutouts/${n}.png`)]))
);

const poseImgs = Object.fromEntries(
  await Promise.all(POSE_NAMES.map(async (n) => [n, await loadImg(`./assets/cutouts/${n}.png`)]))
);

const puppetImgs = Object.fromEntries(
  await Promise.all(
    PUPPET_NAMES.map(async (n) => {
      const parts = Object.fromEntries(
        await Promise.all(PART_KEYS.map(async (k) => [k, await loadImg(`./assets/puppets/${n}/${k}.png`)]))
      );
      return [n, parts];
    })
  )
);

const C = {
  courtMaple: '#dca864',
  coldGym: '#213048',
  lakerPurple: '#4f2683',
  lakerGold: '#fdb927',
  darkSpot: '#12141c',
  cream: '#faf3e0',
};

const CUSTOM_MOODS = {
  ...MOODS,
  era_4am_cold: {
    key: '#cde0ff', ki: 2.75, dir: [-0.74, 0.94, 0.56],
    fill: '#6f87aa', fi: 0.96,
    sky: '#8da9d4', skyG: '#1b263a', si: 0.58,
    leak: '#233452', wrap: 0.34, glow: 0.90, lamp: 1.6,
    post: { exposure: 0.90, tint: [0.96, 0.99, 1.05], saturation: 0.72, haze: '#1a2436', hazeStart: 42, hazeEnd: 118, hazeAmount: 0.22 },
  },
  era_purple_gold: {
    key: '#ffe5ad', ki: 3.20, dir: [-0.76, 0.94, 0.56],
    fill: '#d2b8ee', fi: 0.95,
    sky: '#fff2d8', skyG: '#4f2d78', si: 0.56,
    leak: '#5d348f', wrap: 0.30, glow: 1.30, lamp: 2.0,
    post: { exposure: 0.89, tint: [1.02, 1.00, 0.98], saturation: 1.16, haze: '#c7b8de', hazeStart: 46, hazeEnd: 124, hazeAmount: 0.14 },
  },
  era_achilles_spot: {
    key: '#f5f2ec', ki: 2.45, dir: [-0.62, 0.98, 0.54],
    fill: '#6c7282', fi: 0.90,
    sky: '#444858', skyG: '#12131a', si: 0.55,
    leak: '#1a1c26', wrap: 0.34, glow: 1.50, lamp: 3.2,
    post: { exposure: 0.88, tint: [1.00, 1.00, 1.02], saturation: 0.82, haze: '#111218', hazeStart: 40, hazeEnd: 112, hazeAmount: 0.24 },
  },
  era_starlight_legacy: {
    key: '#ffe9b8', ki: 3.45, dir: [-0.66, 0.92, 0.72],
    fill: '#e6ccf8', fi: 1.38,
    sky: '#502e82', skyG: '#201338', si: 0.72,
    leak: '#6838a8', wrap: 0.34, glow: 1.65, lamp: 3.2,
    post: { exposure: 0.94, tint: [1.03, 1.00, 0.99], saturation: 1.15, haze: '#22133a', hazeStart: 46, hazeEnd: 126, hazeAmount: 0.14 },
  },
};

const H = createHarness({
  ground: C.coldGym,
  stock: '#f8f3e8',
  bounds: { x0: -84, x1: 112, z0: -38, z1: 28 },
  view: { pitch: 20, dist: 26, target: [-60, 2.45, 0.5], fov: 26 },
  testView: { dist: 24, target: [-52, 2.2, 0] },
  heroHeight: 3.6,
  autoOpen: false,
  roam: true,
  crossTurn: 22,
  mood: 'era_4am_cold',
  moods: CUSTOM_MOODS,
  light: {
    key: '#cde0ff', keyIntensity: 2.75, keyDir: [-0.74, 0.94, 0.56],
    fill: '#6f87aa', fillIntensity: 0.96, fillDir: [0.45, 0.52, 1.0],
    sky: '#8da9d4', ground: '#1b263a', skyIntensity: 0.58,
    leak: '#233452', softness: 0.25, maxPenumbra: 1.3, shadowExtent: 46, distance: 92, mapSize: 4096,
  },
  lens: {
    focusBand: 0.48, ramp: 0.28, maxBlur: 11,
    haze: '#1a2436', hazeStart: 42, hazeEnd: 118, hazeAmount: 0.22,
    tint: [0.96, 0.99, 1.05], saturation: 0.72, greenDesat: 0.0, exposure: 0.90, contrast: 1.15,
  },
});

const { THREE, flags } = H;
const popup = (pts, paint, o = {}) => H.popup(pts, paint, o);

// BESPOKE TIMELINE: Maple Basketball Court Lines + Playbook Dashed Arc + Purple/Gold Championship Pennants
H.printGround(({ g, ppu, X, Z, washes, torn }) => {
  // Ch1 (-84..-43): 04:00 AM Empty Cold-Blue Practice Gym Floor
  washes(['#24334c', '#1e2c42', '#2c3d59']);
  g.strokeStyle = 'rgba(210, 228, 255, 0.24)';
  g.lineWidth = 0.09 * ppu;
  for (let x = -78; x <= -43; x += 4.5) {
    g.beginPath(); g.moveTo(X(x), Z(-14)); g.lineTo(X(x), Z(14)); g.stroke();
  }

  // Ch2 (-43..-20): Golden Maple Staples Center Three-Peat Parquet & Purple Key
  torn([[-43.5, -28], [-20.0, -28], [-20.0, 28], [-43.5, 28]], '#daa760', 'rgba(255,244,214,0.92)');
  torn([[-41, -7.8], [-22, -7.8], [-22, -2.5], [-41, -2.5]], '#552583', 'rgba(253,185,39,0.92)');

  // Ch3 (-20..+7): Rich #24 Dynasty Hardwood Court
  torn([[-20.2, -28], [7.2, -28], [7.2, 28], [-20.2, 28]], '#c88c48', 'rgba(255,238,198,0.90)');
  g.strokeStyle = 'rgba(253, 185, 39, 0.55)';
  g.lineWidth = 0.16 * ppu;
  g.beginPath(); g.arc(X(-10), Z(-0.4), 5.2 * ppu, 0, Math.PI * 2); g.stroke();

  // Ch4 (+7..+36): Dramatic Dark 2013 Achilles Tear Spotlight Court + Crisp White Free-Throw Line
  torn([[7.0, -28], [36.0, -28], [36.0, 28], [7.0, 28]], '#151821', 'rgba(220,226,238,0.88)');
  const spotCircle = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    return [22.0 + Math.cos(a) * 6.4, 0.0 + Math.sin(a) * 4.6];
  });
  torn(spotCircle, '#c48f4e', 'rgba(255, 248, 230, 0.96)');
  g.fillStyle = '#ffffff';
  g.fillRect(X(18.0), Z(0.8), 8.2 * ppu, 0.24 * ppu);

  // Ch5 (+36..+64): 2016 60-Point Golden Mamba Out Arena Floor
  torn([[35.8, -28], [64.0, -28], [64.0, 28], [35.8, 28]], '#462272', 'rgba(253,185,39,0.94)');
  torn([[40, -6.5], [58, -6.5], [58, 1.5], [40, 1.5]], '#dfa95e', 'rgba(255,244,210,0.92)');

  // Ch6 (+63.8..+110): Deep Eternal Purple & Gold Starlight Vault Floor with Warm Center Spotlight Carpet
  torn([[63.8, -28], [110.0, -28], [110.0, 28], [63.8, 28]], '#261745', 'rgba(253,185,39,0.95)');
  const ch6Pool = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    return [80.2 + Math.cos(a) * 8.4, -0.4 + Math.sin(a) * 5.2];
  });
  torn(ch6Pool, '#442670', 'rgba(253, 185, 39, 0.92)');

  // Hardwood baseline court rails + dashed tactical basketball playbook route
  g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  g.lineWidth = 0.14 * ppu;
  g.beginPath(); g.moveTo(X(-72), Z(1.55)); g.lineTo(X(98), Z(1.55)); g.stroke();
  g.strokeStyle = '#fdb927';
  g.lineWidth = 0.10 * ppu;
  g.setLineDash([0.75 * ppu, 0.55 * ppu]);
  g.beginPath(); g.moveTo(X(-72), Z(1.92)); g.lineTo(X(98), Z(1.92)); g.stroke();
  g.setLineDash([]);

  // Court circle nodes at key milestones
  for (const cx of [-53.0, -34.5, -10.5, 22.0, 51.0, 81.2]) {
    g.fillStyle = '#4f2683';
    g.beginPath(); g.arc(X(cx), Z(1.72), 0.36 * ppu, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fdb927'; g.lineWidth = 0.08 * ppu; g.stroke();
  }

  // Royal Purple & Gold Championship Pennant Shields (pointed right chevron end!)
  const marks = [
    [-53.0, 3.05, '04:00 AM EMPTY GYM'],
    [-34.5, 3.05, '2000–02 #8 THREE-PEAT'],
    [-10.5, 3.05, '2009–10 #24 DYNASTY'],
    [22.0, 3.05, '2013 TWO FREE THROWS'],
    [51.0, 3.05, '2016 60 PTS MAMBA OUT'],
    [81.2, 3.05, 'DEAR BASKETBALL #24·#2'],
  ];
  g.font = `800 ${Math.round(0.45 * ppu)}px "Segoe UI", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [mx, mz, label] of marks) {
    const hw = Math.max(4.8, label.length * 0.35 + 1.1) * 0.5, hh = 0.45, tip = 0.35;
    g.fillStyle = '#421d70';
    g.beginPath();
    g.moveTo(X(mx - hw), Z(mz - hh));
    g.lineTo(X(mx + hw - tip), Z(mz - hh));
    g.lineTo(X(mx + hw), Z(mz));
    g.lineTo(X(mx + hw - tip), Z(mz + hh));
    g.lineTo(X(mx - hw), Z(mz + hh));
    g.closePath();
    g.fill();
    g.strokeStyle = '#fdb927'; g.lineWidth = 0.07 * ppu; g.stroke();
    g.fillStyle = '#fff5d8';
    g.fillText(label, X(mx - tip * 0.25), Z(mz));
  }
}, { ppu: 22, seed: 24 });

const timelineItems = [];
const openedItems = new Set();
const register = (x, handle, delay = 0) => { timelineItems.push({ x, handle, delay }); return handle; };

const actors = {
  kobeTeen: null, kobeCoach: null, teammateBig: null, kobeEightCh2: null,
  kobeDynasty: null, trainerDoc: null, kobeAchilles: null, kobeSixty: null,
  kobeFatherEnd: null, gigiDaughter: null, kobeEightEnd: null,
};

function placeCutout(img, { x, z, height = 3.6, yaw = 0, cross = false, flipX = false, glow = null, glowColor = '#fdb927', delay = 0, parent = null, order = null } = {}) {
  const node = imageCard(img, { height, paper: H.paper, thickness: 0.08, rim: 0, flipX, cross, glow, glowColor, glowIntensity: 0.45, maxPx: 1024 });
  const handle = popup(null, null, { x, z, yaw, node, height, parent, order, level: true });
  if (!parent) register(x, handle, delay);
  return { handle, node };
}

function placePuppet(name, { x, z, height = 3.6, yaw = 0, delay = 0, parent = null, order = null } = {}) {
  const rig = rigManifest[name], pImgs = puppetImgs[name];
  const [W, Hpx] = rig.canvas;
  const s = height / Hpx;
  const root = new THREE.Group();
  const baseGroup = new THREE.Group();
  root.add(baseGroup);
  const mountPart = (key, zOffset, thickness, maxPx) => {
    const partSpec = rig.parts[key];
    if (!partSpec || partSpec.empty) return new THREE.Group();
    const { bbox: [x0, y0, x1, y1], pivot: [px, py] } = partSpec;
    const card = imageCard(pImgs[key], { height: (y1 - y0) * s, paper: H.paper, thickness, rim: 0, maxPx });
    const piv = new THREE.Group();
    piv.position.set((px - W / 2) * s, (Hpx - py) * s, zOffset);
    card.position.set(((x0 + x1) / 2 - px) * s, (py - y1) * s, 0);
    piv.add(card);
    baseGroup.add(piv);
    return piv;
  };
  const body = mountPart('body', 0.0, 0.044, 1024);
  const armL = mountPart('arm_l', 0.036, 0.028, 512);
  const armR = mountPart('arm_r', 0.040, 0.028, 512);
  const head = mountPart('head', 0.056, 0.030, 512);
  head.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  const handle = popup(null, null, { x, z, yaw, node: root, height, parent, order, level: true });
  if (!parent) register(x, handle, delay);
  return { name, handle, node: root, baseGroup, parts: { body, head, armL, armR }, poses: {}, activePose: 'base', swapTime: -99, baseX: x };
}

function attachPoses(actor, specs) {
  for (const { key, img, height, offsetX = 0, offsetY = 0, flipX = false } of specs) {
    const grp = new THREE.Group();
    const card = imageCard(img, { height, paper: H.paper, thickness: 0.056, rim: 0, flipX, maxPx: 1024 });
    grp.add(card);
    grp.position.set(offsetX, offsetY, 0.01);
    grp.visible = false;
    actor.node.add(grp);
    actor.poses[key] = grp;
  }
}

function setPose(actor, poseKey, t = 0) {
  if (!actor || actor.activePose === poseKey) return;
  const target = (poseKey === 'base' || !actor.poses[poseKey]) ? 'base' : poseKey;
  if (actor.baseGroup) actor.baseGroup.visible = (target === 'base');
  for (const [k, grp] of Object.entries(actor.poses)) {
    grp.visible = (k === target);
  }
  actor.activePose = target;
  actor.swapTime = t;
}
void paperMaterial;

// ---- Continuous Era Backdrops (always yaw: 0) --------------------------------------------------------------
{
  const addBackdrop = (cx, cz, w, h, paintFn, { glow = false, glowColor = '#fdb927' } = {}) => {
    const hdl = popup(P2.shape.rect(w, h), paintFn, { x: cx, z: cz, yaw: 0, edge: 0.06, res: 0.65 });
    if (glow) H.glowing(hdl.group);
    register(cx, hdl, 0.02);
    return hdl;
  };
  addBackdrop(-56, -12.8, 34, 15.5, (P) => {
    P.fill('#1b263a');
    P.parts((g, ink) => {
      g.fillStyle = ink('#2c4266');
      for (let x = -14; x <= 14; x += 4.5) g.fillRect(x - 1.2, 0, 2.4, 15.5);
    });
  });
  addBackdrop(-34.5, -12.4, 26, 15.5, (P) => {
    P.fill('#472273');
    P.parts((g, ink) => {
      g.fillStyle = ink('#fdb927');
      for (let i = -2; i <= 2; i++) g.fillRect(i * 4.5 - 1.2, 6.0, 2.4, 8.8);
    });
  });
  addBackdrop(-10.5, -12.4, 28, 15.5, (P) => {
    P.fill('#361a59');
    P.parts((g, ink) => {
      g.fillStyle = ink('#fdb927');
      g.beginPath(); g.arc(0, 4.0, 5.2, 0, Math.PI * 2); g.fill();
    });
  });
  addBackdrop(21.5, -12.6, 30, 15.5, (P) => {
    P.fill('#101218');
    P.parts((g, ink) => {
      g.fillStyle = ink('#2c3242');
      g.beginPath(); g.moveTo(0, 15.0); g.lineTo(-7.2, 0); g.lineTo(7.2, 0); g.closePath(); g.fill();
    });
  });
  addBackdrop(50.5, -12.4, 28, 15.5, (P) => {
    P.fill('#3d1c66');
    P.parts((g, ink) => {
      g.fillStyle = ink('#fdb927');
      g.beginPath(); g.arc(0, 2.8, 6.2, 0, Math.PI * 2); g.fill();
    });
  });
  addBackdrop(81.5, -12.8, 34, 15.5, (P) => {
    P.fill('#160d29');
    P.parts((g, ink) => {
      g.fillStyle = ink('#fdb927');
      g.beginPath(); g.arc(2, 2.5, 6.4, 0, Math.PI * 2); g.fill();
    });
  }, { glow: true, glowColor: '#ffd466' });
}

// ---- Ch1: 04:00 A.M. Empty Cold Gym (X: -62 .. -46) --------------------------------------------------------
{
  const desk = prismFold([[-1.7, -0.75], [1.7, -0.75], [1.7, 0.75], [-1.7, 0.75]], {
    h: 1.4, roof: 'flat', center: true, paper: H.paper, seed: 108,
    paints: { wall: (P) => P.fill('#283b5a'), roof: (P) => P.fill('#7c92b4') },
  });
  register(-55.8, popup(null, null, { x: -55.8, z: -4.2, node: desk, height: 1.4, level: true }), 0.07);
  const clk = placeCutout(imgs.prop_4am_clock, { x: -55.8, z: -4.1, height: 1.85, yaw: 0, glow: true, glowColor: '#fdb927', delay: 0.10 });
  clk.handle.group.position.y = 1.4;

  const hoopPost = prismFold([[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]], {
    h: 3.1, roof: 'flat', center: true, paper: H.paper, seed: 112,
    paints: { wall: (P) => P.fill('#39465c'), roof: (P) => P.fill('#8a9cb8') },
  });
  register(-48.6, popup(null, null, { x: -48.6, z: -3.6, node: hoopPost, height: 3.1, level: true }), 0.08);
  const hoopH = placeCutout(imgs.prop_hoop, { x: -48.6, z: -3.3, height: 2.55, yaw: -0.10, delay: 0.11 });
  hoopH.handle.group.position.y = 3.0;
  actors.hoopCh1 = hoopH;

  // Volumetric cardstock basketball disc for Chapter 1 parabolic jump-shot & swish animation
  const ballTexCanvas = document.createElement('canvas');
  ballTexCanvas.width = 256; ballTexCanvas.height = 256;
  const bg = ballTexCanvas.getContext('2d');
  bg.fillStyle = '#d96624';
  bg.beginPath(); bg.arc(128, 128, 122, 0, Math.PI * 2); bg.fill();
  bg.strokeStyle = '#1f1812'; bg.lineWidth = 10; bg.stroke();
  bg.lineWidth = 7;
  bg.beginPath(); bg.moveTo(128, 8); bg.lineTo(128, 248); bg.stroke();
  bg.beginPath(); bg.moveTo(8, 128); bg.lineTo(248, 128); bg.stroke();
  bg.beginPath(); bg.arc(38, 128, 72, -1.05, 1.05); bg.stroke();
  bg.beginPath(); bg.arc(218, 128, 72, Math.PI - 1.05, Math.PI + 1.05); bg.stroke();
  const ballTex = new THREE.CanvasTexture(ballTexCanvas);
  ballTex.colorSpace = THREE.SRGBColorSpace;
  const ballGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.065, 24);
  ballGeo.rotateX(Math.PI / 2);
  const ballMat = paperMaterial({ map: ballTex, paper: H.paper, roughness: 0.94 });
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.castShadow = true;
  ballMesh.visible = false;
  H.scene.add(ballMesh);
  actors.flyingBall = ballMesh;

  actors.kobeTeen = placePuppet('kobe_teen', { x: -52.2, z: -0.2, height: 3.65, yaw: 0.06, delay: 0.12 });
  attachPoses(actors.kobeTeen, [
    { key: 'shoot_load', img: poseImgs.pose_teen_shoot_load, height: 3.74 },
    { key: 'shoot_release', img: poseImgs.pose_teen_shoot_release, height: 4.14 },
  ]);
}

// ---- Ch2: 2000–02 Purple & Gold Three-Peat (X: -40 .. -25) -------------------------------------------------
{
  const plinth = prismFold([[-2.4, -0.95], [2.4, -0.95], [2.4, 0.95], [-2.4, 0.95]], {
    h: 1.25, roof: 'flat', center: true, paper: H.paper, seed: 201,
    paints: { wall: (P) => P.fill('#4f2683'), roof: (P) => P.fill('#fdb927') },
  });
  register(-34.2, popup(null, null, { x: -34.2, z: -3.6, node: plinth, height: 1.25, level: true }), 0.08);
  const tropH = placeCutout(imgs.prop_trophies, { x: -34.2, z: -3.5, height: 1.85, yaw: 0, delay: 0.11 });
  tropH.handle.group.position.y = 1.25;

  actors.kobeCoach = placePuppet('kobe_coach', { x: -38.0, z: -0.2, height: 3.55, yaw: 0.12, delay: 0.10 });
  actors.kobeEightCh2 = placePuppet('kobe_teen', { x: -34.2, z: -0.1, height: 3.65, yaw: 0.02, delay: 0.12 });
  actors.teammateBig = placePuppet('teammate_big', { x: -30.2, z: -0.2, height: 3.90, yaw: -0.14, delay: 0.14 });
}

// ---- Ch3: 2009–10 Solo Redemption #24 (X: -16 .. -2) ------------------------------------------------------
{
  const pillarL = prismFold([[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]], {
    h: 3.8, roof: 'flat', center: true, paper: H.paper, seed: 301,
    paints: { wall: (P) => P.fill('#4f2683'), roof: (P) => P.fill('#fdb927') },
  });
  const pillarR = prismFold([[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]], {
    h: 4.5, roof: 'flat', center: true, paper: H.paper, seed: 302,
    paints: { wall: (P) => P.fill('#4f2683'), roof: (P) => P.fill('#fdb927') },
  });
  register(-14.2, popup(null, null, { x: -14.2, z: -3.8, node: pillarL, height: 3.8, level: true }), 0.07);
  register(-7.2, popup(null, null, { x: -7.2, z: -3.8, node: pillarR, height: 4.5, level: true }), 0.09);

  const banner24 = popup(P2.shape.rect(7.2, 1.3), (P) => {
    P.fill('#4f2683');
    P.parts((g, ink) => {
      g.fillStyle = ink('#fdb927');
      g.save(); g.scale(1, -1);
      g.font = 'bold 0.56px "Segoe UI", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('#24 BACK-TO-BACK FINALS', 0, -0.65);
      g.restore();
    });
  }, { x: -10.7, z: -3.5, yaw: 0, edge: 0.06 });
  banner24.group.position.y = 4.2;
  register(-10.7, banner24, 0.11);

  actors.kobeDynasty = placePuppet('kobe_dynasty', { x: -10.6, z: -0.1, height: 3.70, yaw: 0.02, delay: 0.12 });
  attachPoses(actors.kobeDynasty, [
    { key: 'roar', img: poseImgs.pose_dynasty_roar, height: 3.64 },
  ]);
}

// ---- Ch4: 2013 Torn Achilles Free Throws Spotlight (X: +14 .. +28) -----------------------------------------
{
  const ftPlinth = prismFold([[-1.05, -0.55], [1.05, -0.55], [1.05, 0.55], [-1.05, 0.55]], {
    h: 0.62, roof: 'flat', center: true, paper: H.paper, seed: 408,
    paints: { wall: (P) => P.fill('#232632'), roof: (P) => P.fill('#d89c56') },
  });
  register(22.0, popup(null, null, { x: 24.5, z: -3.2, node: ftPlinth, height: 0.62, level: true }), 0.09);
  const ballH = placeCutout(imgs.prop_free_throw_ball, { x: 24.5, z: -3.1, height: 0.92, yaw: -0.10, delay: 0.12 });
  ballH.handle.group.position.y = 0.62;

  actors.trainerDoc = placePuppet('trainer_doc', { x: 17.6, z: -0.2, height: 3.55, yaw: 0.18, delay: 0.10 });
  actors.kobeAchilles = placePuppet('kobe_achilles', { x: 21.8, z: -0.1, height: 3.70, yaw: -0.02, delay: 0.12 });
  attachPoses(actors.kobeAchilles, [
    { key: 'crouch', img: poseImgs.pose_achilles_crouch, height: 2.70 },
    { key: 'freethrow', img: poseImgs.pose_achilles_freethrow, height: 3.84 },
  ]);
  H.lamp(22.0, 9.0, -0.4, 3.2, 18);
}

// ---- Ch5: 2016 60-Point Finale & Mamba Out (X: +44 .. +58) -------------------------------------------------
{
  const banner60 = popup(P2.shape.rect(8.6, 1.5), (P) => {
    P.fill('#fdb927');
    P.parts((g, ink) => {
      g.fillStyle = ink('#2b124d');
      g.save(); g.scale(1, -1);
      g.font = 'bold 0.68px "Segoe UI", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('60 PTS · MAMBA OUT', 0, -0.75);
      g.restore();
    });
  }, { x: 50.5, z: -4.2, yaw: 0, edge: 0.06 });
  banner60.group.position.y = 3.5;
  register(50.5, banner60, 0.10);

  actors.kobeSixty = placePuppet('kobe_dynasty', { x: 50.5, z: -0.1, height: 3.70, yaw: 0.02, delay: 0.12 });
  attachPoses(actors.kobeSixty, [
    { key: 'roar', img: poseImgs.pose_dynasty_roar, height: 3.64 },
    { key: 'mic', img: poseImgs.pose_mamba_mic, height: 3.80 },
  ]);
  H.lamp(50.5, 8.2, -1.2, 2.4, 20);
}

// ---- Ch6: 2018–20 Dear Basketball & Purple-Gold Starlight Legacy (X: +72 .. +92) ---------------------------
{
  const stand = prismFold([[-2.0, -0.95], [2.0, -0.95], [2.0, 0.95], [-2.0, 0.95]], {
    h: 1.25, roof: 'flat', center: true, paper: H.paper, seed: 608,
    paints: { wall: (P) => P.fill('#4f2683'), roof: (P) => P.fill('#fff4da') },
  });
  register(82.5, popup(null, null, { x: 85.2, z: -3.2, node: stand, height: 1.25, level: true }), 0.08);
  const dearH = placeCutout(imgs.prop_dear_letter, { x: 85.2, z: -3.1, height: 2.45, yaw: -0.12, glow: true, glowColor: '#fdb927', delay: 0.12 });
  dearH.handle.group.position.y = 1.25;

  actors.gigiDaughter = placePuppet('gigi_daughter', { x: 76.2, z: -0.2, height: 3.15, yaw: 0.12, delay: 0.10 });
  actors.kobeEightEnd = placePuppet('kobe_teen', { x: 79.4, z: -0.2, height: 3.60, yaw: 0.06, delay: 0.12 });
  actors.kobeFatherEnd = placePuppet('kobe_father', { x: 82.4, z: -0.1, height: 3.70, yaw: -0.04, delay: 0.14 });
  H.lamp(80.2, 7.2, 2.2, 3.6, 26);
}

// ---- Paper Life (Purple & Gold confetti + Legacy stars) ----------------------------------------------------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed: 24, wind: [0.5, 0.18], box: { w: 24, d: 18, h: 6.5 } });
life.motes({ count: 24, colors: ['#fdb927', '#ffffff', '#a26ae8'], size: [0.09, 0.16], speed: [0.22, 0.48] });
life.fallers({ count: 16, cut: 'flake', colors: ['#fdb927', '#7b3fb5'], size: [0.14, 0.22], fall: [0.65, 1.1], sway: 0.28, tumble: 0.35, wind: 0.16 });

// ---- Camera & Synced Animation -----------------------------------------------------------------------------
function findActiveBeat(t) {
  for (const b of BEATS) {
    if (t >= b.t0 - 0.05 && t <= b.t1 + 0.05) return b;
  }
  return null;
}

const CAM_KEYS = [
  { t: 0.0, camX: BEATS[0].camX, camZ: BEATS[0].camZ, camDist: BEATS[0].camDist, camAzim: BEATS[0].camAzim, pitchDeg: BEATS[0].pitchDeg },
  ...BEATS.map((b) => ({
    t: (b.t0 + b.t1) * 0.5,
    camX: b.camX, camZ: b.camZ, camDist: b.camDist, camAzim: b.camAzim, pitchDeg: b.pitchDeg,
  })),
  { t: TOTAL_DUR, camX: BEATS[BEATS.length - 1].camX + 1.0, camZ: 0.6, camDist: 26.8, camAzim: 0.02, pitchDeg: 19.5 },
];

function evalCam(t) {
  let i = 0;
  while (i < CAM_KEYS.length - 2 && t > CAM_KEYS[i + 1].t) i++;
  const a = CAM_KEYS[i];
  const b = CAM_KEYS[Math.min(CAM_KEYS.length - 1, i + 1)];
  const u = smootherstep(0, 1, THREE.MathUtils.clamp((t - a.t) / Math.max(1e-4, b.t - a.t), 0, 1));
  const tx = THREE.MathUtils.lerp(a.camX, b.camX, u);
  const tz = THREE.MathUtils.lerp(a.camZ, b.camZ, u) - 0.5;
  const dist = THREE.MathUtils.lerp(a.camDist, b.camDist, u);
  const azim = THREE.MathUtils.lerp(a.camAzim, b.camAzim, u);
  const pitchDeg = THREE.MathUtils.lerp(a.pitchDeg, b.pitchDeg, u);
  const tgt = [tx, 2.45, tz];
  const pos = polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.06 });
  return { tgt, pos, yaw: azim, azim, dist, pitchDeg, x: tx, z: tz };
}

if (!flags.TEST) {
  checkContinuity(evalCam, { duration: TOTAL_DUR, fps: 24 });

  function applyMoodByX(camX) {
    if (camX < -42) H.mixMood('era_4am_cold', 'era_4am_cold', 0);
    else if (camX < -28) H.mixMood('era_4am_cold', 'era_purple_gold', smootherstep(-42, -28, camX));
    else if (camX < 6) H.mixMood('era_purple_gold', 'era_purple_gold', 0);
    else if (camX < 18) H.mixMood('era_purple_gold', 'era_achilles_spot', smootherstep(6, 18, camX));
    else if (camX < 34) H.mixMood('era_achilles_spot', 'era_achilles_spot', 0);
    else if (camX < 46) H.mixMood('era_achilles_spot', 'era_purple_gold', smootherstep(34, 46, camX));
    else if (camX < 62) H.mixMood('era_purple_gold', 'era_purple_gold', 0);
    else H.mixMood('era_purple_gold', 'era_starlight_legacy', smootherstep(62, 74, camX));
  }

  function sampleEnv(beat, t) {
    if (!beat || !beat.env || !beat.env.length || t < beat.t0 || t > beat.t1) return 0;
    const f = (t - beat.t0) * (beat.envFps || 24);
    const i0 = Math.max(0, Math.min(beat.env.length - 1, Math.floor(f)));
    const i1 = Math.min(beat.env.length - 1, i0 + 1);
    return beat.env[i0] * (1 - (f - i0)) + beat.env[i1] * (f - i0);
  }

  function animatePuppet(actor, t, dt, mode, env = 0, { phase = 0, faceYaw = 0, leanDir = 0, reactEnv = 0, poseParam = 0, limpU = 0 } = {}) {
    if (!actor || !actor.parts) return;
    const { head, armL, armR } = actor.parts;
    const g = actor.handle.group;
    const piv = actor.handle.pivot;
    const baseY = g.userData._baseY ?? (g.userData._baseY = g.position.y);
    let tArmL = -0.05, tArmR = 0.05, tHeadZ = 0, tHeadX = 0;
    let tBodyZ = 0, tBodyY = baseY, tBodyX = actor.baseX, tYaw = faceYaw, tLeanX = 0;
    let sX = 1.0, sY = 1.0;

    if (actor.activePose && actor.activePose !== 'base') {
      const pose = actor.activePose;
      if (pose === 'shoot_load') {
        const p = Math.min(1, poseParam / 0.26);
        const dip = Math.sin(p * Math.PI * 0.85);
        tBodyY = baseY - dip * 0.08;
        tBodyZ = -0.055;
        tYaw = 0.10;
        sX = 1.0 + dip * 0.045;
        sY = 1.0 - dip * 0.05;
      } else if (pose === 'shoot_release') {
        const p = Math.max(0, poseParam - 0.26); // 0..1.02
        const air = p <= 0.56 ? Math.sin((p / 0.56) * Math.PI) : 0;
        const land = (p > 0.56 && p <= 0.74) ? Math.sin(((p - 0.56) / 0.18) * Math.PI) : 0;
        tBodyY = baseY + air * 0.44 - land * 0.06;
        tBodyZ = +0.06 * air - 0.02 * (1 - air); // subtle Kobe fadeaway lean at apex
        tYaw = 0.08;
        sY = 1.0 + air * 0.04 - land * 0.05;
        sX = 1.0 - air * 0.02 + land * 0.04;
      } else if (pose === 'crouch') {
        const breath = Math.sin(t * 5.0 + phase);
        tBodyY = baseY;
        tBodyZ = Math.sin(t * 10.5) * 0.016 + Math.sin(t * 2.2) * 0.024;
        tLeanX = 0.05 + 0.025 * breath;
        tYaw = -0.06;
        sY = 1.0 + 0.024 * breath;
        sX = 1.0 - 0.015 * breath;
      } else if (pose === 'freethrow') {
        // Two smooth free-throw lift cycles synced with narrator (t ~ 141.55 and 145.15)
        const lift1 = Math.exp(-Math.pow((t - 141.75) / 0.48, 2));
        const lift2 = Math.exp(-Math.pow((t - 145.35) / 0.48, 2));
        const lift = Math.max(lift1, lift2);
        tBodyY = baseY + lift * 0.13;
        tBodyZ = -0.03 * lift + Math.sin(t * 2.4) * 0.014;
        tYaw = 0.06;
        sY = 1.0 + lift * 0.03;
      } else if (pose === 'roar') {
        const pulse = Math.abs(Math.sin(t * 4.4 + phase));
        tBodyY = baseY + 0.11 * pulse;
        tBodyZ = Math.sin(t * 3.1 + phase) * 0.065;
        tYaw = Math.sin(t * 2.1 + phase) * 0.11;
        sX = 1.03 - pulse * 0.03;
        sY = 0.98 + pulse * 0.04;
      } else if (pose === 'mic') {
        const e = Math.max(0.20, Math.pow(THREE.MathUtils.clamp(env, 0, 1), 0.72));
        tBodyY = baseY + e * 0.065 * Math.abs(Math.sin(t * 4.2 + phase));
        tBodyZ = Math.sin(t * 2.6 + phase) * (0.035 + 0.03 * e);
        tYaw = Math.sin(t * 1.9 + phase) * 0.12;
        tLeanX = 0.03 * e;
      }
    } else if (mode === 'limp_walk') {
      const stepPhase = t * 4.2;
      const limpHit = Math.max(0, Math.sin(stepPhase)); // alternating heavy left-ankle dip vs right step
      tBodyX = actor.baseX + 0.90 * limpU;
      tBodyY = baseY + Math.abs(Math.cos(stepPhase)) * 0.07 - limpHit * 0.04;
      tBodyZ = -0.10 * limpHit + 0.05 * (1 - limpHit);
      tYaw = 0.16;
      tLeanX = 0.08 * limpHit;
      tArmL = -0.22 - 0.25 * limpHit;
      tArmR = +0.28 + 0.22 * (1 - limpHit);
      tHeadZ = +0.08 * limpHit;
      tHeadX = +0.09;
    } else if (mode === 'speak' || mode === 'narrate_hero') {
      const amp = mode === 'speak' ? 1.0 : 0.72;
      const e = (mode === 'speak' ? Math.max(0.32, Math.pow(THREE.MathUtils.clamp(env, 0, 1), 0.65)) : Math.max(0.22, env)) * amp;
      const handSwap = 0.5 + 0.5 * Math.sin(t * 1.85 + phase);
      const lDom = 0.35 + 0.65 * handSwap;
      const rDom = 0.35 + 0.65 * (1.0 - handSwap);
      tArmL = -(0.14 + e * lDom * (0.48 + 0.42 * (0.5 + 0.5 * Math.sin(t * 6.8 + phase))));
      tArmR = +(0.14 + e * rDom * (0.46 + 0.40 * (0.5 + 0.5 * Math.sin(t * 6.1 + phase + 1.9))));
      tHeadZ = Math.sin(t * 4.5 + phase) * (0.05 + 0.12 * e) + Math.sin(t * 2.1 + phase) * 0.04;
      tHeadX = -0.03 * e + 0.03 * Math.sin(t * 5.8 + phase);
      tBodyZ = Math.sin(t * 3.4 + phase) * (0.045 * e + 0.015) + leanDir * 0.06;
      tYaw = faceYaw + Math.sin(t * 2.2 + phase) * (0.07 + 0.07 * e);
      tLeanX = 0.05 * e;
      const bounce = e * Math.abs(Math.sin(t * 6.4 + phase));
      tBodyY = baseY + bounce * 0.10;
      sY = 1.0 + bounce * 0.025;
      sX = 1.0 - bounce * 0.018;
    } else if (mode === 'achilles_focus') {
      const riseU = THREE.MathUtils.clamp((t - 134.0) / 1.4, 0, 1);
      tArmL = -0.14 + Math.sin(t * 2.1) * 0.05;
      tArmR = +0.16 + Math.sin(t * 2.3 + 1.1) * 0.05;
      tHeadX = +0.06 * (1 - riseU) - 0.04;
      tHeadZ = Math.sin(t * 2.2) * 0.04;
      tBodyZ = Math.sin(t * 2.8) * 0.035;
      tBodyY = baseY - (1.0 - riseU) * 0.22;
    } else {
      // Lively organic idle breathing + asymmetrical weight shift + reactive nodding when partner speaks
      const breath = Math.sin(t * 2.4 + phase);
      const rBoost = reactEnv > 0.25 ? reactEnv : 0;
      tArmL = -0.09 + Math.sin(t * 2.1 + phase) * 0.08 - rBoost * 0.12;
      tArmR = +0.11 + Math.sin(t * 1.85 + phase + 1.4) * 0.07 + rBoost * 0.10;
      tHeadZ = Math.sin(t * 2.1 + phase) * 0.065 + Math.sin(t * 5.2 + phase) * 0.04 * rBoost;
      tHeadX = -0.05 * Math.max(0, Math.sin(t * 4.8 + phase)) * rBoost;
      tBodyZ = Math.sin(t * 1.5 + phase) * 0.032 + leanDir * 0.03;
      tYaw = faceYaw + Math.sin(t * 1.35 + phase) * 0.075;
      tBodyY = baseY + Math.max(0, breath) * 0.035;
      sY = 1.0 + breath * 0.014;
    }

    // Crisp papercraft swap-pop micro-elasticity on every pose transition
    const swapAge = t - (actor.swapTime ?? -99);
    if (swapAge >= 0 && swapAge < 0.16) {
      const pu = swapAge / 0.16;
      const pop = Math.sin(pu * Math.PI);
      sX += 0.07 * pop;
      sY -= 0.06 * pop;
    }

    const k = 1 - Math.exp(-dt * 15);
    if (!actor.activePose || actor.activePose === 'base') {
      armL.rotation.z += (tArmL - armL.rotation.z) * k;
      armR.rotation.z += (tArmR - armR.rotation.z) * k;
      head.rotation.z += (tHeadZ - head.rotation.z) * k;
      head.rotation.x += (tHeadX - head.rotation.x) * k;
    }
    piv.rotation.z += (tBodyZ - piv.rotation.z) * k;
    piv.rotation.y += (tYaw - piv.rotation.y) * k;
    piv.rotation.x += (tLeanX - piv.rotation.x) * k;
    g.position.y += (tBodyY - g.position.y) * k;
    g.position.x += (tBodyX - g.position.x) * k;
    g.scale.x += (sX - g.scale.x) * k;
    g.scale.y += (sY - g.scale.y) * k;
  }

  H.setCameraController((t, dt, ctx) => {
    const c = evalCam(t);
    ctx.target.set(...c.tgt);
    ctx.camera.position.set(...c.pos);
    ctx.camera.lookAt(ctx.target);
    ctx.setFocus(c.tgt[0], 1.6, c.tgt[2] - 0.5);
    ctx.fitShadow(ctx.lights, ctx.target);
    applyMoodByX(c.tgt[0]);
  });

  H.onStep((t, dt) => {
    const camX = evalCam(t).tgt[0];
    for (const item of timelineItems) {
      if (!openedItems.has(item) && camX + 28 >= item.x) {
        openedItems.add(item);
        H.fold(item.handle, true, item.delay);
      }
    }
    const beat = findActiveBeat(t);
    const bid = beat?.id || '';
    const env = sampleEnv(beat, t);

    // Ch1: Jump-shot gather -> overhead gooseneck release -> parabolic swish into hoop
    const activeShotT = SHOT_TIMES.find((ts) => t >= ts && t <= ts + 2.28);
    const shotDt = activeShotT !== undefined ? (t - activeShotT) : -1;
    let teenPose = 'base';
    if (shotDt >= 0 && shotDt < 0.26) teenPose = 'shoot_load';
    else if (shotDt >= 0.26 && shotDt < 1.28) teenPose = 'shoot_release';
    setPose(actors.kobeTeen, teenPose, t);

    animatePuppet(
      actors.kobeTeen, t, dt,
      (bid === 'b_ch1_act_teen' || bid === 'b_ch1_act_800') ? 'speak' : ((bid === 'b_hook' || bid === 'b_ch1_a') ? 'narrate_hero' : 'listen'),
      env, { phase: 0.4, poseParam: shotDt, faceYaw: (shotDt < 0 && bid !== 'b_ch1_act_teen') ? 0.06 : 0 }
    );
    if (actors.flyingBall) {
      const b = actors.flyingBall;
      if (shotDt >= 0.26) {
        b.visible = true;
        const rimX = -48.50, rimY = 4.28, rimZ = -3.14;
        const handX = -51.62, handY = 4.30, handZ = -0.22;
        if (shotDt < 1.15) {
          const u = (shotDt - 0.26) / 0.89;
          b.position.set(
            THREE.MathUtils.lerp(handX, rimX, u),
            THREE.MathUtils.lerp(handY, rimY, u) + 2.20 * 4.0 * u * (1.0 - u),
            THREE.MathUtils.lerp(handZ, rimZ, u)
          );
          b.rotation.z = -u * Math.PI * 3.8;
        } else if (shotDt < 1.48) {
          const u = (shotDt - 1.15) / 0.33;
          b.position.set(rimX, THREE.MathUtils.lerp(rimY, 2.75, u), rimZ + 0.08);
          b.rotation.z -= dt * 5.0;
          if (actors.hoopCh1) actors.hoopCh1.handle.pivot.rotation.x = Math.sin(u * Math.PI * 3.0) * (1.0 - u) * 0.16;
        } else {
          if (actors.hoopCh1) actors.hoopCh1.handle.pivot.rotation.x = 0;
          const u = shotDt - 1.48;
          let by = 0.24;
          if (u < 0.14) by = THREE.MathUtils.lerp(2.75, 0.24, u / 0.14);
          else if (u < 0.54) { const bu = (u - 0.14) / 0.40; by = 0.24 + 1.02 * 4.0 * bu * (1.0 - bu); }
          else { const bu = Math.min(1, (u - 0.54) / 0.26); by = 0.24 + 0.44 * 4.0 * bu * (1.0 - bu); }
          b.position.set(THREE.MathUtils.lerp(rimX, -49.6, u / 0.80), by, THREE.MathUtils.lerp(rimZ + 0.08, -1.75, u / 0.80));
          b.rotation.z -= dt * 3.0;
        }
      } else {
        b.visible = false;
        if (actors.hoopCh1) actors.hoopCh1.handle.pivot.rotation.x = 0;
      }
    }

    // Ch2: Coach, #8 Kobe & Shaq reacting dynamically to each other
    animatePuppet(actors.kobeCoach, t, dt, bid === 'b_ch2_act_dynasty' ? 'speak' : 'listen', env, {
      phase: 0.7, faceYaw: bid === 'b_ch2_act_big' ? 0.18 : 0.06, leanDir: bid === 'b_ch2_act_dynasty' ? 0.5 : 0,
      reactEnv: bid === 'b_ch2_act_big' ? env : 0,
    });
    animatePuppet(actors.kobeEightCh2, t, dt, bid === 'b_ch2_a' ? 'narrate_hero' : 'listen', env, {
      phase: 1.3, faceYaw: bid === 'b_ch2_act_big' ? 0.16 : (bid === 'b_ch2_act_dynasty' ? -0.16 : 0),
      reactEnv: (bid === 'b_ch2_act_big' || bid === 'b_ch2_act_dynasty') ? env : 0,
    });
    animatePuppet(actors.teammateBig, t, dt, bid === 'b_ch2_act_big' ? 'speak' : 'listen', env, {
      phase: 0.9, faceYaw: bid === 'b_ch2_act_dynasty' ? -0.18 : -0.06, leanDir: bid === 'b_ch2_act_big' ? -0.45 : 0,
      reactEnv: bid === 'b_ch2_act_dynasty' ? env : 0,
    });

    // Ch3: #24 Dynasty roar on climactic beat line (t >= 106.0)
    const dynastyPose = (bid === 'b_ch3_act_24' && t >= 106.0) ? 'roar' : 'base';
    setPose(actors.kobeDynasty, dynastyPose, t);
    animatePuppet(actors.kobeDynasty, t, dt, bid === 'b_ch3_act_24' ? 'speak' : (bid === 'b_ch3_a' ? 'narrate_hero' : 'listen'), env, { phase: 1.1 });

    // Ch4: Achilles tear -> crouching ankle-clutch -> gritty stand -> two free throws -> limping exit walk
    let achPose = 'base';
    let achMode = 'listen';
    if (bid === 'b_ch4_a' && t >= 118.2) achPose = 'crouch';
    else if (bid === 'b_ch4_act_doc') achPose = 'crouch';
    else if (bid === 'b_ch4_act_achilles' && t < 134.0) achPose = 'crouch';
    else if (bid === 'b_ch4_b' && t >= 140.0 && t < 148.0) achPose = 'freethrow';
    setPose(actors.kobeAchilles, achPose, t);

    if (bid === 'b_ch4_act_achilles') achMode = t < 134.0 ? 'speak' : 'achilles_focus';
    else if (bid === 'b_ch4_b' && t >= 148.0) achMode = 'limp_walk';
    else if (bid === 'b_ch4_a' || bid === 'b_ch4_b') achMode = 'achilles_focus';

    const limpU = bid === 'b_ch4_b' && t >= 148.0 ? THREE.MathUtils.clamp((t - 148.0) / 6.0, 0, 1) : 0;
    animatePuppet(actors.trainerDoc, t, dt, bid === 'b_ch4_act_doc' ? 'speak' : 'listen', env, {
      phase: 0.3, faceYaw: bid === 'b_ch4_act_doc' ? 0.22 : 0.12,
      leanDir: bid === 'b_ch4_act_doc' ? +0.9 : 0,
      reactEnv: bid === 'b_ch4_act_achilles' ? env : 0,
    });
    animatePuppet(actors.kobeAchilles, t, dt, achMode, env, { phase: 0.6, limpU });

    // Ch5: 60-Point roar -> Mamba Out microphone farewell
    let sixtyPose = 'base';
    if (bid === 'b_ch5_a' && t >= 161.5 && t <= 169.0) sixtyPose = 'roar';
    else if (bid === 'b_ch5_act_out') sixtyPose = 'mic';
    setPose(actors.kobeSixty, sixtyPose, t);
    animatePuppet(actors.kobeSixty, t, dt, bid === 'b_ch5_act_out' ? 'speak' : (bid === 'b_ch5_a' ? 'narrate_hero' : 'listen'), env, { phase: 0.8 });

    // Ch6: Gigi & Father Kobe warm interaction
    animatePuppet(actors.gigiDaughter, t, dt, bid === 'b_ch6_act_gigi' ? 'speak' : 'listen', env, {
      phase: 1.5, faceYaw: 0.14, leanDir: bid === 'b_ch6_act_gigi' ? 0.35 : 0,
      reactEnv: bid === 'b_ch6_act_dear' ? env : 0,
    });
    animatePuppet(actors.kobeEightEnd, t, dt, 'listen', 0, {
      phase: 0.5, faceYaw: bid === 'b_ch6_act_gigi' ? -0.10 : 0.06,
      reactEnv: (bid === 'b_ch6_act_gigi' || bid === 'b_ch6_act_dear') ? env : 0,
    });
    animatePuppet(actors.kobeFatherEnd, t, dt, bid === 'b_ch6_act_dear' ? 'speak' : (bid === 'b_ch6_finale' ? 'narrate_hero' : 'listen'), env, {
      phase: 0.2, faceYaw: bid === 'b_ch6_act_gigi' ? -0.18 : 0,
      reactEnv: bid === 'b_ch6_act_gigi' ? env : 0,
    });

    life.update(dt, H.target);
    if (window.__updateHud) window.__updateHud(t, beat);
  });

  H.onRestart(() => {
    openedItems.clear();
    life.reset(H.target);
    if (actors.flyingBall) actors.flyingBall.visible = false;
    if (actors.hoopCh1) actors.hoopCh1.handle.pivot.rotation.set(0, 0, 0);
    for (const a of Object.values(actors)) {
      if (a && a.parts) {
        setPose(a, 'base', 0);
        a.swapTime = -99;
        a.handle.group.position.x = a.baseX;
        a.handle.group.scale.set(1, 1, 1);
        a.parts.armL.rotation.set(0, 0, 0); a.parts.armR.rotation.set(0, 0, 0);
        a.parts.head.rotation.set(0, 0, 0); a.handle.pivot.rotation.set(0, 0, 0);
      }
    }
  });
}

H.start();

if (!flags.TEST && document.getElementById('hud')) {
  const btnPlay = document.getElementById('btn-play'), btnRestart = document.getElementById('btn-restart');
  const scrub = document.getElementById('scrub'), timecode = document.getElementById('timecode');
  const subBox = document.getElementById('sub-box'), subSp = document.getElementById('sub-sp');
  const subEn = document.getElementById('sub-en'), subZh = document.getElementById('sub-zh');
  const audio = new Audio('./out/master_mix.wav'); audio.preload = 'auto'; let playing = false;
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  scrub.max = String(TOTAL_DUR);
  window.__updateHud = (t, beat) => {
    scrub.value = String(Math.min(TOTAL_DUR, t)); timecode.textContent = `${fmt(t)} / ${fmt(TOTAL_DUR)}`;
    if (beat) {
      subBox.style.display = 'block'; subSp.textContent = beat.speaker === 'narrator' ? '' : beat.speaker.replace('_', ' ').toUpperCase();
      subEn.style.display = beat.en_text ? 'block' : 'none'; subEn.textContent = beat.en_text || ''; subZh.textContent = beat.zh_text || '';
    } else subBox.style.display = 'none';
  };
  const jumpTo = (sec) => { window.__papercraft.restart(); window.__papercraft.step(Math.max(0.05, sec), 24); audio.currentTime = sec; if (playing) { window.__papercraft.resume(); audio.play().catch(() => {}); } };
  btnPlay.addEventListener('click', () => {
    if (!playing) { playing = true; btnPlay.textContent = '⏸ 暫停'; btnPlay.classList.add('active'); window.__papercraft.resume(); audio.currentTime = window.__papercraft.time; audio.play().catch(() => {}); }
    else { playing = false; btnPlay.textContent = '▶ 播放故事'; btnPlay.classList.remove('active'); audio.pause(); window.__papercraft.step(0.001, 24); }
  });
  btnRestart.addEventListener('click', () => { playing = false; btnPlay.textContent = '▶ 播放故事'; btnPlay.classList.remove('active'); audio.pause(); audio.currentTime = 0; window.__papercraft.restart(); window.__papercraft.resume(); });
  scrub.addEventListener('input', () => jumpTo(parseFloat(scrub.value)));
  document.querySelectorAll('[data-ch]').forEach((btn) => btn.addEventListener('click', () => { const b = BEATS.find((x) => x.chapter === btn.getAttribute('data-ch')); if (b) jumpTo(b.t0); }));
}
