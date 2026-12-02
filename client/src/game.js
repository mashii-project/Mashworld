import * as THREE from 'three';
import { DEFAULT_LOOK, PALETTE, NET, CAMERA, HP, sanitizeLook } from '/shared/constants.js';
import { angleDiff } from '/shared/sim.js';
import { VEHICLE, ENTER_RANGE } from '/shared/vehicle.js';
import { World } from './world.js';
import { LocalPlayer } from './player.js';
import { RemotePlayer } from './remote.js';
import { VehicleView } from './vehicles.js';
import { Multiplayer } from './multiplayer.js';
import { ThirdPersonCamera } from './camera.js';
import { Controls } from './controls.js';
import { UI } from './ui.js';
import { CharacterPreview } from './preview.js';
import { Minimap } from './minimap.js';
import { PLOTS, CELL_RANGE } from '/shared/garden.js';
import { NPC_DEFS, npcPose } from '/shared/npc.js';
import { canFish } from '/shared/world2.js';
import { waterDepthAt } from '/shared/sim.js';

const LS_PROFILE = 'aco.profile.v2';
const LS_SETTINGS = 'aco.settings.v3';
const LS_UUID = 'aco.uuid';
const DEFAULT_SETTINGS = { sens: 1, invertY: false, quality: 'medium', fog: 1400, fps: false, minimap: true, help: true };
const RATIO = { low: 0.75, medium: 1 };
const ZOOMS = [144, 240, 352];

function load(key, fallback) {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch (e) { return { ...fallback }; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* abaikan */ }
}
function getUuid() {
  let u = null;
  try { u = localStorage.getItem(LS_UUID); } catch (e) { /* abaikan */ }
  if (!u) {
    u = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : 'u' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    try { localStorage.setItem(LS_UUID, u); } catch (e) { /* abaikan */ }
  }
  return u;
}
const rnd = (n) => Math.floor(Math.random() * n);
const el = (id) => document.getElementById(id);

export class Game {
  constructor(container) {
    this.settings = load(LS_SETTINGS, DEFAULT_SETTINGS);
    const prof = load(LS_PROFILE, { name: '', look: DEFAULT_LOOK });
    this.profile = { name: String(prof.name || ''), look: sanitizeLook(prof.look) };
    this.uuid = getUuid();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(this.renderer.domElement);
    this.applyQuality();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.3, 3500);
    this.world = new World(this.scene, this.settings);
    this.cam = new ThirdPersonCamera(this.camera);
    this.controls = new Controls(this.renderer.domElement);
    this.ui = new UI();
    this.preview = new CharacterPreview(el('preview'));
    this.minimap = new Minimap(el('minimap')); this.world.onGtaReady = (gs) => { try { this.minimap.renderGta(this.renderer, this.scene, this.world.gtaGroup, gs); } catch (e) { console.warn("minimap GTA gagal", e); } };
    this.net = new Multiplayer();

    this.clock = new THREE.Clock();
    this.time = 0;
    this.frameNo = 0;
    this.inGta = false;
    this.mode = 'menu';
    this.paused = false;
    this.chatOpen = false;
    this.joining = false;
    this.player = null;
    this.remotes = new Map();
    this.vehicles = new Map();
    this.room = null;
    this.myName = '';
    this.myPidValue = 0;
    this.offset = 0;
    this.lastSend = 0;
    this.lastLook = -10;
    this.lastMode = 'foot';
    this.fpsAcc = 0;
    this.fpsFrames = 0;
    this.mmPlayers = [];
    this.mmVehicles = [];

    this.controls.onAction = (a) => this.onAction(a);
    window.addEventListener('resize', () => this.onResize());
    this.bindUI();
    this.bindNet();
    this.applySettings();
    this.showMenu();
    this.ui.setStatus('Menghubungkan ke server...', false);
    this.net.connect().catch(() => this.ui.setStatus('Gagal memuat Socket.IO client. Jalankan: npm install', false));
    setInterval(() => { if (this.ui.current === 'play') this.refreshRooms(); }, 4000);
  }

  applyQuality() {
    const q = this.settings.quality;
    const r = q === 'high' ? Math.min(window.devicePixelRatio || 1, 1.5) : RATIO[q] || 1;
    this.renderer.setPixelRatio(r);
  }

  applySettings() {
    this.applyQuality();
    this.world.setFog(this.settings.fog);
    el('minimap').classList.toggle('hidden', !this.settings.minimap);
    el('help').classList.toggle('hidden', !this.settings.help);
    if (!this.settings.fps) this.ui.setFps('');
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // ---------- UI ----------
  bindUI() {
    el('m-play').addEventListener('click', () => this.openPlay());
    el('m-char').addEventListener('click', () => this.openChar());
    el('m-settings').addEventListener('click', () => this.openSettings('menu'));
    el('m-about').addEventListener('click', () => this.ui.showScreen('about'));
    document.querySelectorAll('.btn-back').forEach((b) => b.addEventListener('click', () => this.onBack()));

    el('btn-quick').addEventListener('click', () => this.join('quick'));
    el('btn-create').addEventListener('click', () => this.join('create'));
    el('btn-join').addEventListener('click', () => this.join('join', el('room-code').value));
    el('room-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') this.join('join', el('room-code').value); });
    el('nick').addEventListener('keydown', (e) => { if (e.key === 'Enter') this.join('quick'); });

    el('btn-random').addEventListener('click', () => {
      const l = this.profile.look;
      l.g = Math.random() < 0.5 ? 'm' : 'f';
      l.skin = rnd(PALETTE.skin.length); l.hair = rnd(PALETTE.hair.length); l.hs = rnd(3);
      l.top = rnd(PALETTE.top.length); l.bottom = rnd(PALETTE.bottom.length);
      this.ui.buildOptions(l, (x) => this.preview.setLook(x));
      this.preview.setLook(l);
    });

    el('btn-resume').addEventListener('click', () => this.resume());
    el('btn-pause-settings').addEventListener('click', () => this.openSettings('pause'));
    el('btn-leave').addEventListener('click', () => this.leaveRoom());

    const s = this.settings;
    const sens = el('set-sens'), inv = el('set-invert'), q = el('set-quality'), fog = el('set-fog');
    const fps = el('set-fps'), mm = el('set-minimap'), help = el('set-help');
    sens.value = s.sens; inv.checked = s.invertY; q.value = s.quality; fog.value = s.fog;
    fps.checked = s.fps; mm.checked = s.minimap; help.checked = s.help;
    const commit = () => { save(LS_SETTINGS, this.settings); this.applySettings(); };
    sens.addEventListener('input', () => { s.sens = Number(sens.value); commit(); });
    inv.addEventListener('change', () => { s.invertY = inv.checked; commit(); });
    q.addEventListener('change', () => { s.quality = q.value; commit(); });
    fog.addEventListener('input', () => { s.fog = Number(fog.value); commit(); });
    fps.addEventListener('change', () => { s.fps = fps.checked; commit(); });
    mm.addEventListener('change', () => { s.minimap = mm.checked; commit(); });
    help.addEventListener('change', () => { s.help = help.checked; commit(); });
    el('btn-fs').addEventListener('click', () => {
      try {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
      } catch (e) { /* abaikan */ }
    });

    this.ui.chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const text = this.ui.chatInput.value.trim();
        if (text) this.net.send('chat', text);
        this.closeChat();
      } else if (e.key === 'Escape') this.closeChat();
      e.stopPropagation();
    });
  }

  bindNet() {
    const n = this.net;
    n.on('connect', () => { this.ui.setStatus('Server online', true); this.refreshRooms(); });
    n.on('welcome', (w) => {
      if (w && w.phase >= 6) this.ui.setStatus(`Server online · v${w.version}`, true);
      else this.ui.setStatus('Server online, tetapi VERSI LAMA — jalankan ulang server (npm start / pm2 restart)', false);
    });
    n.on('connect_error', () => this.ui.setStatus('Server tidak terjangkau. Mencoba lagi...', false));
    n.on('disconnect', () => {
      this.ui.setStatus('Koneksi terputus. Menyambung ulang...', false);
      if (this.mode === 'play') this.leaveToMenu('Koneksi ke server terputus. Pilih room lagi.');
    });
    n.on('snap', (s) => this.onSnap(s));
    n.on('player:joined', (info) => { this.addRemote(info); this.updateRoomInfo(); });
    n.on('player:left', (info) => { this.removeRemote(info.pid); this.updateRoomInfo(); });
    n.on('chat', (m) => this.ui.addChat(m));
    n.on('notice', (t) => this.ui.toast(t));
  }

  async refreshRooms() {
    if (!this.net.connected) return;
    try {
      const res = await this.net.request('rooms:list', {}, 3000);
      if (res && res.ok) this.ui.renderRooms(res.rooms, (code) => this.join('join', code));
    } catch (e) { /* abaikan */ }
  }

  cleanName() {
    return (this.ui.nick.value || '').replace(/[^\p{L}\p{N} _-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  }

  async join(mode, code) {
    if (this.joining || this.mode !== 'menu') return;
    if (!this.net.connected) { this.ui.setJoinMsg('Belum terhubung ke server.'); return; }
    const name = this.cleanName();
    if (name.length < 2) { this.ui.setJoinMsg('Isi nickname minimal 2 karakter (huruf/angka).'); return; }
    this.profile.name = name;
    this.profile.look = sanitizeLook(this.profile.look);
    save(LS_PROFILE, this.profile);
    this.joining = true;
    this.ui.setJoinMsg('Menghubungkan ke room...');
    const event = mode === 'create' ? 'room:create' : mode === 'quick' ? 'room:quick' : 'room:join';
    let res;
    try { res = await this.net.request(event, { name, look: this.profile.look, uuid: this.uuid, code }); }
    catch (e) { res = { ok: false, error: 'Server tidak merespons.' }; }
    this.joining = false;
    if (!res || !res.ok) { this.ui.setJoinMsg((res && res.error) || 'Gagal masuk room.'); this.refreshRooms(); return; }
    this.ui.setJoinMsg('');
    this.enterRoom(res);
  }

  // ---------- navigasi menu ----------
  showMenu() {
    this.mode = 'menu';
    this.paused = false;
    this.controls.setEnabled(false);
    this.controls.exitLock();
    this.preview.stop();
    this.ui.showHud(false);
    this.ui.showTouch(false);
    this.ui.setPrompt('');
    this.ui.showScreen('menu');
  }

  openPlay() {
    this.ui.showScreen('play');
    this.ui.nick.value = this.profile.name;
    this.refreshRooms();
  }

  openChar() {
    this.ui.showScreen('char');
    this.ui.buildOptions(this.profile.look, (l) => this.preview.setLook(l));
    this.preview.setLook(this.profile.look);
    this.preview.start();
  }

  openSettings(from) {
    this.ui.settingsReturn = from;
    this.ui.showScreen('settings');
  }

  onBack() {
    if (this.ui.current === 'char') save(LS_PROFILE, this.profile);
    this.preview.stop();
    if (this.ui.current === 'settings' && this.ui.settingsReturn === 'pause') { this.ui.showScreen('pause'); return; }
    this.ui.showScreen('menu');
  }

  // ---------- room ----------
  clearWorldEntities() {
    this.remotes.forEach((r) => r.dispose());
    this.remotes.clear();
    this.vehicles.forEach((v) => v.dispose());
    this.vehicles.clear();
  }

  enterRoom(res) {
    if (this.player) this.player.dispose();
    this.clearWorldEntities();
    this.myName = res.you.name;
    this.myPidValue = res.you.pid;
    this.room = { code: res.code, t0: res.t0 };
    this.offset = res.serverTime - Date.now();
    this.player = new LocalPlayer(this.scene, this.profile.look, this.myName, { ...res.state, epoch: res.epoch, sit: false });
    res.players.forEach((info) => this.addRemote(info));
    (res.vehicles || []).forEach((info) => this.vehicles.set(info.id, new VehicleView(this.scene, info)));
    this.ui.clearChat();
    (res.history || []).forEach((m) => this.ui.addChat(m));
    this.ui.setPlayerName(this.myName);
    this.ui.setHp(Math.round(res.hp === undefined ? HP.max : res.hp), HP.max);
    this.updateRoomInfo();
    this.player.render(this.time, 0);
    this.cam.reset(this.player.pos);
    this.lastMode = 'foot';
    this.applyModeUI('foot', false);

    this.preview.stop();
    this.ui.showScreen(null);
    this.ui.showHud(true);
    this.ui.showTouch(this.controls.isTouch);
    document.body.classList.add('playing');
    this.mode = 'play';
    this.paused = false;
    this.chatOpen = false;
    this.controls.setEnabled(true);
    this.controls.requestLock();
    if ((res.vehicles || []).length) this.ui.toast('Kendaraan ada di depan GARAGE — ikuti tanda G oranye di mini-map', 4500);
    else this.ui.toast('Server versi lama: kendaraan tidak ada. Restart server!', 6000);
  }

  leaveRoom() {
    this.net.send('room:leave');
    this.leaveToMenu('');
  }

  leaveToMenu(msg) {
    this.mode = 'menu';
    this.closeChat(true);
    this.clearWorldEntities();
    if (this.player) { this.player.dispose(); this.player = null; }
    this.room = null;
    document.body.classList.remove('playing');
    this.applyModeUI('foot', false);
    this.showMenu();
    this.ui.setJoinMsg(msg);
    if (msg) this.openPlay();
  }

  addRemote(info) {
    if (this.remotes.has(info.pid)) return;
    this.remotes.set(info.pid, new RemotePlayer(this.scene, info));
  }

  removeRemote(pid) {
    const r = this.remotes.get(pid);
    if (!r) return;
    r.dispose();
    this.remotes.delete(pid);
  }

  updateRoomInfo() {
    if (!this.room) return;
    const names = [this.myName, ...[...this.remotes.values()].map((r) => r.name)];
    this.ui.setRoomInfo(this.room.code, names, this.myName, this.vehicles.size);
  }

  onSnap(snap) {
    if (this.mode !== 'play' || !this.player) return;
    const now = performance.now() / 1000;
    for (const row of snap.v || []) {
      const view = this.vehicles.get(row[0]);
      if (view) view.pushServer(now, row);
    }
    for (const row of snap.p) {
      if (row[0] === this.myPidValue) {
        const view = row[9] >= 0 ? this.vehicles.get(row[9]) : null;
        this.player.pred.reconcile(row, view ? view.serverState() : null);
        if (row[10] !== undefined) this.ui.setHp(row[10], HP.max);
      } else {
        const r = this.remotes.get(row[0]);
        if (r) r.push(now, row);
      }
    }
  }

  worldTime() {
    return this.room ? (Date.now() + this.offset - this.room.t0) / 1000 : this.time;
  }

  // ---------- kendaraan ----------
  nearestFreeVehicle() {
    const s = this.player.state;
    let best = null, bd = ENTER_RANGE * ENTER_RANGE;
    this.vehicles.forEach((v) => {
      if (v.server.driver !== -1) return;
      const d = (v.state.x - s.x) ** 2 + (v.state.z - s.z) ** 2;
      if (d < bd) { bd = d; best = v; }
    });
    return best;
  }

  applyModeUI(mode, announce) {
    const jump = document.querySelector('#tbtns .t-jump');
    if (jump) jump.textContent = mode === 'veh' ? 'Rem' : 'Lompat';
    el('speed').classList.toggle('hidden', mode !== 'veh');
    if (announce) {
      if (mode === 'veh') {
        this.cam.dist = Math.min(CAMERA.max, this.cam.dist + 96);
      } else {
        this.cam.dist = Math.max(CAMERA.min, this.cam.dist - 96);
        this.ui.toast('Jalan kaki: joystick untuk bergerak, tombol kanan untuk aksi.', 3000);
      }
    }
  }

  updateContextButtons(p) {
    const seedBtn = el('btn-seed');
    const talkBtn = el('btn-talk');
    const fishBtn = document.querySelector('#tbtns [data-act="fish"]');
    if (!seedBtn || !talkBtn || !fishBtn) return;

    const st = p.state;
    const onPlot = PLOTS.some((plot) => plot && plot.cells.some(
      (c) => (c.x - st.x) ** 2 + (c.z - st.z) ** 2 <= 1.0
    ));

    const wt = this.worldTime();
    const nearNpc = NPC_DEFS.some((d) => {
      const n = npcPose(d, wt);
      return (n.x - st.x) ** 2 + (n.z - st.z) ** 2 <= 1.44;
    });

    const nearWater = canFish(st.x, st.z) || waterDepthAt(st.x, st.z) > 0.05;

    seedBtn.style.display = onPlot ? '' : 'none';
    talkBtn.style.display = nearNpc ? '' : 'none';
    fishBtn.style.display = nearWater ? '' : 'none';
  }

  promptFor(p) {
    if (p.driving) return '';
    const v = this.nearestFreeVehicle();
    if (v && p.state.grounded && !p.state.sit) return 'F — Naik ' + VEHICLE[v.type].name;
    return p.promptText();
  }

  // ---------- input actions ----------
  pause() {
    if (this.mode !== 'play' || this.paused || this.chatOpen) return;
    this.paused = true;
    this.controls.setEnabled(false);
    this.controls.exitLock();
    this.ui.showScreen('pause');
    this.ui.setPrompt('');
  }

  resume() {
    if (this.mode !== 'play') return;
    this.paused = false;
    this.ui.showScreen(null);
    this.controls.setEnabled(true);
    this.controls.requestLock();
  }

  openChat() {
    if (this.mode !== 'play' || this.paused || this.chatOpen) return;
    this.chatOpen = true;
    this.controls.suspendPause = true;
    this.controls.setEnabled(false);
    this.controls.exitLock();
    this.ui.openChat();
  }

  closeChat(silent = false) {
    if (!this.chatOpen && !silent) return;
    this.chatOpen = false;
    this.controls.suspendPause = false;
    this.ui.closeChat();
    if (this.mode === 'play' && !this.paused) {
      this.controls.setEnabled(true);
      this.controls.requestLock();
    }
  }

  cycleZoom() {
    const d = this.cam.dist;
    const next = ZOOMS.find((z) => z > d + 0.2);
    this.cam.dist = next === undefined ? ZOOMS[0] : next;
  }

  onAction(a) {
    if (this.mode !== 'play') return;
    if (this.chatOpen) return;
    if (a === 'escape') {
      if (!this.paused) this.pause();
      else if (this.ui.current === 'settings') this.onBack();
      else this.resume();
      return;
    }
    if (a === 'pause') { this.pause(); return; }
    if (this.paused || !this.player) return;
    if (a === 'seed' || a === 'talk') a = 'interact';
    if (a === 'chat') this.openChat();
    else if (a === 'zoom') this.cycleZoom();
    else if (a === 'minimap') {
      this.settings.minimap = !this.settings.minimap;
      el('set-minimap').checked = this.settings.minimap;
      save(LS_SETTINGS, this.settings);
      this.applySettings();
    } else if (a === 'interact' || a === 'sit' || a === 'reset' || a === 'vehicle' || a === 'fish') this.net.send('act', a);
  }

  // ---------- loop ----------
  start() {
    this.renderer.setAnimationLoop(() => this.frame());
  }

  drawMinimap(p) {
    this.mmPlayers.length = 0;
    this.remotes.forEach((r) => { if (r.hasPos) this.mmPlayers.push({ x: r.mapX, z: r.mapZ }); });
    this.mmVehicles.length = 0;
    this.vehicles.forEach((v) => this.mmVehicles.push({ x: v.state.x, z: v.state.z, color: v.color, free: v.server.driver === -1 }));
    this.minimap.draw({ px: p.pos.x, pz: p.pos.z, yaw: this.cam.yaw, heading: p.heading, players: this.mmPlayers, vehicles: this.mmVehicles });
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.time += dt;
    this.frameNo++;

    if (this.mode !== 'play' || !this.player) {
      const a = this.time * 0.08;
      this.camera.position.set(Math.cos(a) * 70, 28, Math.sin(a) * 70 + 10);
      this.camera.lookAt(0, 8, 10);
    } else {
      const p = this.player;
      const now = performance.now() / 1000;
      p.update(dt, this.controls, this.cam.yaw);
      if (this.world.portal && !this.inGta) {
        const dx = p.pos.x - this.world.portal.x;
        const dz = p.pos.z - this.world.portal.z;
        if (dx*dx + dz*dz < this.world.portal.r * this.world.portal.r) {
          this.inGta = true;
          this.world.enterGta();
          this.player.pos.set(0, 0, 0);
          this.player.char.group.position.copy(this.player.pos);
        }
      }
      if (this.time - this.lastSend >= NET.sendInterval) {
        const out = p.pred.takeOutbox();
        if (out.length) this.net.send('cmd', { e: p.pred.epoch, c: out });
        this.lastSend = this.time;
      }

      const mode = p.pred.mode;
      if (mode !== this.lastMode) { this.applyModeUI(mode, true); this.lastMode = mode; }

      const vs = p.render(this.time, dt);
      this.updateContextButtons(p);
      this.vehicles.forEach((view) => {
        if (vs && view.id === p.pred.vid) view.apply(vs, dt);
        else view.interpolate(now, dt);
      });
      this.remotes.forEach((r) => r.update(now, this.time, dt, p.pos, this.settings.fog, this.vehicles.get(r.veh)));

      const idle = this.paused || this.chatOpen;
      this.ui.setPrompt(idle ? '' : this.promptFor(p));
      if (vs) el('speed').textContent = Math.round(Math.abs(vs.speed) * 3.6) + ' km/j';

      const look = idle ? { x: 0, y: 0 } : this.controls.consumeLook();
      const zoom = idle ? 0 : this.controls.consumeZoom();
      if (this.settings.invertY) look.y = -look.y;
      if (look.x || look.y) this.lastLook = this.time;
      if (vs && vs.speed > 2 && this.time - this.lastLook > 1.5) {
        this.cam.yaw += angleDiff(vs.ry + Math.PI, this.cam.yaw) * Math.min(1, dt * 2.5);
      }
      this.cam.update(dt, p.pos, look, zoom, this.settings.sens);

      if (this.settings.minimap && this.frameNo % 2 === 0) this.drawMinimap(p);
    }

    this.world.update(this.worldTime(), this.camera.position);
    this.renderer.render(this.scene, this.camera);

    this.fpsAcc += dt; this.fpsFrames++;
    if (this.fpsAcc >= 0.5) {
      const txt = Math.round(this.fpsFrames / this.fpsAcc) + ' FPS';
      this.fpsAcc = 0; this.fpsFrames = 0;
      this.ui.setFps(this.settings.fps && this.mode === 'play' ? txt : '');
    }
  }
}
