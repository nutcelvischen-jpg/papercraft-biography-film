/*
 * Modular Starter Scene for 3D Papercraft Biography Films
 * Drop into project root alongside papercraft's lib/, harness.js, timeline.json & assets/.
 * Choose a distinct timeline motif & floor plaque style from references/timeline-styles.md!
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

const PROP_NAMES = [
  // Add cutout filenames without .png
];
const POSE_NAMES = [
  // Optional action-pose replacement cutout filenames without .png (e.g. pose_hero_crouch)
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

const CUSTOM_MOODS = {
  ...MOODS,
  era_roots: {
    key: '#ffe2b6', ki: 3.00, dir: [-0.74, 0.94, 0.56],
    fill: '#d9c5a2', fi: 0.95,
    sky: '#fff2db', skyG: '#6e583e', si: 0.54,
    leak: '#6b4d2a', wrap: 0.32, glow: 0.90, lamp: 1.5,
    post: { exposure: 0.90, tint: [1.02, 1.00, 0.96], saturation: 0.72, haze: '#cbb89c', hazeStart: 44, hazeEnd: 120, hazeAmount: 0.16 },
  },
  era_legacy: {
    key: '#ffe0ab', ki: 3.10, dir: [-0.74, 0.92, 0.58],
    fill: '#f0dec0', fi: 0.96,
    sky: '#fff5e0', skyG: '#8f724d', si: 0.56,
    leak: '#7c552c', wrap: 0.32, glow: 1.45, lamp: 2.4,
    post: { exposure: 0.89, tint: [1.03, 1.01, 0.97], saturation: 1.05, haze: '#e8d9be', hazeStart: 46, hazeEnd: 126, hazeAmount: 0.16 },
  },
};

const H = createHarness({
  ground: '#efe5d0',
  stock: '#f7f3ea',
  bounds: { x0: -84, x1: 112, z0: -38, z1: 28 },
  view: { pitch: 20, dist: 26, target: [-60, 2.45, 0.5], fov: 26 },
  testView: { dist: 24, target: [-52, 2.2, 0] },
  heroHeight: 3.6,
  autoOpen: false,
  roam: true,
  crossTurn: 22,
  mood: 'era_roots',
  moods: CUSTOM_MOODS,
  light: {
    key: '#ffe2b6', keyIntensity: 3.00, keyDir: [-0.74, 0.94, 0.56],
    fill: '#d9c5a2', fillIntensity: 0.95, fillDir: [0.45, 0.52, 1.0],
    sky: '#fff2db', ground: '#6e583e', skyIntensity: 0.54,
    leak: '#6b4d2a', softness: 0.25, maxPenumbra: 1.3, shadowExtent: 46, distance: 92, mapSize: 4096,
  },
  lens: {
    focusBand: 0.48, ramp: 0.28, maxBlur: 11,
    haze: '#cbb89c', hazeStart: 44, hazeEnd: 120, hazeAmount: 0.16,
    tint: [1.02, 1.00, 0.96], saturation: 0.85, greenDesat: 0.0, exposure: 0.90, contrast: 1.14,
  },
});

const { THREE, flags } = H;
const popup = (pts, paint, o = {}) => H.popup(pts, paint, o);

// Customize floor ground zones, bespoke timeline curve/trace, and floor plaques here
H.printGround(({ g, ppu, X, Z, washes, torn }) => {
  washes(['#efe5d0', '#e5dac2', '#f4ede0']);
  // Replace with subject-specific path + plaques from references/timeline-styles.md
});

const timelineItems = [];
const openedItems = new Set();
const register = (x, handle, delay = 0) => { timelineItems.push({ x, handle, delay }); return handle; };
const actors = {};

function placeCutout(img, { x, z, height = 3.6, yaw = 0, cross = false, flipX = false, glow = null, glowColor = '#f4ebd8', delay = 0, parent = null, order = null } = {}) {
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
void attachPoses; void setPose; void poseImgs;

// Always set explicit `yaw: 0` on wide front-facing banners, and flip text vertically with g.scale(1, -1)
const samplePlinth = prismFold([[-1.5, -0.8], [1.5, -0.8], [1.5, 0.8], [-1.5, 0.8]], {
  h: 1.2, roof: 'flat', center: true, paper: H.paper, seed: 101,
  paints: { wall: (P) => P.fill('#7c5234'), roof: (P) => P.fill('#d4be98') },
});
register(-53.0, popup(null, null, { x: -53.0, z: -3.5, node: samplePlinth, height: 1.2, level: true }), 0.08);
void paperMaterial;

// Place your cast & props per chapter (x = -60 .. +90)
if (PUPPET_NAMES.length > 0) {
  actors.lead = placePuppet(PUPPET_NAMES[0], { x: -52.5, z: -0.2, height: 3.65, yaw: 0.04, delay: 0.10 });
}

const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed: 64, wind: [0.55, 0.2], box: { w: 24, d: 18, h: 6.5 } });
life.motes({ count: 20, colors: ['#ffe5a8', '#ffffff'], size: [0.09, 0.15], speed: [0.22, 0.50] });

function findActiveBeat(t) {
  for (const b of BEATS) {
    if (t >= b.t0 - 0.05 && t <= b.t1 + 0.05) return b;
  }
  return null;
}

const CAM_KEYS = [
  { t: 0.0, camX: BEATS[0].camX, camZ: BEATS[0].camZ, camDist: BEATS[0].camDist, camAzim: BEATS[0].camAzim, pitchDeg: BEATS[0].pitchDeg },
  ...BEATS.map((b) => ({ t: (b.t0 + b.t1) * 0.5, camX: b.camX, camZ: b.camZ, camDist: b.camDist, camAzim: b.camAzim, pitchDeg: b.pitchDeg })),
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

function sampleEnv(beat, t) {
  if (!beat || !beat.env || !beat.env.length || t < beat.t0 || t > beat.t1) return 0;
  const f = (t - beat.t0) * (beat.envFps || 24);
  const i0 = Math.max(0, Math.min(beat.env.length - 1, Math.floor(f)));
  const i1 = Math.min(beat.env.length - 1, i0 + 1);
  return beat.env[i0] * (1 - (f - i0)) + beat.env[i1] * (f - i0);
}

function animatePuppet(actor, t, dt, mode, env = 0, { phase = 0, faceYaw = 0, leanDir = 0, reactEnv = 0, walkOffset = 0 } = {}) {
  if (!actor || !actor.parts) return;
  const { head, armL, armR } = actor.parts;
  const g = actor.handle.group;
  const piv = actor.handle.pivot;
  const baseY = g.userData._baseY ?? (g.userData._baseY = g.position.y);
  let tArmL = -0.05, tArmR = 0.05, tHeadZ = 0, tHeadX = 0;
  let tBodyZ = 0, tBodyY = baseY, tBodyX = actor.baseX + walkOffset, tYaw = faceYaw, tLeanX = 0;
  let sX = 1.0, sY = 1.0;

  if (actor.activePose && actor.activePose !== 'base') {
    // Keep replacement poses organically alive (breathing, victory bounce, crouch tremor, speech sway)
    const p = actor.activePose;
    if (p === 'crouch') {
      const breath = Math.sin(t * 5.0 + phase);
      tBodyZ = Math.sin(t * 10.5) * 0.016 + Math.sin(t * 2.2) * 0.024;
      tLeanX = 0.05 + 0.025 * breath;
      sY = 1.0 + 0.024 * breath;
      sX = 1.0 - 0.015 * breath;
    } else if (p === 'celebrate' || p === 'roar') {
      const pulse = Math.abs(Math.sin(t * 4.4 + phase));
      tBodyY = baseY + 0.11 * pulse;
      tBodyZ = Math.sin(t * 3.1 + phase) * 0.065;
      tYaw = faceYaw + Math.sin(t * 2.1 + phase) * 0.11;
      sX = 1.03 - pulse * 0.03;
      sY = 0.98 + pulse * 0.04;
    } else {
      const e = Math.max(0.20, Math.pow(THREE.MathUtils.clamp(env, 0, 1), 0.72));
      tBodyY = baseY + e * 0.065 * Math.abs(Math.sin(t * 4.2 + phase));
      tBodyZ = Math.sin(t * 2.6 + phase) * (0.035 + 0.03 * e);
      tYaw = faceYaw + Math.sin(t * 1.9 + phase) * 0.12;
      tLeanX = 0.03 * e;
    }
  } else if (mode === 'limp_walk') {
    const stepPhase = t * 4.2;
    const limpHit = Math.max(0, Math.sin(stepPhase));
    tBodyY = baseY + Math.abs(Math.cos(stepPhase)) * 0.07 - limpHit * 0.04;
    tBodyZ = -0.10 * limpHit + 0.05 * (1 - limpHit);
    tYaw = faceYaw + 0.16;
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
  } else {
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

  const swapAge = t - (actor.swapTime ?? -99);
  if (swapAge >= 0 && swapAge < 0.16) {
    const pop = Math.sin((swapAge / 0.16) * Math.PI);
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

if (!flags.TEST) {
  checkContinuity(evalCam, { duration: TOTAL_DUR, fps: 24 });
  H.setCameraController((t, dt, ctx) => {
    const c = evalCam(t);
    ctx.target.set(...c.tgt);
    ctx.camera.position.set(...c.pos);
    ctx.camera.lookAt(ctx.target);
    ctx.setFocus(c.tgt[0], 1.6, c.tgt[2] - 0.5);
    ctx.fitShadow(ctx.lights, ctx.target);
    H.mixMood('era_roots', 'era_legacy', smootherstep(-40, 60, c.tgt[0]));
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
    const env = sampleEnv(beat, t);
    if (actors.lead) animatePuppet(actors.lead, t, dt, beat?.lang === 'en' ? 'speak' : 'narrate_hero', env);
    life.update(dt, H.target);
    if (window.__updateHud) window.__updateHud(t, beat);
  });

  H.onRestart(() => {
    openedItems.clear();
    life.reset(H.target);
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
    if (!playing) { playing = true; btnPlay.textContent = '⏸ Pause'; btnPlay.classList.add('active'); window.__papercraft.resume(); audio.currentTime = window.__papercraft.time; audio.play().catch(() => {}); }
    else { playing = false; btnPlay.textContent = '▶ Play'; btnPlay.classList.remove('active'); audio.pause(); window.__papercraft.step(0.001, 24); }
  });
  btnRestart.addEventListener('click', () => { playing = false; btnPlay.textContent = '▶ Play'; btnPlay.classList.remove('active'); audio.pause(); audio.currentTime = 0; window.__papercraft.restart(); window.__papercraft.resume(); });
  scrub.addEventListener('input', () => jumpTo(parseFloat(scrub.value)));
  document.querySelectorAll('[data-ch]').forEach((btn) => btn.addEventListener('click', () => { const b = BEATS.find((x) => x.chapter === btn.getAttribute('data-ch')); if (b) jumpTo(b.t0); }));
}
