import * as THREE from 'three';
import { toon } from './toon.js';
import { VEHICLE_COLORS, seatWorld } from '/shared/vehicle.js';
import { NET } from '/shared/constants.js';
import { lerpAngle } from '/shared/sim.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const addBox = (parent, w, h, d, mat, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};

function makeWheel(parent, x, y, z, radius, width, tire, hub) {
  const steer = new THREE.Group();
  steer.position.set(x, y, z);
  parent.add(steer);
  const spin = new THREE.Group();
  steer.add(spin);
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 12), tire);
  tyre.rotation.z = Math.PI / 2;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width + 0.02, 8), hub);
  cap.rotation.z = Math.PI / 2;
  spin.add(tyre, cap);
  return { steer, spin, radius };
}

function buildCar(color) {
  const g = new THREE.Group();
  const body = toon(VEHICLE_COLORS[color % VEHICLE_COLORS.length]);
  const dark = toon(0x22252e), glass = toon(0x8fd0f0), hub = toon(0xcfd6e4);
  const yellow = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  const red = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  addBox(g, 1.9, 0.55, 4.2, body, 0, 0.62, 0);
  addBox(g, 1.6, 0.5, 2.1, glass, 0, 1.15, -0.25);
  addBox(g, 1.7, 0.1, 2.2, body, 0, 1.43, -0.25);
  addBox(g, 1.95, 0.2, 0.3, dark, 0, 0.42, 2.1);
  addBox(g, 1.95, 0.2, 0.3, dark, 0, 0.42, -2.1);
  for (const s of [-1, 1]) {
    addBox(g, 0.4, 0.14, 0.05, yellow, s * 0.65, 0.72, 2.11);
    addBox(g, 0.4, 0.14, 0.05, red, s * 0.65, 0.72, -2.11);
  }
  const wheels = [], front = [];
  for (const s of [-1, 1]) {
    const f = makeWheel(g, s * 0.95, 0.38, 1.3, 0.38, 0.26, dark, hub);
    const r = makeWheel(g, s * 0.95, 0.38, -1.3, 0.38, 0.26, dark, hub);
    wheels.push(f, r);
    front.push(f.steer);
  }
  return { group: g, wheels, front, lean: null };
}

function buildMoto(color) {
  const g = new THREE.Group();
  const lean = new THREE.Group();
  g.add(lean);
  const body = toon(VEHICLE_COLORS[color % VEHICLE_COLORS.length]);
  const dark = toon(0x22252e), hub = toon(0xcfd6e4), chrome = toon(0x9aa3b2);
  const yellow = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  const red = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  addBox(lean, 0.28, 0.3, 1.1, dark, 0, 0.6, -0.05);
  addBox(lean, 0.34, 0.26, 0.5, body, 0, 0.88, 0.2);
  addBox(lean, 0.32, 0.1, 0.6, dark, 0, 0.84, -0.35);
  addBox(lean, 0.22, 0.06, 0.5, body, 0, 0.7, -0.75);
  addBox(lean, 0.12, 0.1, 0.05, red, 0, 0.78, -1.02);
  const rear = makeWheel(lean, 0, 0.36, -0.7, 0.36, 0.16, dark, hub);
  const fork = new THREE.Group();
  fork.position.set(0, 0.75, 0.62);
  lean.add(fork);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 6), chrome);
  post.position.set(0, -0.3, 0.05);
  post.rotation.x = -0.25;
  fork.add(post);
  addBox(fork, 0.7, 0.05, 0.05, dark, 0, 0.1, 0);
  addBox(fork, 0.18, 0.18, 0.1, yellow, 0, 0.0, 0.18);
  const frontW = makeWheel(fork, 0, -0.39, 0.12, 0.36, 0.16, dark, hub);
  return { group: g, wheels: [rear, frontW], front: [fork], lean };
}

// Kendaraan di dunia: dirender dari snapshot server (interpolasi) atau dari prediksi lokal bila kita yang mengemudi.
export class VehicleView {
  constructor(scene, info) {
    this.scene = scene;
    this.id = info.id;
    this.type = info.type;
    this.color = info.color;
    this.mesh = info.type === 'moto' ? buildMoto(info.color) : buildCar(info.color);
    this.mesh.group.rotation.order = 'YXZ';
    scene.add(this.mesh.group);
    this.state = { x: info.x, z: info.z, ry: info.ry, speed: info.speed || 0, steer: info.steer || 0 };
    this.server = { ...this.state, driver: info.driver === undefined ? -1 : info.driver, passengers: info.passengers ? info.passengers.slice() : [] };
    this.buf = [];
    this.prevSpeed = this.state.speed;
    this.accSm = 0;
    this.apply(this.state, 0);
  }

  pushServer(now, row) {
    const [, x, z, ry, speed, steer, driver, passengers] = row;
    this.server = { x, z, ry, speed, steer, driver, passengers: Array.isArray(passengers) ? passengers.slice() : [] };
    const last = this.buf[this.buf.length - 1];
    if (last && Math.hypot(x - last.x, z - last.z) > 8) this.buf.length = 0;
    this.buf.push({ t: now, x, z, ry, speed, steer });
    if (this.buf.length > 16) this.buf.shift();
  }

  serverState() { return { id: this.id, type: this.type, color: this.color, ...this.server }; }

  interpolate(now, dt) {
    const b = this.buf, rt = now - NET.interpDelay;
    if (!b.length) { this.apply(this.state, dt); return; }
    let s = b[b.length - 1];
    if (b.length === 1 || rt <= b[0].t) s = b[0];
    else {
      for (let i = 1; i < b.length; i++) {
        if (rt <= b[i].t) {
          const a = b[i - 1], c = b[i];
          const k = (rt - a.t) / Math.max(1e-6, c.t - a.t);
          s = { x: a.x + (c.x - a.x) * k, z: a.z + (c.z - a.z) * k, ry: lerpAngle(a.ry, c.ry, k), speed: a.speed + (c.speed - a.speed) * k, steer: a.steer + (c.steer - a.steer) * k };
          break;
        }
      }
    }
    this.apply(s, dt);
  }

  apply(s, dt) {
    const st = this.state;
    st.x = s.x; st.z = s.z; st.ry = s.ry; st.speed = s.speed; st.steer = s.steer;
    const m = this.mesh;
    m.group.position.set(s.x, 0, s.z);

    // gerak suspensi halus: mobil mengangguk saat gas/rem dan miring saat berbelok
    if (dt > 0) {
      const acc = (s.speed - this.prevSpeed) / dt;
      this.accSm += (acc - this.accSm) * (1 - Math.exp(-8 * dt));
    }
    this.prevSpeed = s.speed;
    if (m.lean) {
      m.group.rotation.set(0, s.ry, 0);
      m.lean.rotation.z = s.steer * Math.min(1, Math.abs(s.speed) / 15) * 0.9;
    } else {
      m.group.rotation.set(clamp(-this.accSm * 0.004, -0.05, 0.05), s.ry, clamp(s.steer * s.speed * 0.012, -0.08, 0.08));
    }
    for (const w of m.wheels) w.spin.rotation.x += (s.speed * dt) / w.radius;
    for (const f of m.front) f.rotation.y = -s.steer;
  }

  // Posisi dunia kursi idx (0 = pengemudi) dengan arah hadap kendaraan.
  seat(idx = 0) {
    const st = this.state;
    const p = seatWorld({ x: st.x, z: st.z, ry: st.ry, type: this.type }, idx);
    return { x: p.x, y: this.type === 'moto' ? 0.3 : 0.45, z: p.z, ry: st.ry };
  }

  dispose() {
    this.scene.remove(this.mesh.group);
    this.mesh.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
}
