import * as THREE from 'three';
import { HELI_SPAWNS, seatPos } from '/shared/heli.js';

// Helikopter (klien): model sederhana, rotor berputar, landasan "H", posisi duduk pemain, dan suara rotor.
export function setupHeli(game) {
  const scene = game.scene;
  game.heli = { ride: null };
  const views = new Map();
  game.helis = views;
  let seatsProv = null;

  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  function build() {
    const g = new THREE.Group();
    const body = lam(0xe8403a), dark = lam(0x2b2f3a), glass = lam(0x9fd8ff, { transparent: true, opacity: 0.35 });
    add(g, new THREE.BoxGeometry(1.9, 0.14, 3.0), dark, 0, 0.32, 0.2);
    add(g, new THREE.BoxGeometry(1.9, 1.3, 0.12), glass, 0, 0.95, 1.65);
    add(g, new THREE.BoxGeometry(0.1, 1.3, 3.0), glass, -0.95, 0.95, 0.2);
    add(g, new THREE.BoxGeometry(0.1, 1.3, 3.0), glass, 0.95, 0.95, 0.2);
    add(g, new THREE.BoxGeometry(2.0, 0.14, 3.2), body, 0, 1.64, 0.2);
    add(g, new THREE.BoxGeometry(0.5, 0.5, 0.5), dark, 0, 1.95, 0.2);
    add(g, new THREE.BoxGeometry(0.4, 0.4, 3.6), body, 0, 1.0, -2.5);
    add(g, new THREE.BoxGeometry(0.1, 1.0, 0.7), body, 0, 1.4, -4.2);
    for (const s of [-1, 1]) {
      add(g, new THREE.BoxGeometry(0.12, 0.12, 3.6), dark, s * 1.05, 0.0, 0.3);
      add(g, new THREE.BoxGeometry(0.1, 0.4, 0.1), dark, s * 1.05, 0.2, 1.2);
      add(g, new THREE.BoxGeometry(0.1, 0.4, 0.1), dark, s * 1.05, 0.2, -0.6);
    }
    const rotor = new THREE.Group();
    rotor.position.set(0, 2.25, 0.2);
    add(rotor, new THREE.BoxGeometry(7.2, 0.05, 0.3), dark, 0, 0, 0);
    add(rotor, new THREE.BoxGeometry(0.3, 0.05, 7.2), dark, 0, 0, 0);
    g.add(rotor);
    const tail = new THREE.Group();
    tail.position.set(0.15, 1.35, -4.2);
    add(tail, new THREE.BoxGeometry(0.05, 1.2, 0.2), dark, 0, 0, 0);
    g.add(tail);
    scene.add(g);
    return { group: g, rotor, tail };
  }

  try {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#3a3f4d'; x.beginPath(); x.arc(64, 64, 62, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#f2c14e'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#ffffff'; x.font = 'bold 74px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', 64, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    for (const s of HELI_SPAWNS) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), new THREE.MeshBasicMaterial({ map: tex }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(s.x, 0.06, s.z);
      scene.add(pad);
    }
  } catch (e) { /* landasan opsional */ }

  // Suara rotor memakai Web Audio API: osilator rendah + noise sederhana, volume mengikuti kecepatan rotor.
  let audio = null;
  function ensureAudio() {
    if (audio || typeof window.AudioContext === 'undefined') return audio;
    try {
      const ctx = new window.AudioContext();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 42;
      const oscGain = ctx.createGain();
      oscGain.gain.value = 0.16;
      osc.connect(oscGain).connect(master);
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.35;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.value = 320;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.1;
      noise.connect(noiseFilter).connect(noiseGain).connect(master);
      osc.start();
      noise.start();
      audio = { ctx, master, osc, noiseFilter };
    } catch (e) { audio = null; }
    return audio;
  }
  const wakeAudio = () => { const a = ensureAudio(); if (a && a.ctx.state === 'suspended') a.ctx.resume(); };
  window.addEventListener('pointerdown', wakeAudio, { once: true });
  window.addEventListener('keydown', wakeAudio, { once: true });

  const attach = setInterval(() => {
    const s = game.net && game.net.socket;
    if (!s) return;
    clearInterval(attach);
    s.on('helis', (rows) => {
      for (const r of rows || []) {
        const [id, x, y, z, ry, speed, seats] = r;
        let v = views.get(id);
        if (!v) { v = { id, mesh: build(), x, y, z, ry, tx: x, ty: y, tz: z, try_: ry, speed, seats, spin: 0 }; views.set(id, v); }
        v.tx = x; v.ty = y; v.tz = z; v.try_ = ry; v.speed = speed; v.seats = seats;
      }
    });
    s.on('ride', (d) => { game.heli.ride = d && typeof d.heli === 'number' ? d.heli : null; });
  }, 200);

  const heliProvider = () => {
    if (game.mode !== 'play' || game.heli.ride === null) return null;
    const v = views.get(game.heli.ride);
    if (!v || !v.seats) return null;
    const idx = v.seats.indexOf(game.myPidValue);
    if (idx < 0) return null;
    const p = seatPos({ x: v.x, z: v.z, ry: v.ry }, idx);
    return { x: p.x, y: v.y + 0.45, z: p.z, ry: v.ry, type: 'heli' };
  };

  function hookPlayer() {
    const p = game.player;
    if (!p || p.__heliHook) return;
    p.__heliHook = true;
    Object.defineProperty(p, 'rideProvider', {
      configurable: true,
      get: () => () => heliProvider() || (seatsProv ? seatsProv() : null),
      set: (fn) => { seatsProv = fn; }
    });
  }

  const originalFrame = game.frame.bind(game);
  let last = performance.now();
  game.frame = () => {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (game.mode !== 'play') game.heli.ride = null;
    hookPlayer();
    const k = 1 - Math.exp(-14 * dt);
    let mySpin = 0;
    views.forEach((v) => {
      v.x += (v.tx - v.x) * k; v.y += (v.ty - v.y) * k; v.z += (v.tz - v.z) * k;
      let d = v.try_ - v.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); v.ry += d * k;
      const m = v.mesh;
      m.group.position.set(v.x, v.y, v.z);
      m.group.rotation.set(Math.max(-0.2, Math.min(0.2, -v.speed * 0.01)), v.ry, 0);
      const occupied = v.seats && v.seats[0] !== -1;
      const target = occupied ? 28 : v.y > 0.2 ? 12 : 0;
      v.spin += (target - v.spin) * (1 - Math.exp(-2 * dt));
      m.rotor.rotation.y += v.spin * dt;
      m.tail.rotation.x += v.spin * dt;
      if (game.heli.ride === v.id) mySpin = v.spin;
    });
    // suara hanya untuk helikopter yang dinaiki pemain lokal
    const a = ensureAudio();
    if (a) {
      const vol = game.heli.ride !== null ? Math.min(0.5, mySpin / 28 * 0.5) : 0;
      a.master.gain.value += (vol - a.master.gain.value) * (1 - Math.exp(-6 * dt));
      a.osc.frequency.value = 38 + mySpin * 0.7;
      a.noiseFilter.frequency.value = 220 + mySpin * 12;
    }
    originalFrame();
  };

  const originalPrompt = game.promptFor.bind(game);
  game.promptFor = (p) => {
    if (game.heli.ride !== null) {
      const v = views.get(game.heli.ride);
      const pilot = v && v.seats && v.seats[0] === game.myPidValue;
      return (pilot ? 'MAJU/MUNDUR, belok kiri/kanan, NAIK/TURUN' : 'Penumpang helikopter') + (v && v.y > 1.2 ? ' — mendaratlah untuk turun' : ' — F turun');
    }
    if (!p.driving) {
      let best = null, bd = 25;
      views.forEach((v) => { const d = (v.x - p.pos.x) ** 2 + (v.z - p.pos.z) ** 2; if (v.y < 1.2 && d < bd) { bd = d; best = v; } });
      if (best) {
        const free = best.seats.indexOf(-1);
        if (free < 0) return 'Helikopter penuh';
        return free === 0 ? 'F — Naik helikopter (pilot)' : `F — Naik helikopter (penumpang ${free + 1}/4)`;
      }
    }
    return originalPrompt(p);
  };
}
