// Pemetaan pose animasi prosedural (sendi rig kita) ke tulang humanoid VRM yang ter-normalisasi (T-pose, menghadap +Z).
// Dibuat tanpa ketergantungan THREE agar bisa diuji: kuaternion = [x, y, z, w].

export const ARM_DOWN = 1.52; // lengan turun mendekati posisi natural, bukan pose T
export const LEG_REF = 0.92;  // tinggi pinggul karakter prosedural saat berdiri

export const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
];
export const qInv = (q) => [-q[0], -q[1], -q[2], q[3]];
const axis = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
export const qx = (a) => axis(1, 0, 0, a);
export const qy = (a) => axis(0, 1, 0, a);
export const qz = (a) => axis(0, 0, 1, a);
export function qRotate(q, v) {
  const p = qMul(qMul(q, [v[0], v[1], v[2], 0]), qInv(q));
  return [p[0], p[1], p[2]];
}

// sx: +1 lengan kiri VRM (+x), -1 lengan kanan (-x). swing: ayun maju(-)/mundur(+). bend: tekuk siku (-: ke depan). splay: bukaan sisi.
export function armPose(sx, swing, bend, splay, f = -1) {
  // Pada normalized-bone VRM, arah sumbu bahu berlawanan dengan rig prosedural.
  // Tanda dibalik agar vektor lengan bergerak ke bawah, bukan terangkat.
  const down = qz(-f * sx * (ARM_DOWN - sx * splay));
  const upper = qMul(qx(f * swing), down);
  const lower = qMul(qMul(qInv(upper), qx(f * bend)), upper);
  return { upper, lower };
}

const set = (node, q) => { if (node) node.quaternion.set(q[0], q[1], q[2], q[3]); };

// b: { hips, spine, chest, head, leftUpperArm, ... } (node VRM), rig: sendi prosedural (rotation.x/y/z dan hips.position.y).
export function applyVrmPose(b, rig, restHipsY, f = -1, fl = f) {
  set(b.hips, qz(rig.hips.rotation.z));
  if (b.hips) b.hips.position.y = restHipsY * (rig.hips.position.y / LEG_REF);
  const sp = [rig.spine.rotation.x, rig.spine.rotation.y];
  set(b.spine, qMul(qx(sp[0] * 0.6), qy(sp[1] * 0.6)));
  set(b.chest, qMul(qx(sp[0] * 0.4), qy(sp[1] * 0.4)));
  set(b.head, qMul(qx(rig.head.rotation.x), qy(rig.head.rotation.y)));
  // rig kita: ls/le di sisi -x (kanan VRM), rs/re di sisi +x (kiri VRM)
  const r = armPose(-1, rig.ls.rotation.x, rig.le.rotation.x, rig.ls.rotation.z, f);
  const l = armPose(1, rig.rs.rotation.x, rig.re.rotation.x, rig.rs.rotation.z, f);
  set(b.rightUpperArm, r.upper); set(b.rightLowerArm, r.lower);
  set(b.leftUpperArm, l.upper); set(b.leftLowerArm, l.lower);
  // Sumbu lokal kaki VRM berlawanan dengan sumbu sendi prosedural: balik swing
  // supaya paha dan betis bergerak ke depan saat melangkah, bukan menekuk ke belakang.
  set(b.rightUpperLeg, qx(fl * rig.lh.rotation.x)); set(b.rightLowerLeg, qx(fl * rig.lk.rotation.x));
  set(b.leftUpperLeg, qx(fl * rig.rh.rotation.x)); set(b.leftLowerLeg, qx(fl * rig.rk.rotation.x));
}

export const BONE_NAMES = ['hips', 'spine', 'chest', 'head', 'leftUpperArm', 'leftLowerArm', 'rightUpperArm', 'rightLowerArm', 'leftUpperLeg', 'leftLowerLeg', 'rightUpperLeg', 'rightLowerLeg'];
