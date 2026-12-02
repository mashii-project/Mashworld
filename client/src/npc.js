import * as THREE from 'three';

export const NPC_COUNT = 10;
const SKIN = [0xffe0c8, 0xf5c7a0, 0xe0a67a, 0xb97c54];
const SHIRT = [0x4f8cff, 0xff6b81, 0xffd24a, 0x3ddc97, 0xf2f2f2];
const NAMES = ['Ayu', 'Bima', 'Citra', 'Dewi', 'Eko', 'Fajar', 'Gita', 'Hana', 'Ivan', 'Joko'];

export function createNPCs(scene) {
  const list = [];
  for (let i = 0; i < NPC_COUNT; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.3), new THREE.MeshLambertMaterial({ color: SHIRT[i % SHIRT.length] }));
    body.position.y = 1.0;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshLambertMaterial({ color: SKIN[i % SKIN.length] }));
    head.position.y = 1.65;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.18), new THREE.MeshLambertMaterial({ color: 0x2f3542 }));
    legL.position.set(-0.13, 0.3, 0);
    const legR = legL.clone();
    legR.position.x = 0.13;
    g.add(body, head, legL, legR);
    const x = -100 + i * 22;
    const z = (i < 5 ? -70 : 70) + (i % 2 ? 3 : -3);
    g.position.set(x, 0, z);
    scene.add(g);
    list.push({ g, x, z, dir: i % 2 ? 1 : -1, speed: 1.2 + (i % 3) * 0.2, name: NAMES[i], say: false, hp: 100 });
  }
  return list;
}

export function updateNPCs(list, dt, playerPos, ui) {
  for (const n of list) {
    n.x += n.dir * n.speed * dt;
    if (n.x > 130) n.dir = -1;
    if (n.x < -130) n.dir = 1;
    n.g.position.x = n.x;
    n.g.position.z = n.z;
    n.g.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const near = Math.hypot(n.x - playerPos.x, n.z - playerPos.z) < 2.5;
    if (near && !n.say) ui.toast(n.name + ': Halo!');
    n.say = near;
  }
}

export function punchNearest(list, state, ui) {
  const now = performance.now() / 1000;
  if (state.lastPunch && now - state.lastPunch < 0.8) return false;
  let best = null, bd = 2.2 * 2.2;
  for (const n of list) {
    const d = (n.x - state.x) ** 2 + (n.z - state.z) ** 2;
    if (d < bd) { bd = d; best = n; }
  }
  if (!best) return false;
  state.lastPunch = now;
  best.hp = Math.max(0, best.hp - 8);
  const dx = best.x - state.x, dz = best.z - state.z, len = Math.hypot(dx, dz) || 1;
  best.x += (dx / len) * 1.5;
  best.z += (dz / len) * 1.5;
  ui.toast('Memukul ' + best.name);
  return true;
}
