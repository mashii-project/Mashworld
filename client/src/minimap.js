import * as MAP from '/shared/map.js';
import { WORLD } from '/shared/constants.js';
import { VEHICLE_COLORS } from '/shared/vehicle.js';
import { HIGHWAYS, LAKE, BEACH, SHOPS } from '/shared/world2.js';

const S = 0.6; // piksel per meter untuk background peta skala 3 km (1800x1800 kanvas)
const ZONE = { downtown: '#95a5a6', residential: '#78b067', shops: '#c8bfb0', shops2: '#c8bfb0', garage: '#7f8c8d', park: '#589b5c' };
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.size = canvas.width;
    this.k = 0.55; // zoom tampilan radar minimap di layar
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
    c.width = c.height = WORLD.size * S;
    const g = c.getContext('2d');
    const X = (x) => (x + WORLD.half) * S, Z = (z) => (z + WORLD.half) * S;

    // Daratan pulau
    g.fillStyle = '#5c8a4d';
    g.fillRect(0, 0, c.width, c.height);

    // 1. Pesisir Pantai Barat & Samudra Lepas
    g.fillStyle = '#0984e3'; // Air laut
    g.fillRect(0, 0, X(BEACH.waterX), c.height);
    g.fillStyle = '#f7d794'; // Pasir pantai
    g.fillRect(X(BEACH.waterX), Z(BEACH.minZ), (BEACH.maxX - BEACH.waterX) * S, (BEACH.maxZ - BEACH.minZ) * S);

    // 2. Danau Alamo Lake
    g.fillStyle = '#0984e3';
    g.beginPath();
    g.ellipse(X(LAKE.x), Z(LAKE.z), LAKE.rx * S, LAKE.rz * S, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#deb887';
    g.lineWidth = 4 * S;
    g.stroke();

    // 3. Zona Kota Asal
    for (const b of MAP.BLOCKS) {
      g.fillStyle = ZONE[b.zone] || '#78b067';
      g.fillRect(X(b.minX), Z(b.minZ), (b.maxX - b.minX) * S, (b.maxZ - b.minZ) * S);
    }

    // 4. Jaringan Jalan Kota Lama (Abu-abu gelap)
    g.fillStyle = '#2d3436';
    for (const r of MAP.ROADS) {
      g.fillRect(X(r.x - r.w / 2), Z(r.z - r.d / 2), r.w * S, r.d * S);
    }

    // 5. JALAN TOL GTA 4 JALUR (Kuning cerah / freeway marker tebal)
    for (const h of HIGHWAYS) {
      g.fillStyle = '#2d3436';
      g.fillRect(X(h.x - h.w / 2), Z(h.z - h.d / 2), h.w * S, h.d * S);
      // Marka kuning jalan tol
      g.strokeStyle = '#f1c40f';
      g.lineWidth = 2;
      g.strokeRect(X(h.x - h.w / 2), Z(h.z - h.d / 2), h.w * S, h.d * S);
    }

    // 6. Jalan Penghubung Kota ke Tol (Interchange Connectors)
    g.fillStyle = '#2d3436';
    // Ke tol utara & selatan
    g.fillRect(X(-10), Z(-350), 20 * S, 270 * S);
    g.fillRect(X(-10), Z(80), 20 * S, 270 * S);
    // Ke tol timur & barat
    g.fillRect(X(80), Z(-10), 340 * S, 20 * S);
    g.fillRect(X(-370), Z(-10), 290 * S, 20 * S);

    // 7. Gedung & Bangunan
    g.fillStyle = '#dfe6e9';
    for (const b of MAP.BUILDINGS) {
      g.fillRect(X(b.x - b.w / 2), Z(b.z - b.d / 2), b.w * S, b.d * S);
    }
    // Toko-toko besar (Orange)
    g.fillStyle = '#e67e22';
    for (const sh of SHOPS) {
      g.fillRect(X(sh.x - sh.w / 2), Z(sh.z - sh.d / 2), sh.w * S, sh.d * S);
    }

    return c;
  }

  setWaypointFromClick(e) {
    if (!this.last) return;
    const r = this.canvas.getBoundingClientRect();
    const sx = (e.clientX - r.left) * this.size / r.width - this.size / 2;
    const sy = (e.clientY - r.top) * this.size / r.height - this.size / 2;
    const c = Math.cos(this.last.yaw), s = Math.sin(this.last.yaw);
    // Balik transformasi rotasi radar untuk mendapatkan koordinat dunia.
    const dx = (sx * c + sy * s) / this.k;
    const dz = (-sx * s + sy * c) / this.k;
    const x = this.last.px + dx, z = this.last.pz + dz;
    if (Math.abs(x) > WORLD.bound || Math.abs(z) > WORLD.bound) return;
    this.waypoint = { x, z };
    try { localStorage.setItem('aco_waypoint', JSON.stringify(this.waypoint)); } catch (err) {}
  }

  // o: { px, pz, yaw, heading, players: [{x,z}], vehicles: [{x,z,color,free}] }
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

    // Kendaraan di peta
    for (const v of o.vehicles || []) {
      const x = (v.x - o.px) * k, z = (v.z - o.pz) * k;
      if (Math.abs(x) > h || Math.abs(z) > h) continue;
      g.fillStyle = hex(VEHICLE_COLORS[v.color % VEHICLE_COLORS.length] || 0xff0000);
      g.fillRect(x - 3.5, z - 3.5, 7, 7);
      g.strokeStyle = v.free ? '#ffffff' : '#222222';
      g.lineWidth = 1.5;
      g.strokeRect(x - 3.5, z - 3.5, 7, 7);
    }

    // Pemain lain (Biru)
    g.fillStyle = '#00d2d3';
    for (const p of o.players || []) {
      const x = (p.x - o.px) * k, z = (p.z - o.pz) * k;
      if (Math.abs(x) > h || Math.abs(z) > h) continue;
      g.beginPath(); g.arc(x, z, 3.5, 0, Math.PI * 2); g.fill();
    }

    // Waypoint: pin kalau di dalam radar, panah di tepi radar + jarak kalau di luar.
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

    // Arah pemain lokal (Segitiga Emas)
    g.rotate(o.heading - o.yaw);
    g.fillStyle = '#f1c40f';
    g.beginPath();
    g.moveTo(0, -7);
    g.lineTo(-5, 6);
    g.lineTo(5, 6);
    g.closePath();
    g.fill();

    g.restore();

    // Border bingkai minimap elegan
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(h, h, h - 1.5, 0, Math.PI * 2);
    g.stroke();
  }
}
