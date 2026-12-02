import { NET, ANIM } from '/shared/constants.js';
import { lerpAngle } from '/shared/sim.js';
import { createCharacter, createNameTag } from './characters.js';

// Pemain lain: snapshot disimpan lalu dirender sedikit di masa lalu (interpolasi) agar gerakan halus.
export class RemotePlayer {
  constructor(scene, info) {
    this.scene = scene;
    this.pid = info.pid;
    this.name = info.name;
    this.veh = -1;
    this.mapX = 0;
    this.mapZ = 0;
    this.hasPos = false;
    this.char = createCharacter(info.look);
    this.tag = createNameTag(info.name);
    this.char.group.add(this.tag);
    this.char.group.visible = false;
    scene.add(this.char.group);
    this.buf = [];
  }

  push(now, row) {
    const [, x, y, z, ry, anim] = row;
    const veh = row[9] === undefined ? -1 : row[9];
    const last = this.buf[this.buf.length - 1];
    if (last && Math.hypot(x - last.x, z - last.z) > 8) this.buf.length = 0;
    this.buf.push({ t: now, x, y, z, ry, anim, veh });
    if (this.buf.length > 16) this.buf.shift();
  }

  sample(rt) {
    const b = this.buf;
    if (!b.length) return null;
    if (b.length === 1 || rt <= b[0].t) return b[0];
    for (let i = 1; i < b.length; i++) {
      if (rt <= b[i].t) {
        const a = b[i - 1], c = b[i];
        const k = (rt - a.t) / Math.max(1e-6, c.t - a.t);
        return { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, z: a.z + (c.z - a.z) * k, ry: lerpAngle(a.ry, c.ry, k), anim: c.anim, veh: c.veh };
      }
    }
    return b[b.length - 1];
  }

  // vehView: tampilan kendaraan yang dikemudikan pemain ini (jika ada).
  update(now, time, dt, viewer, maxDist, vehView) {
    const s = this.sample(now - NET.interpDelay);
    if (!s) return;
    this.veh = s.veh;
    const g = this.char.group;
    this.hasPos = true;
    if (s.veh >= 0 && vehView) {
      this.mapX = vehView.state.x;
      this.mapZ = vehView.state.z;
      if (vehView.type === 'moto') {
        const seat = vehView.seat();
        g.position.set(seat.x, seat.y, seat.z);
        g.rotation.y = seat.ry;
        g.visible = Math.hypot(seat.x - viewer.x, seat.z - viewer.z) < maxDist;
        if (g.visible) this.char.setAnim(ANIM.SIT, time, dt);
      } else g.visible = false;
      return;
    }
    this.mapX = s.x;
    this.mapZ = s.z;
    g.position.set(s.x, s.y, s.z);
    g.rotation.y = s.ry;
    g.visible = Math.hypot(s.x - viewer.x, s.z - viewer.z) < maxDist;
    if (g.visible) this.char.setAnim(s.anim, time, dt);
  }

  dispose() {
    this.scene.remove(this.char.group);
    if (this.tag.material.map) this.tag.material.map.dispose();
    this.tag.material.dispose();
    this.char.dispose();
  }
}
