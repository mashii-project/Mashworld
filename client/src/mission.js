import * as THREE from 'three';
import { BOARDS } from '/shared/boards.js';
import { createNameTag } from './characters.js';

const BOARD_RANGE = 2.6;

// Phase 7D (klien): papan misi, HUD misi, penanda tujuan (tiang cahaya + mini-map), dan petunjuk E.
export function setupMissions(game) {
  let mission = null;
  const scene = game.scene;

  // papan misi di dunia
  for (const b of BOARDS) {
    const color = b.type === 'food' ? 0xff8a2b : 0x2fb8ff;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, 0.2), new THREE.MeshLambertMaterial({ color: 0x39414f }));
    post.position.set(b.x, 1.1, b.z);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 0.12), new THREE.MeshLambertMaterial({ color }));
    panel.position.set(b.x, 2.3, b.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 28), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(b.x, 0.14, b.z);
    const tag = createNameTag(b.name);
    tag.scale.set(3.2, 0.8, 1);
    tag.position.set(b.x, 3.4, b.z);
    scene.add(post, panel, ring, tag);
  }

  // tiang cahaya tujuan
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 60, 14, 1, true), beaconMat);
  beacon.position.y = 30;
  beacon.visible = false;
  beacon.frustumCulled = false;
  scene.add(beacon);

  // HUD teks di kartu pemain
  const card = document.getElementById('pcard');
  const box = document.createElement('div');
  box.style.cssText = 'margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,.2);font-size:12px;line-height:1.45;display:none;color:#fff';
  if (card) card.appendChild(box);
  const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function render(now) {
    if (!mission) { box.style.display = 'none'; beacon.visible = false; return; }
    const p = game.player;
    const d = p ? Math.round(Math.hypot(mission.target.x - p.pos.x, mission.target.z - p.pos.z)) : 0;
    const lines = [];
    const b = document.createElement('b');
    b.style.color = mission.type === 'food' ? '#ffb05a' : '#7fd4ff';
    b.textContent = mission.type === 'food' ? 'Antar Makanan' : 'Taxi';
    lines.push(b);
    const t1 = document.createElement('div');
    t1.textContent = (mission.stage === 'pickup' ? (mission.type === 'food' ? 'Ambil pesanan: ' : 'Jemput di: ') : 'Antar ke: ') + mission.target.name;
    const t2 = document.createElement('div');
    const left = mission.remaining === null ? null : mission.remaining - (now - mission.recvAt);
    t2.textContent = d + ' m' + (left !== null ? '  ·  ' + fmt(left) : '') + '  ·  Rp ' + mission.reward;
    if (left !== null && left < 15000) t2.style.color = '#ff8f8f';
    box.replaceChildren(...lines, t1, t2);
    box.style.display = 'block';
    beacon.visible = true;
    beacon.position.x = mission.target.x;
    beacon.position.z = mission.target.z;
    beaconMat.color.setHex(mission.stage === 'pickup' ? 0x5dff8a : 0xffe14a);
    beaconMat.opacity = 0.28 + 0.1 * Math.sin(now / 250);
  }

  // event dari server (socket dipasang setelah koneksi tersedia)
  const attach = setInterval(() => {
    const s = game.net && game.net.socket;
    if (!s) return;
    clearInterval(attach);
    s.on('mission', (m) => { mission = m ? { ...m, recvAt: performance.now() } : null; });
  }, 200);

  // frame: update HUD ~4x/detik
  const originalFrame = game.frame.bind(game);
  let lastHud = 0;
  game.frame = () => {
    originalFrame();
    const now = performance.now();
    if (now - lastHud > 250) { lastHud = now; try { render(now); } catch (e) { /* abaikan */ } }
    if (game.mode !== 'play' && mission) { mission = null; }
  };

  // petunjuk tombol E
  const originalPrompt = game.promptFor.bind(game);
  game.promptFor = (p) => {
    if (!p.driving) {
      const b = BOARDS.find((x) => Math.hypot(x.x - p.pos.x, x.z - p.pos.z) <= BOARD_RANGE);
      if (b) return mission ? 'E — Batalkan misi' : 'E — Ambil misi: ' + (b.type === 'food' ? 'Antar Makanan' : 'Taxi (wajib mengemudi)');
    }
    return originalPrompt(p);
  };

  // mini-map: papan misi (M/T) dan tujuan misi (!)
  const mm = game.minimap;
  if (mm && mm.draw) {
    const baseDraw = mm.draw.bind(mm);
    mm.draw = (o) => {
      baseDraw(o);
      try {
        const g = mm.ctx, h = mm.size / 2, k = mm.k;
        g.save();
        g.beginPath(); g.arc(h, h, h - 2, 0, Math.PI * 2); g.clip();
        g.translate(h, h); g.rotate(o.yaw);
        const mark = (x, z, fill, label) => {
          let dx = (x - o.px) * k, dz = (z - o.pz) * k;
          const d = Math.hypot(dx, dz), max = h - 13;
          if (d > max) { dx = (dx / d) * max; dz = (dz / d) * max; }
          g.save(); g.translate(dx, dz); g.rotate(-o.yaw);
          g.fillStyle = fill; g.strokeStyle = '#fff'; g.lineWidth = 2;
          g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = '#111'; g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(label, 0, 1);
          g.restore();
        };
        for (const b of BOARDS) mark(b.x, b.z, b.type === 'food' ? '#ff8a2b' : '#2fb8ff', b.type === 'food' ? 'M' : 'T');
        if (mission) mark(mission.target.x, mission.target.z, mission.stage === 'pickup' ? '#5dff8a' : '#ffe14a', '!');
        g.restore();
      } catch (e) { /* abaikan */ }
    };
  }
}
