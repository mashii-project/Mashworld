import { ARM_DOWN, armPose, qRotate, applyVrmPose } from '../client/src/vrm-pose.js';

let pass = 0, fail = 0;
const ok = (condition, label) => {
  if (condition) { pass++; console.log('  OK   ' + label); }
  else { fail++; console.log('  FAIL ' + label); }
};
for (const sx of [-1, 1]) {
  const { upper } = armPose(sx, 0, 0, 0);
  // Normalized VRM upper-arm child axis points inward in local space.
  const direction = qRotate(upper, [-sx, 0, 0]);
  ok(direction[1] < -0.85, `lengan ${sx < 0 ? 'kanan' : 'kiri'} mengarah ke bawah`);
}
const fake = () => ({
  quaternion: { x: 0, y: 0, z: 0, w: 1, set(x, y, z, w) { this.x=x; this.y=y; this.z=z; this.w=w; } },
  position: { y: 1 }
});
const bones = Object.fromEntries(['hips','spine','chest','head','rightUpperArm','rightLowerArm','leftUpperArm','leftLowerArm','rightUpperLeg','rightLowerLeg','leftUpperLeg','leftLowerLeg'].map(k => [k, fake()]));
const j = () => ({ rotation: { x: 0, y: 0, z: 0 }, position: { y: 0.92 } });
const rig = { hips:j(), spine:j(), chest:j(), head:j(), ls:j(), rs:j(), le:j(), re:j(), lh:j(), rh:j(), lk:j(), rk:j() };
rig.lh.rotation.x = 0.7; rig.lk.rotation.x = -0.4;
applyVrmPose(bones, rig, 1);
ok(bones.rightUpperLeg.quaternion.x < 0, 'rotasi kaki kanan dibalik sesuai sumbu VRM');
ok(bones.rightLowerLeg.quaternion.x > 0, 'rotasi betis kanan dibalik sesuai sumbu VRM');
ok(Number.isFinite(bones.hips.position.y), 'tinggi pinggul VRM tetap valid');
console.log(`Hasil VRM pose: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
