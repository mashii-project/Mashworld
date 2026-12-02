import * as THREE from 'three';
import { WORLD } from '/shared/constants.js';
import { VEHICLE_COLORS } from '/shared/vehicle.js';

const S = 0.4;
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.size = canvas.width;
    this.k = 0.06;
    this.bg = this.buildStatic();
    this.last = null;
    try {
      const saved = JSON.parse(localStorage.getItem('aco_waypoint') || 'null');
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.z)) this.waypoint = saved;
    } catch (e) { this.waypoint = null; }
    this.canvas.title = 'Klik untuk memasang waypoint · klik dua kali untuk menghapus';
    this.canvas.addEventListener('click', (e) => this.setWaypointFromClick(e));
    this.canvas.addEventListener('dblclick', (e) => {
      e.preventDefault();
      this.waypoint = null;
      try { localStorage.removeItem('aco_waypoint'); } catch (err) {}
    });
  }

  buildStatic() {
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(WORLD.size * S);
    const g = c.getContext('2d');
    g.fillStyle = '#1b4f72';
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  renderGta(renderer, scene, gtaGroup, gltfScene) {
    const px = this.bg.width;
    const W = WORLD.size;
    const rt = new THREE.WebGLRenderTarget(px, px);
    const cam = new THREE.OrthographicCamera(-W / 2, W / 2, W / 2, -W / 2, 1, 6000);
    cam.position.set(0, 3000, 0);
    cam.up.set(0, 0, -1);
    cam.lookAt(0, 0, 0);

    const restore = [];
    const hide = (o) => { if (o.visible) { o.visible = false; restore.push(o); } };
    for (const c of scene.children) {
      if (c.isLight || c === gtaGroup) continue;
      hide(c);
    }
    for (const c of gtaGroup.children) {
      if (c !== gltfScene) hide(c);
    }
    const fog = scene.fog;
    scene.fog = null;
    const oldClear = renderer.getClearColor(new THREE.Color());
    const oldAlpha = renderer.getClearAlpha();
    renderer.setClearColor(0x1b4f72, 1);

    const buf = new Uint8Array(px * px * 4);
    try {
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, px, px, buf);
    } finally {
      renderer.setRenderTarget(null);
      renderer.setClearColor(oldClear, oldAlpha);
      scene.fog = fog;
      for (const o of restore) o.visible = true;
      rt.dispose();
    }

    const lut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * Math.pow(i / 255, 1 / 2.2));
    const img = new ImageData(px, px);
    for (let y = 0; y < px; y++) {
      const src = (px - 1 - y) * px * 4;
      const dst = y * px * 4;
      for (let x = 0; x < px * 4; x += 4) {
        img.data[dst + x] = lut[buf[src + x]];
        img.data[dst + x + 1] = lut[buf[src + x + 1]];
        img.data[dst + x + 2] = lut[buf[src + x + 2]];
        img.data[dst + x + 3] = 255;
      }
    }
    this.bg.getContext('2d').putImageData(img, 0, 0);
  }

  setWaypointFromClick(e) {
    if (!this.last) return;
    const r = this.canvas.getBoundingClientRect();
    const sx = (e.clientX - r.left) * this.size / r.width - this.size / 2;
    const sy = (e.clientY - r.top) * this.size / r.height - this.size / 2;
    const c = Math.cos(this.last.yaw), s = Math.sin(this.last.yaw);
    const dx = (sx * c + sy * s) / this.k;
    const dz = (-sx * s + sy * c) / this.k;
    const x = this.last.px + dx, z = this.last.pz + dz;
    if (Math.abs(x) > WORLD.bound || Math.abs(z) > WORLD.bound) return;
    this.waypoint = { x, z };
    try { localStorage.setItem('aco_waypoint', JSON.stringify(this.waypoint)); } catch (err) {}
  }

  draw(o) {
    this.last = o;
    const g = this.ctx, h = this.size / 2, k = this.k;
    g.clearRect(0, 0, this.size, this.size);
    g.save();
    g.beginPath();
    g.arc(h, h, h - 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#1e272e';
    g.fillRect(0, 0, this.size, this.size);

    g.translate(h, h);
    g.rotate(o.yaw);
    g.save();
    g.scale(k / S, k / S);
    g.drawImage(this.bg, -(o.px + WORLD.half) * S, -(o.pz + WORLD.half) * S);
    g.restore();

    for (const v of o.vehicles || []) {
      const x = (v.x - o.px) * k, z = (v.z - o.pz) * k;
      if (Math.abs(x) > h || Math.abs(z) > h) continue;
      g.fillStyle = hex(VEHICLE_COLORS[v.color % VEHICLE_COLORS.length] || 0xff0000);
      g.fillRect(x - 3.5, z - 3.5, 7, 7);
      g.strokeStyle = v.free ? '#ffffff' : '#222222';
      g.lineWidth = 1.5;
      g.strokeRect(x - 3.5, z - 3.5, 7, 7);
    }

    g.fillStyle = '#00d2d3';
    for (const p of o.players || []) {
      const x = (p.x - o.px) * k, z = (p.z - o.pz) * k;
      if (Math.abs(x) > h || Math.abs(z) > h) continue;
      g.beginPath(); g.arc(x, z, 3.5, 0, Math.PI * 2); g.fill();
    }

    if (this.waypoint) {
      const wx = (this.waypoint.x - o.px) * k;
      const wz = (this.waypoint.z - o.pz) * k;
      const dist = Math.hypot(this.waypoint.x - o.px, this.waypoint.z - o.pz);
      const edge = h - 12;
      g.save();
      if (Math.hypot(wx, wz) <= edge) {
        g.strokeStyle = '#ff70c8'; g.lineWidth = 2; g.setLineDash([4, 4]);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(wx, wz); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#ff70c8'; g.beginPath(); g.arc(wx, wz, 5, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.stroke();
      } else {
        const ang = Math.atan2(wz, wx);
        const ex = Math.cos(ang) * edge, ez = Math.sin(ang) * edge;
        g.translate(ex, ez);
        g.save();
        g.rotate(ang);
        g.fillStyle = '#ff70c8'; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, -6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke();
        g.restore();
      }
      g.rotate(-o.yaw);
      const label = dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m';
      g.font = 'bold 10px system-ui, sans-serif'; g.textAlign = 'center';
      g.lineWidth = 3; g.strokeStyle = '#000000'; g.fillStyle = '#ffffff';
      const ty = Math.hypot(wx, wz) <= edge ? wz + 16 : 16;
      const tx = Math.hypot(wx, wz) <= edge ? wx : 0;
      g.strokeText(label, tx, ty); g.fillText(label, tx, ty);
      g.restore();
    }

    g.rotate(o.heading - o.yaw);
    g.fillStyle = '#f1c40f';
    g.beginPath();
    g.moveTo(0, -7);
    g.lineTo(-5, 6);
    g.lineTo(5, 6);
    g.closePath();
    g.fill();

    g.restore();

    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(h, h, h - 1.5, 0, Math.PI * 2);
    g.stroke();
  }
}
