import * as THREE from 'three';
import { FOREST } from '/shared/world2.js';

// Hutan di pinggiran dunia: batang + tajuk dirender instancing (ringan untuk perangkat kecil).
// Juga mematikan lampu titik per-toko dari Part 1 (10 toko x PointLight terlalu berat); toko tetap terang oleh cahaya dunia.
export function setupForest(game) {
  const scene = game.scene;
  scene.traverse((o) => { if (o.isPointLight && o.distance === 14 && Math.abs(o.intensity - 0.6) < 1e-6) o.visible = false; });

  const n = FOREST.length;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 1, 6), new THREE.MeshLambertMaterial({ color: 0x7a5a3a }), n);
  const round = FOREST.filter((t) => t.c === 0), pine = FOREST.filter((t) => t.c === 1);
  const crownA = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: 0x3aa65a }), Math.max(1, round.length));
  const crownB = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 2.4, 7), new THREE.MeshLambertMaterial({ color: 0x2a7d46 }), Math.max(1, pine.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  FOREST.forEach((t, i) => {
    p.set(t.x, 1.1 * t.s, t.z); s.set(t.s, 2.2 * t.s, t.s);
    m.compose(p, q, s); trunk.setMatrixAt(i, m);
  });
  round.forEach((t, i) => { p.set(t.x, 3.0 * t.s, t.z); s.setScalar(1.5 * t.s); m.compose(p, q, s); crownA.setMatrixAt(i, m); });
  pine.forEach((t, i) => { p.set(t.x, 3.4 * t.s, t.z); s.set(1.3 * t.s, 1.6 * t.s, 1.3 * t.s); m.compose(p, q, s); crownB.setMatrixAt(i, m); });
  crownA.count = round.length; crownB.count = pine.length;
  for (const mesh of [trunk, crownA, crownB]) { mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; scene.add(mesh); }
}
