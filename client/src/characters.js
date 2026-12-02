import * as THREE from 'three';
import { PALETTE, ANIM } from '/shared/constants.js';
import { animeMat, glowMat, mixHex, Batch, faceTexture, shadowMaterial } from './anime.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (u) => u * u * (3 - 2 * u);
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const joint = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

const N = 15; let JV = 0;
const PUNCH_DUR = 0.42;
const EYES = [0x3b82f6, 0x22a06b, 0xd97706, 0xb83280, 0x7c3aed, 0x0ea5e9, 0xdc2626];

function pose(anim, phase, t, v, o, LEG) {
  o.fill(0);
  o[0] = LEG; o[5] = -0.08; o[6] = 0.08; o[7] = -0.15; o[8] = -0.15;
  if (anim === ANIM.WALK) {
    const s = Math.sin(phase), c = Math.cos(phase), a = clamp(v / 4.2, 0.55, 1.25);
    o[0] = LEG - 0.02 + Math.abs(c) * 0.03; o[1] = 0.05; o[13] = s * 0.1 * a;
    o[3] = s * 0.6 * a; o[4] = -s * 0.6 * a; o[7] = -0.35; o[8] = -0.35;
    o[9] = -s * 0.7 * a; o[10] = s * 0.7 * a;
    o[11] = Math.max(0, c) * 0.9 * a; o[12] = Math.max(0, -c) * 0.9 * a;
  } else if (anim === ANIM.RUN) {
    const s = Math.sin(phase), c = Math.cos(phase), a = clamp(v / 8, 0.6, 1.2);
    o[0] = LEG - 0.04 + Math.abs(c) * 0.05; o[1] = 0.22; o[2] = -0.15; o[13] = s * 0.18 * a;
    o[3] = s * 1.0 * a; o[4] = -s * 1.0 * a; o[7] = -1.2; o[8] = -1.2;
    o[9] = -s * 1.0 * a; o[10] = s * 1.0 * a;
    o[11] = 0.25 + Math.max(0, c) * 1.3 * a; o[12] = 0.25 + Math.max(0, -c) * 1.3 * a;
  } else if (anim === ANIM.JUMP) {
    const jf = (1 - clamp(JV / 7, -1, 1)) / 2; o[1] = -0.05; o[3] = -1.6 + 0.6 * jf; o[4] = -1.6 + 0.6 * jf; o[5] = -0.35 - 0.5 * jf; o[6] = 0.35 + 0.5 * jf; o[7] = -0.3; o[8] = -0.3;
    o[9] = -0.5 + 0.4 * jf; o[10] = 0.2 - 0.3 * jf; o[11] = 0.9 - 0.5 * jf; o[12] = 0.5 - 0.3 * jf;
  } else if (anim === ANIM.SIT) {
    o[0] = LEG * 0.6; o[1] = -0.04; o[2] = Math.sin(t * 0.8) * 0.04;
    o[3] = -0.5; o[4] = -0.5; o[7] = -0.9; o[8] = -0.9;
    o[9] = -1.5; o[10] = -1.5; o[11] = 1.5; o[12] = 1.5;
  } else {
    const b = Math.sin(t * 2.2);
    o[0] = LEG + b * 0.008; o[1] = 0.02; o[2] = Math.sin(t * 0.9) * 0.04;
    o[3] = b * 0.04; o[4] = -b * 0.04;
  }
}

function makeAnimator(root, rig, LEG, shadow) {
  const { hips, spine, head, ls, rs, le, re, lh, rh, lk, rk } = rig;
  const poses = [0, 1, 2, 3, 4].map(() => new Float32Array(N));
  const weights = new Float32Array(5);
  weights[0] = 1;
  const cur = new Float32Array(N);
  let ly = 0, phase = 0, speedEst = 0, yawEst = 0, bank = 0, lx = 0, lz = 0, lyaw = 0, hasLast = false, punchT = -1;

  function overlayPunch(dt) {
    if (punchT < 0) return;
    punchT += dt;
    const u = punchT / PUNCH_DUR;
    if (u >= 1) { punchT = -1; return; }
    const env = Math.min(1, u / 0.12, (1 - u) / 0.2);
    let rsx, rex, twist;
    if (u < 0.3) { const a = ease(u / 0.3); rsx = 0.9 * a; rex = -1.5 * a; twist = -0.5 * a; }
    else if (u < 0.55) { const a = ease((u - 0.3) / 0.25); rsx = 0.9 + (-1.6 - 0.9) * a; rex = -1.5 + 1.45 * a; twist = -0.5 + 1.05 * a; }
    else { const a = ease((u - 0.55) / 0.45); rsx = -1.6 * (1 - a); rex = -0.05 * (1 - a); twist = 0.55 * (1 - a); }
    const mix = (i, target) => { cur[i] += (target - cur[i]) * env; };
    mix(4, rsx); mix(8, rex); mix(13, twist);
    mix(3, -0.9); mix(7, -1.7); mix(5, -0.25); mix(6, 0.1);
    mix(1, cur[1] + 0.08);
  }

  function setAnim(anim, t, dt) {
    const d = Math.max(dt, 0.001);
    if (hasLast && dt > 0) {
      const S = root.scale.x || 1; const v = Math.hypot(root.position.x - lx, root.position.z - lz) / d / S; JV += ((root.position.y - ly) / d / S - JV) * (1 - Math.exp(-14 * d));
      if (v < 30) speedEst += (v - speedEst) * (1 - Math.exp(-10 * d));
      yawEst += (angleDiff(root.rotation.y, lyaw) / d - yawEst) * (1 - Math.exp(-8 * d));
    }
    lx = root.position.x; lz = root.position.z; ly = root.position.y; lyaw = root.rotation.y; hasLast = true;

    const k = 1 - Math.exp(-10 * d);
    for (let i = 0; i < 5; i++) weights[i] += ((i === anim ? 1 : 0) - weights[i]) * k;
    if (weights[ANIM.WALK] + weights[ANIM.RUN] > 0.02 && dt > 0) {
      const freq = speedEst * (1.8 - 0.35 * clamp((speedEst - 4.2) / 3.8, 0, 1));
      phase = (phase + dt * clamp(freq, 0, 14)) % (Math.PI * 2 * 1000);
    }
    cur.fill(0);
    for (let i = 0; i < 5; i++) {
      if (weights[i] < 0.002) continue;
      pose(i, phase, t, speedEst, poses[i], LEG);
      for (let j = 0; j < N; j++) cur[j] += poses[i][j] * weights[i];
    }
    overlayPunch(dt);

    const moveW = weights[ANIM.WALK] + weights[ANIM.RUN];
    bank += (clamp(-yawEst * 0.045, -0.2, 0.2) * moveW - bank) * (1 - Math.exp(-8 * d));
    hips.rotation.z = bank;
    hips.position.y = cur[0];
    spine.rotation.x = cur[1];
    spine.rotation.y = cur[13];
    head.rotation.x = cur[2];
    head.rotation.y = -cur[13] * 0.6;
    ls.rotation.set(cur[3], 0, cur[5]);
    rs.rotation.set(cur[4], 0, cur[6]);
    le.rotation.x = cur[7];
    re.rotation.x = cur[8];
    lh.rotation.x = cur[9];
    rh.rotation.x = cur[10];
    lk.rotation.x = cur[11];
    rk.rotation.x = cur[12];
    if (shadow) {
      shadow.position.y = 0.03 - root.position.y;
      shadow.scale.setScalar(1 / (1 + Math.max(0, root.position.y) * 1.5));
    }
  }

  return { setAnim, punch() { punchT = 0; }, isPunching: () => punchT >= 0 };
}

const LEG_ANIME = 0.92;

function buildAnime(look) {
  const f = look.g === 'f';
  const skinC = PALETTE.skin[look.skin], hairC = PALETTE.hair[look.hair], topC = PALETTE.top[look.top], botC = PALETTE.bottom[look.bottom];
  const accC = PALETTE.top[(look.top + 3) % PALETTE.top.length];
  const eyeC = EYES[(look.hair + look.skin * 2) % EYES.length];
  const accessory = (look.hair + look.top + look.bottom) % 4;
  const M = {
    skin: animeMat(skinC), hair: animeMat(hairC), hairLight: animeMat(mixHex(hairC, 0xffffff, 0.4)), hairDark: animeMat(mixHex(hairC, 0x000000, 0.25)),
    top: animeMat(topC), topDark: animeMat(mixHex(topC, 0x000000, 0.4)), shirt: animeMat(0xf4f1ea),
    bot: animeMat(botC), botDark: animeMat(mixHex(botC, 0x000000, 0.4)), white: animeMat(0xf2f2f2), dark: animeMat(0x23262f),
    sock: animeMat(0x2a2d3a), acc: glowMat(accC)
  };
  const LEG = LEG_ANIME;
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
  const cyl = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 8);
  const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);

  const root = new THREE.Group();
  const hips = joint(root, 0, LEG, 0);
  const spine = joint(hips);

  // pinggul lebih penuh agar tidak kurus
  const bH = new Batch();
  if (f) {
    bH.add(M.bot, cyl(0.17, 0.285, 0.2, 18), { y: -0.07, sz: 0.9 });
    bH.add(M.botDark, cyl(0.286, 0.292, 0.025, 18), { y: -0.165, sz: 0.9 });
    bH.add(M.acc, cyl(0.2865, 0.2865, 0.008, 18), { y: -0.14, sz: 0.9 });
  } else {
    bH.add(M.bot, cyl(0.17, 0.19, 0.2, 14), { y: -0.04, sz: 0.78 });
  }
  bH.add(M.dark, cyl(0.172, 0.172, 0.035, 14), { y: 0.05, sz: 0.78 });
  bH.add(M.acc, box(0.04, 0.03, 0.01), { y: 0.05, z: 0.125 });
  bH.build(hips);

  // badan atas lebih penuh: dada, pundak, dan jaket lebih lebar
  const bT = new Batch();
  bT.add(M.shirt, cyl(0.16, 0.17, 0.3, 16), { y: 0.17, sz: 0.74 });
  bT.add(M.shirt, cyl(0.195, 0.16, 0.26, 16), { y: 0.42, sz: 0.76 });
  bT.add(M.top, box(0.1, 0.4, 0.22), { x: 0.115, y: 0.35, z: 0.0 });
  bT.add(M.top, box(0.1, 0.4, 0.22), { x: -0.115, y: 0.35, z: 0.0 });
  bT.add(M.top, box(0.34, 0.42, 0.06), { y: 0.33, z: -0.095 });
  bT.add(M.topDark, cyl(0.11, 0.13, 0.07, 16), { y: 0.575 });
  bT.add(M.acc, box(0.012, 0.34, 0.012), { x: 0.052, y: 0.34, z: 0.108 });
  bT.add(M.acc, box(0.012, 0.34, 0.012), { x: -0.052, y: 0.34, z: 0.108 });
  if (f) { bT.add(M.shirt, sph(0.055), { x: 0.068, y: 0.41, z: 0.105 }); bT.add(M.shirt, sph(0.055), { x: -0.068, y: 0.41, z: 0.105 }); }
  bT.add(M.skin, cyl(0.05, 0.058, 0.1, 12), { y: 0.62 });
  if (accessory === 2) { bT.add(M.acc, cyl(0.095, 0.105, 0.07, 16), { y: 0.6 }); bT.add(M.acc, box(0.05, 0.2, 0.02), { x: 0.045, y: 0.5, z: 0.125, rz: 0.15 }); }
  if (accessory === 3) { bT.add(M.dark, box(0.27, 0.3, 0.11), { y: 0.33, z: -0.165 }); bT.add(M.acc, box(0.22, 0.02, 0.11), { y: 0.42, z: -0.166 }); }
  bT.build(spine);

  const head = joint(spine, 0, 0.64, 0);
  const bHead = new Batch();
  bHead.add(M.skin, sph(0.125, 20, 16), { y: 0.155, sy: 1.1 });
  bHead.add(M.skin, sph(0.078, 12, 10), { y: 0.075, z: 0.04, sx: 0.95 });
  for (const s of [-1, 1]) bHead.add(M.skin, sph(0.024, 8, 6), { x: s * 0.124, y: 0.15, sx: 0.6 });
  bHead.add(M.hair, new THREE.SphereGeometry(0.137, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), { y: 0.165, z: -0.006, sy: 1.1, rx: -0.6 });
  bHead.add(M.hairLight, new THREE.SphereGeometry(0.1385, 20, 3, 0, Math.PI * 2, Math.PI * 0.27, Math.PI * 0.07), { y: 0.165, z: -0.006, sy: 1.1, rx: -0.6 });
  const bang = (x, y, rz, sx, sy) => bHead.add(M.hair, cone(0.045, 0.12, 6), { x, y, z: 0.115 - Math.abs(x) * 0.35, rx: Math.PI, rz, sx: sx * 1.2, sy, sz: 0.55 });
  if (look.hs === 0) { bang(-0.07, 0.23, 0.35, 1, 1); bang(0, 0.235, 0.1, 1.1, 1.05); bang(0.065, 0.23, -0.4, 1, 1); bang(0.105, 0.2, -0.5, 0.8, 1.2); bang(-0.1, 0.205, 0.5, 0.8, 1.1); }
  else if (look.hs === 1) { bang(-0.045, 0.235, 0.12, 1, 1.05); bang(0.045, 0.235, -0.12, 1, 1.05); bang(-0.095, 0.215, 0.4, 0.9, 1.1); bang(0.095, 0.215, -0.4, 0.9, 1.1); }
  else { bang(-0.07, 0.235, 0.15, 1, 0.9); bang(0, 0.24, 0, 1.2, 0.9); bang(0.07, 0.235, -0.15, 1, 0.9); }
  for (const s of [-1, 1]) {
    bHead.add(M.hair, cap(0.026, look.hs === 0 ? 0.1 : 0.2), { x: s * 0.125, y: look.hs === 0 ? 0.1 : 0.04, z: 0.025, rz: s * 0.06 });
    bHead.add(M.hairDark, cone(0.03, 0.07, 6), { x: s * 0.128, y: look.hs === 0 ? 0.03 : -0.1, z: 0.025, rx: Math.PI });
  }
  if (look.hs === 0) {
    bHead.add(M.hair, box(0.26, 0.14, 0.07), { y: 0.06, z: -0.115 });
    bHead.add(M.hairDark, cone(0.04, 0.09, 6), { x: 0.0, y: 0.0, z: -0.12, rx: Math.PI });
  } else if (look.hs === 1) {
    bHead.add(M.hair, box(0.27, 0.62, 0.07), { y: -0.17, z: -0.115 });
    bHead.add(M.hairDark, cone(0.14, 0.14, 8), { y: -0.53, z: -0.115, rx: Math.PI, sz: 0.3 });
  } else {
    for (const s of [-1, 1]) {
      bHead.add(M.hair, cap(0.05, 0.36), { x: s * 0.175, y: 0.0, z: -0.03, rz: s * 0.22 });
      bHead.add(M.hairDark, cone(0.05, 0.1, 8), { x: s * 0.215, y: -0.27, z: -0.03, rx: Math.PI, rz: s * 0.22 });
      bHead.add(M.acc, sph(0.04, 8, 6), { x: s * 0.15, y: 0.17, z: -0.03 });
    }
    bHead.add(M.hair, box(0.26, 0.12, 0.07), { y: 0.07, z: -0.115 });
  }
  bHead.add(M.hair, cone(0.011, 0.09, 5), { y: 0.3, z: 0.03, rz: 0.4 });
  if (accessory === 1) {
    const band = new THREE.TorusGeometry(0.145, 0.012, 6, 20, Math.PI);
    bHead.add(M.dark, band, { y: 0.16, rz: 0, sy: 1.05 });
    for (const s of [-1, 1]) bHead.add(M.acc, cyl(0.04, 0.04, 0.035, 10), { x: s * 0.145, y: 0.14, rz: Math.PI / 2 });
  } else if (accessory === 2 || accessory === 0) {
    bHead.add(M.acc, box(0.035, 0.012, 0.012), { x: 0.09, y: 0.25, z: 0.1, rz: 0.4 });
  }
  bHead.build(head);
  const faceTex = faceTexture(eyeC, f);
  if (faceTex) {
    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false });
    faceMat.userData.own = true;
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.1275, 20, 16, Math.PI / 2 - 0.85, 1.7, 0.95, 1.3), faceMat);
    face.position.set(0, 0.155, 0);
    face.scale.set(1, 1.1, 1);
    head.add(face);
  }

  // lengan lebih tebal dan pundak lebih lebar
  const mkArm = (side) => {
    const sh = joint(spine, side * 0.225, 0.5, 0);
    const bA = new Batch();
    bA.add(M.top, sph(0.078, 12, 9), {});
    bA.add(M.top, cap(0.058, 0.17), { y: -0.14 });
    bA.add(M.acc, cyl(0.06, 0.06, 0.016, 12), { y: -0.235 });
    bA.build(sh);
    const el = joint(sh, 0, -0.28, 0);
    const bE = new Batch();
    bE.add(M.top, cap(0.05, 0.12), { y: -0.1 });
    bE.add(M.topDark, cyl(0.056, 0.056, 0.04, 12), { y: -0.2 });
    bE.add(M.skin, sph(0.052, 12, 9), { y: -0.265, sy: 1.15 });
    bE.add(M.skin, sph(0.023, 8, 6), { x: side * 0.032, y: -0.255, z: 0.028 });
    bE.build(el);
    return [sh, el];
  };
  // kaki lebih tebal: paha, betis, dan sepatu lebih penuh
  const mkLeg = (side) => {
    const hp = joint(hips, side * 0.1, 0, 0);
    const bL = new Batch();
    bL.add(f ? M.skin : M.bot, cap(0.085, 0.28), { y: -0.23 });
    if (f) bL.add(M.sock, cyl(0.088, 0.08, 0.2, 12), { y: -0.34 });
    bL.build(hp);
    const kn = joint(hp, 0, -0.45, 0);
    const bK = new Batch();
    bK.add(f ? M.sock : M.bot, cap(0.068, 0.25), { y: -0.215 });
    bK.add(M.white, box(0.13, 0.08, 0.29), { y: -0.425, z: 0.05 });
    bK.add(M.white, sph(0.062, 10, 7), { y: -0.43, z: 0.18, sy: 0.7 });
    bK.add(M.dark, box(0.136, 0.024, 0.31), { y: -0.465, z: 0.055 });
    bK.add(M.acc, box(0.136, 0.015, 0.1), { y: -0.41, z: 0.04 });
    bK.add(M.botDark, box(0.1, 0.065, 0.065), { y: -0.39, z: -0.04 });
    bK.build(kn);
    return [hp, kn];
  };
  const [ls, le] = mkArm(-1);
  const [rs, re] = mkArm(1);
  const [lh, lk] = mkLeg(-1);
  const [rh, rk] = mkLeg(1);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 16), shadowMaterial());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const rig = { hips, spine, head, ls, rs, le, re, lh, rh, lk, rk };
  return { root, rig, LEG };
}

function buildSimple(look) {
  const LEG = 0.82;
  const mat = (c) => animeMat(c);
  const root = new THREE.Group();
  const hips = joint(root, 0, LEG, 0);
  const spine = joint(hips);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 4, 10), mat(PALETTE.top[look.top]));
  body.position.y = 0.3; spine.add(body);
  const head = joint(spine, 0, 0.6, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mat(PALETTE.skin[look.skin]));
  skull.position.y = 0.22; head.add(skull);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.215, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(PALETTE.hair[look.hair]));
  hair.position.y = 0.23; head.add(hair);
  const arm = (side) => {
    const sh = joint(spine, side * 0.25, 0.5, 0);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.26, 4, 8), mat(PALETTE.top[look.top])); a.position.y = -0.18; sh.add(a);
    const el = joint(sh, 0, -0.3, 0);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.2, 4, 8), mat(PALETTE.skin[look.skin])); b.position.y = -0.14; el.add(b);
    return [sh, el];
  };
  const leg = (side) => {
    const hp = joint(hips, side * 0.11, 0, 0);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.25, 4, 8), mat(PALETTE.bottom[look.bottom])); a.position.y = -0.2; hp.add(a);
    const kn = joint(hp, 0, -0.4, 0);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.22, 4, 8), mat(PALETTE.bottom[look.bottom])); b.position.y = -0.2; kn.add(b);
    return [hp, kn];
  };
  const [ls, le] = arm(-1), [rs, re] = arm(1), [lh, lk] = leg(-1), [rh, rk] = leg(1);
  return { root, rig: { hips, spine, head, ls, rs, le, re, lh, rh, lk, rk }, LEG };
}

export function createCharacter(look) {
  let built;
  try { built = buildAnime(look); }
  catch (e) { console.warn('Karakter anime gagal dibuat, memakai model sederhana:', e); built = buildSimple(look); }
  const { root, rig, LEG } = built;
  const shadow = root.children.find((c) => c.geometry && c.geometry.type === 'CircleGeometry') || null;
  const anim = makeAnimator(root, rig, LEG, shadow);

  function dispose() {
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const m = o.material;
      if (m && m.map && !(m.map.userData && m.map.userData.shared)) m.map.dispose();
      if (m && m.userData && m.userData.own) m.dispose();
    });
  }

  return { group: root, rig, setAnim: anim.setAnim, punch: anim.punch, isPunching: anim.isPunching, dispose };
}

export function createNameTag(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,14,30,0.6)';
  g.beginPath();
  if (g.roundRect) g.roundRect(6, 8, 244, 48, 20); else g.rect(6, 8, 244, 48);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = 'bold 28px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 34, 230);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(1.9, 0.475, 1);
  sprite.position.y = 2.15;
  return sprite;
}
