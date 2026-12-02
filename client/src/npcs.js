import { NPC_DEFS, npcPose } from '/shared/npc.js';
import { ANIM } from '/shared/constants.js';
import { createCharacter, createNameTag } from './characters.js';

const ANGRY_SECS = 10, CHASE = 3.6, RETURN = 4.5, TALK_RANGE = 2.8, HIT_RANGE = 2.2, SHOW_DIST = 110;

// Penduduk kota: posisi patroli dihitung dari waktu dunia (sama di semua perangkat).
// Status marah bersifat lokal di perangkat pemain yang memukul.
export class NPCs {
  constructor(scene, speak, tone) {
    this.speak = speak;
    this.tone = tone || (() => {});
    this.time = 0;
    this.list = NPC_DEFS.map((def) => {
      const char = createCharacter(def.look);
      char.group.add(createNameTag(def.name));
      scene.add(char.group);
      const p = npcPose(def, 0);
      return { def, char, x: p.x, z: p.z, ry: p.ry, angryUntil: 0, near: false, warnAt: 0, flash: 0, line: 0 };
    });
  }

  nearest(pos, range) {
    let best = null, bd = range * range;
    for (const n of this.list) {
      const d = (n.x - pos.x) ** 2 + (n.z - pos.z) ** 2;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  hit(pos) {
    const n = this.nearest(pos, HIT_RANGE);
    if (!n) return null;
    n.angryUntil = this.time + ANGRY_SECS;
    n.flash = 0.2;
    const dx = n.x - pos.x, dz = n.z - pos.z, len = Math.hypot(dx, dz) || 1;
    n.x += (dx / len) * 1.2;
    n.z += (dz / len) * 1.2;
    this.speak(n.def.name, 'Aduh! Kenapa kamu memukulku?!');
    this.tone(160, 60, 0.18, 0.3, 'sawtooth');
    return n;
  }

  talk(pos) {
    const n = this.nearest(pos, TALK_RANGE);
    if (!n) return false;
    if (this.time < n.angryUntil) this.speak(n.def.name, 'Pergi! Aku masih marah!');
    else { this.speak(n.def.name, n.def.lines[n.line % n.def.lines.length]); n.line++; }
    return true;
  }

  update(worldT, dt, pos) {
    this.time += dt;
    for (const n of this.list) {
      const base = npcPose(n.def, worldT);
      const angry = pos && this.time < n.angryUntil;
      let moving = true, run = false;
      if (angry) {
        const dx = pos.x - n.x, dz = pos.z - n.z, d = Math.hypot(dx, dz);
        run = true;
        if (d < 1.6) {
          moving = false;
          if (this.time > n.warnAt) {
            n.warnAt = this.time + 2.5;
            this.speak(n.def.name, 'Jangan ganggu aku!');
            this.tone(140, 70, 0.15, 0.25, 'sawtooth');
            if (n.char.punch) n.char.punch(); // NPC marah mengayun tangan (tanpa melukai)
          }
          n.ry = Math.atan2(dx, dz);
        } else {
          const step = Math.min(CHASE * dt, d);
          n.x += (dx / d) * step; n.z += (dz / d) * step; n.ry = Math.atan2(dx, dz);
        }
      } else {
        const dx = base.x - n.x, dz = base.z - n.z, d = Math.hypot(dx, dz);
        if (d < 0.35) { n.x = base.x; n.z = base.z; n.ry = base.ry; }
        else { const step = Math.min(RETURN * dt, d); n.x += (dx / d) * step; n.z += (dz / d) * step; n.ry = Math.atan2(dx, dz); run = d > 6; }
      }
      const g = n.char.group;
      g.position.set(n.x, 0, n.z);
      g.rotation.y = n.ry;
      if (n.flash > 0) { n.flash -= dt; g.scale.setScalar(1.12); } else g.scale.setScalar(1);
      g.visible = !pos || Math.hypot(n.x - pos.x, n.z - pos.z) < SHOW_DIST; // jauh = tidak digambar (hemat draw call)
      if (g.visible) n.char.setAnim(moving ? (run ? ANIM.RUN : ANIM.WALK) : ANIM.IDLE, this.time, dt);
      if (pos && !angry) {
        const near = Math.hypot(n.x - pos.x, n.z - pos.z) < 2.5;
        if (near && !n.near) this.speak(n.def.name, 'Halo!');
        n.near = near;
      }
    }
  }
}
