import * as THREE from 'three';
import { SIM, RANGE, ANIM } from '/shared/constants.js';
import { animOf, lerpAngle } from '/shared/sim.js';
import { Predictor } from '/shared/prediction.js';
import { BENCHES } from '/shared/map.js';
import { createCharacter, createNameTag } from './characters.js';

export class LocalPlayer {
  constructor(scene, look, name, init) {
    this.scene = scene;
    this.name = name;
    this.char = null;
    this.tag = null;
    this.pos = new THREE.Vector3();
    this.heading = 0;
    this.acc = 0;
    this.rideProvider = null;
    this.pred = new Predictor(init);
    this.setLook(look, name);
  }

  get state() { return this.pred.state; }
  get driving() { return this.pred.mode === 'veh'; }
  get riding() { return !!(this.rideProvider && this.rideProvider()); }

  setLook(look, name = this.name) {
    this.name = name;
    this.dispose();
    this.char = createCharacter(look);
    this.char.group.scale.setScalar(32);
    this.tag = createNameTag(name);
    this.char.group.add(this.tag);
    this.scene.add(this.char.group);
    this.render(0, 0);
  }

  update(dt, controls, camYaw) {
    if (this.riding) { this.acc = 0; return; }
    this.acc += dt;
    let n = 0;
    while (this.acc >= SIM.dt && n < SIM.maxSteps) {
      this.acc -= SIM.dt;
      n++;
      if (this.pred.mode === 'veh') {
        const v = controls.readVehicle();
        this.pred.step({ t: v.t, st: v.st, b: v.b });
      } else {
        const mv = controls.readMove(camYaw);
        this.pred.step({ x: mv.x, z: mv.z, r: controls.isRun(), j: controls.isJump() });
      }
    }
    if (n >= SIM.maxSteps) this.acc = 0;
  }

  render(time, dt) {
    const a = Math.min(1, this.acc / SIM.dt);
    const pr = this.pred;
    const g = this.char.group;
    const ride = this.rideProvider ? this.rideProvider() : null;
    if (ride) {
      const high = ride.type === 'heli';
      g.visible = ride.type === 'moto' || high;
      g.position.set(ride.x, ride.y !== undefined ? ride.y : 0.3, ride.z);
      g.rotation.y = ride.ry;
      this.pos.set(ride.x, high ? ride.y - 0.45 : 0, ride.z);
      this.heading = ride.ry;
      this.char.setAnim(ANIM.SIT, time, dt);
      return null;
    }
    if (pr.mode === 'veh') {
      const p = pr.vPrev, s = pr.veh;
      const vs = { x: p.x + (s.x - p.x) * a, z: p.z + (s.z - p.z) * a, ry: lerpAngle(p.ry, s.ry, a), speed: p.speed + (s.speed - p.speed) * a, steer: p.steer + (s.steer - p.steer) * a };
      this.pos.set(vs.x, 0, vs.z);
      this.heading = vs.ry;
      if (s.type === 'moto') {
        g.visible = true;
        g.position.set(vs.x - Math.sin(vs.ry) * 0.1, 0.3, vs.z - Math.cos(vs.ry) * 0.1);
        g.rotation.y = vs.ry;
        this.char.setAnim(ANIM.SIT, time, dt);
      } else g.visible = false;
      return vs;
    }
    g.visible = true;
    const p = pr.prev, s = pr.state;
    this.pos.set(p.x + (s.x - p.x) * a, p.y + (s.y - p.y) * a, p.z + (s.z - p.z) * a);
    this.heading = lerpAngle(p.ry, s.ry, a);
    g.position.copy(this.pos);
    g.rotation.y = this.heading;
    this.char.setAnim(animOf(s), time, dt);
    return null;
  }

  nearestBench() {
    const s = this.state;
    let best = null, bd = RANGE.interact * RANGE.interact;
    for (const b of BENCHES) {
      const d = (b.x - s.x) ** 2 + (b.z - s.z) ** 2;
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  promptText() {
    const s = this.state;
    if (s.sit) return 'Gerak atau Lompat untuk berdiri';
    if (s.grounded && this.nearestBench()) return 'E — Duduk di bangku';
    return '';
  }

  dispose() {
    if (!this.char) return;
    this.scene.remove(this.char.group);
    if (this.tag && this.tag.material.map) this.tag.material.map.dispose();
    if (this.tag) this.tag.material.dispose();
    this.char.dispose();
    this.char = null;
  }
}
