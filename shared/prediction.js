import { SIM, ANIM } from './constants.js';
import { createPlayerState, cloneState, stepPlayer, floorAt, angleDiff } from './sim.js';
import { stepVehicle } from './vehicle.js';

const r2 = (v) => Math.round(v * 100) / 100;

// Prediksi sisi klien + rekonsiliasi dengan snapshot server (tanpa three.js agar bisa diuji di Node).
// Mode 'foot' = berjalan kaki, mode 'veh' = mengemudi (kendaraan diprediksi dengan fisika yang sama dengan server).
export class Predictor {
  constructor(init) {
    this.epoch = init.epoch;
    this.seq = 0;
    this.pending = [];
    this.outbox = [];
    this.corrections = 0;
    this.mode = 'foot';
    this.vid = -1;
    this.veh = null;
    this.vPrev = null;
    this.adopt(init);
  }

  makeState(x, y, z, ry, vy, sit) {
    const s = createPlayerState(x, z, ry);
    s.y = y; s.vy = vy; s.sit = sit;
    s.grounded = Math.abs(vy) < 0.05 && y <= floorAt(x, z, y) + 0.02;
    return s;
  }

  adopt(e) {
    this.state = this.makeState(e.x, e.y, e.z, e.ry, e.vy || 0, !!e.sit);
    this.prev = cloneState(this.state);
  }

  enterVehicle(vid, vs) {
    this.mode = 'veh';
    this.vid = vid;
    this.veh = { ...vs };
    this.vPrev = { ...vs };
  }

  exitVehicle() {
    this.mode = 'foot';
    this.vid = -1;
    this.veh = null;
    this.vPrev = null;
  }

  step(raw) {
    const s = ++this.seq;
    if (this.mode === 'veh') {
      const inp = { th: r2(raw.t || 0), st: r2(raw.st || 0), b: raw.b ? 1 : 0 };
      this.vPrev = { ...this.veh };
      stepVehicle(this.veh, inp, SIM.dt);
      this.pending.push({ s, th: inp.th, st: inp.st, b: inp.b });
      this.outbox.push([s, inp.th, inp.st, inp.b, 0]);
    } else {
      const inp = { x: r2(raw.x || 0), z: r2(raw.z || 0), r: raw.r ? 1 : 0, j: raw.j ? 1 : 0 };
      this.prev = cloneState(this.state);
      stepPlayer(this.state, inp, SIM.dt);
      this.pending.push({ s, ...inp });
      this.outbox.push([s, inp.x, inp.z, inp.r, inp.j]);
    }
    if (this.pending.length > 120) this.pending.shift();
    if (this.outbox.length > 60) this.outbox.shift();
  }

  takeOutbox() {
    const o = this.outbox;
    this.outbox = [];
    return o;
  }

  // row: [pid,x,y,z,ry,anim,ack,epoch,vy,veh,hp]; vs: keadaan server terakhir kendaraan yang dikemudikan.
  reconcile(row, vs) {
    const [, x, y, z, ry, anim, ack, epoch, vy, veh] = row;
    if (epoch !== this.epoch) {
      this.epoch = epoch;
      this.pending.length = 0;
      this.outbox.length = 0;
      if (veh >= 0 && vs) {
        this.adopt({ x, y, z, ry, vy, sit: false });
        this.enterVehicle(veh, vs);
      } else {
        this.exitVehicle();
        this.adopt({ x, y, z, ry, vy, sit: anim === ANIM.SIT });
      }
      return 'reset';
    }
    while (this.pending.length && this.pending[0].s <= ack) this.pending.shift();

    if (this.mode === 'veh') {
      if (!vs) return 'ok';
      const cand = { ...vs };
      for (const c of this.pending) stepVehicle(cand, c, SIM.dt);
      const v = this.veh;
      const err = Math.hypot(cand.x - v.x, cand.z - v.z) + Math.abs(angleDiff(cand.ry, v.ry)) * 2;
      if (err > 0.3) {
        this.veh = cand;
        this.vPrev = { ...cand };
        this.corrections++;
        return 'corrected';
      }
      return 'ok';
    }

    const cand = this.makeState(x, y, z, ry, vy, anim === ANIM.SIT);
    for (const c of this.pending) stepPlayer(cand, c, SIM.dt);
    const s = this.state;
    const err = Math.hypot(cand.x - s.x, cand.z - s.z) + Math.abs(cand.y - s.y);
    if (err > 0.12 || cand.sit !== s.sit) {
      this.state = cand;
      this.prev = cloneState(cand);
      this.corrections++;
      return 'corrected';
    }
    return 'ok';
  }
}
