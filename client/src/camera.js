import * as THREE from 'three';
import { CAMERA } from '/shared/constants.js';
import { COLLIDERS } from '/shared/map.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TALL = COLLIDERS.filter((c) => c.h >= 2);

export class ThirdPersonCamera {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0.35;
    this.dist = CAMERA.dist;
    this.curDist = CAMERA.dist;
    this.focus = new THREE.Vector3();
    this.dir = new THREE.Vector3();
    this.want = new THREE.Vector3();
    this.ready = false;
  }

  reset(target) {
    this.ready = false;
    this.yaw = 0;
    this.pitch = 0.35;
    this.curDist = this.dist;
    this.update(0.016, target, { x: 0, y: 0 }, 0, 1);
  }

  clearDistance() {
    const N = 14, f = this.focus, d = this.dir;
    for (let k = 1; k <= N; k++) {
      const r = (this.dist * k) / N;
      const x = f.x + d.x * r, y = f.y + d.y * r, z = f.z + d.z * r;
      let hit = y < 0.45;
      if (!hit) {
        for (const c of TALL) {
          if (x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3 && y < c.h + 0.3) { hit = true; break; }
        }
      }
      if (hit) return Math.max(1.4, r - this.dist / N);
    }
    return this.dist;
  }

  update(dt, target, look, zoom, sens) {
    this.yaw -= look.x * CAMERA.sens * sens;
    this.pitch = clamp(this.pitch + look.y * CAMERA.sens * sens, CAMERA.minPitch, CAMERA.maxPitch);
    this.dist = clamp(this.dist + zoom * 0.8, CAMERA.min, CAMERA.max);

    this.want.set(target.x, target.y + CAMERA.height, target.z);
    if (!this.ready) { this.focus.copy(this.want); this.ready = true; }
    else this.focus.lerp(this.want, 1 - Math.exp(-20 * dt));

    const cp = Math.cos(this.pitch);
    this.dir.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    const allowed = this.clearDistance();
    if (allowed < this.curDist) this.curDist = allowed;
    else this.curDist += (allowed - this.curDist) * (1 - Math.exp(-5 * dt));

    this.camera.position.set(
      this.focus.x + this.dir.x * this.curDist,
      Math.max(0.4, this.focus.y + this.dir.y * this.curDist),
      this.focus.z + this.dir.z * this.curDist
    );
    this.camera.lookAt(this.focus);
  }
}
