import * as THREE from 'three';
import { HOMES } from '/shared/map.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const basic = (c) => new THREE.MeshBasicMaterial({ color: c });
const addBox = (parent, w, h, d, mat, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};

// Rumah berongga: dinding, pintu yang berayun (tertutup bila dikunci), interior sederhana, atap disembunyikan saat pemain di dalam.
export class Homes {
  constructor(scene) {
    this.scene = scene;
    this.list = HOMES.map((h) => this.build(h));
  }

  setLocked(id, locked) {
    const e = this.list[id];
    if (e) e.locked = !!locked;
  }

  build(h) {
    const g = new THREE.Group();
    g.position.set(h.x, 0, h.z);
    const wallMat = lam(h.color), trim = lam(0xe9e2d2), wood = lam(0x8a5a44), fabric = lam(0x5b7fb8);
    const hw = h.w / 2, hd = h.d / 2, t = h.wall, H = h.h, dw = h.door.w;

    addBox(g, h.w - t, 0.1, h.d - t, lam(0xc89a62), 0, 0.1, 0);
    addBox(g, h.w, H, t, wallMat, 0, H / 2, -hd + t / 2);
    addBox(g, t, H, h.d, wallMat, -hw + t / 2, H / 2, 0);
    addBox(g, t, H, h.d, wallMat, hw - t / 2, H / 2, 0);
    const seg = hw - dw / 2;
    addBox(g, seg, H, t, wallMat, -(dw / 2 + seg / 2), H / 2, hd - t / 2);
    addBox(g, seg, H, t, wallMat, dw / 2 + seg / 2, H / 2, hd - t / 2);
    addBox(g, dw, H - 2.3, t, wallMat, 0, 2.3 + (H - 2.3) / 2, hd - t / 2);
    addBox(g, dw + 0.3, 0.12, t + 0.2, trim, 0, 2.3, hd - t / 2);

    const hinge = new THREE.Group();
    hinge.position.set(-dw / 2, 0, hd - t / 2);
    addBox(hinge, dw, 2.2, 0.08, wood, dw / 2, 1.1, 0);
    addBox(hinge, 0.1, 0.1, 0.14, lam(0xf2c14e), dw - 0.15, 1.1, 0);
    g.add(hinge);

    addBox(g, 1.6, 0.08, 1.0, lam(0xf2c14e), 0, 0.2, 0);
    addBox(g, 1.3, 0.06, 0.8, wood, 0, 0.75, 0);
    for (const sx of [-0.55, 0.55]) for (const sz of [-0.3, 0.3]) addBox(g, 0.07, 0.55, 0.07, wood, sx, 0.45, sz);
    addBox(g, 0.4, 0.4, 0.4, wood, -1.2, 0.35, 0.9);
    addBox(g, 0.4, 0.4, 0.4, wood, 1.2, 0.35, 0.9);
    addBox(g, 2.0, 0.45, 0.8, fabric, -hw + 1.6, 0.4, hd - 1.3);
    addBox(g, 2.0, 0.5, 0.2, fabric, -hw + 1.6, 0.7, hd - 1.7);
    addBox(g, 1.5, 0.4, 2.1, lam(0xffffff), hw - 1.2, 0.35, -hd + 1.5);
    addBox(g, 1.5, 0.12, 0.7, lam(0xff8fb1), hw - 1.2, 0.62, -hd + 0.9);
    addBox(g, 1.6, 1.6, 0.4, wood, 0, 0.9, -hd + 0.5);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), basic(0xfff2c0));
    lamp.position.set(0, H - 0.5, 0);
    g.add(lamp);

    const roof = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1), lam(h.roof));
    cone.rotation.y = Math.PI / 4;
    cone.scale.set((h.w + 1.2) / 2 / 0.7071, 2.6, (h.d + 1.2) / 2 / 0.7071);
    cone.position.y = H + 1.3;
    roof.add(cone);
    g.add(roof);

    this.scene.add(g);
    return { h, group: g, hinge, roof, angle: 0, locked: false };
  }

  update(pos, dt) {
    for (const e of this.list) {
      const h = e.h;
      const inside = pos && Math.abs(pos.x - h.x) < h.w / 2 - h.wall && Math.abs(pos.z - h.z) < h.d / 2 - h.wall;
      e.roof.visible = !inside;
      const near = pos && !e.locked && Math.hypot(pos.x - h.door.x, pos.z - h.door.z) < 3.4;
      const target = near ? 1.55 : 0;
      e.angle += (target - e.angle) * Math.min(1, dt * 8);
      e.hinge.rotation.y = e.angle;
    }
  }
}
