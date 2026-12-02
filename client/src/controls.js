const $ = (id) => document.getElementById(id);

export class Controls {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.enabled = false;
    this.lookX = 0;
    this.lookY = 0;
    this.zoom = 0;
    this.dragging = false;
    this.locked = false;
    this.lastUnlock = 0;
    this.suspendPause = false;
    this.joy = { x: 0, y: 0 };
    this.touchRun = false;
    this.touchJump = false;
    this.onAction = () => {};
    this.isTouch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    addEventListener('keydown', (e) => this.keydown(e));
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.dragging = false; });

    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.isTouch) return;
      this.dragging = true;
      if (e.button === 0) this.requestLock();
    });
    addEventListener('mouseup', () => { this.dragging = false; });
    addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked || this.dragging) { this.lookX += e.movementX; this.lookY += e.movementY; }
    });
    canvas.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.zoom += Math.sign(e.deltaY);
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked) {
        this.lastUnlock = performance.now();
        if (!this.suspendPause) this.onAction('pause');
      }
    });

    if (this.isTouch) {
      document.body.classList.add('touch');
      this.initTouch();
    }
  }

  initTouch() {
    const joy = $('joy'), knob = $('joy-knob'), look = $('touch-look');
    const R = 48;
    let jid = null, cx = 0, cy = 0;
    const setJoy = (e) => {
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const l = Math.hypot(dx, dy);
      if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / R, ny = dy / R;
      this.joy = Math.hypot(nx, ny) < 0.15 ? { x: 0, y: 0 } : { x: nx, y: ny };
    };
    const joyEnd = (e) => {
      if (e.pointerId !== jid) return;
      jid = null;
      this.joy = { x: 0, y: 0 };
      knob.style.transform = 'translate(0px, 0px)';
    };
    joy.addEventListener('pointerdown', (e) => {
      if (jid !== null) return;
      jid = e.pointerId;
      joy.setPointerCapture(jid);
      const r = joy.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      setJoy(e);
      e.preventDefault();
    });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === jid) setJoy(e); });
    joy.addEventListener('pointerup', joyEnd);
    joy.addEventListener('pointercancel', joyEnd);

    let lid = null, lx = 0, ly = 0;
    look.addEventListener('pointerdown', (e) => {
      if (lid !== null) return;
      lid = e.pointerId; look.setPointerCapture(lid); lx = e.clientX; ly = e.clientY;
    });
    look.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lid || !this.enabled) return;
      this.lookX += (e.clientX - lx) * 1.6;
      this.lookY += (e.clientY - ly) * 1.6;
      lx = e.clientX; ly = e.clientY;
    });
    const lookEnd = (e) => { if (e.pointerId === lid) lid = null; };
    look.addEventListener('pointerup', lookEnd);
    look.addEventListener('pointercancel', lookEnd);

    document.querySelectorAll('#tbtns [data-act]').forEach((b) => {
      const act = b.dataset.act;
      if (act === 'jump') {
        const up = () => { this.touchJump = false; b.classList.remove('on'); };
        b.addEventListener('pointerdown', (e) => { if (!this.enabled) return; this.touchJump = true; b.classList.add('on'); e.preventDefault(); });
        b.addEventListener('pointerup', up);
        b.addEventListener('pointercancel', up);
        b.addEventListener('pointerleave', up);
      } else if (act === 'run') {
        b.addEventListener('pointerdown', (e) => { this.touchRun = !this.touchRun; b.classList.toggle('on', this.touchRun); e.preventDefault(); });
      } else {
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onAction(act); });
      }
    });
  }

  requestLock() {
    if (this.isTouch || this.locked || !this.canvas.requestPointerLock) return;
    try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* abaikan */ }
  }

  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) {
      this.keys.clear();
      this.dragging = false;
      this.lookX = this.lookY = this.zoom = 0;
      this.joy = { x: 0, y: 0 };
      this.touchJump = false;
      const knob = $('joy-knob');
      if (knob) knob.style.transform = 'translate(0px, 0px)';
    }
  }

  keydown(e) {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Escape') {
      if (performance.now() - this.lastUnlock < 250) return;
      this.onAction('escape');
      return;
    }
    if (!this.enabled) return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    const first = !this.keys.has(e.code);
    this.keys.add(e.code);
    if (!first) return;
    const map = { KeyE: 'interact', KeyC: 'sit', KeyR: 'reset', KeyF: 'vehicle', KeyG: 'fish', KeyM: 'minimap', Enter: 'chat' };
    if (map[e.code]) { e.preventDefault(); this.onAction(map[e.code]); }
  }

  has(...codes) { return codes.some((c) => this.keys.has(c)); }

  readMove(yaw) {
    if (!this.enabled) return { x: 0, z: 0 };
    let fwd = (this.has('KeyW', 'ArrowUp') ? 1 : 0) - (this.has('KeyS', 'ArrowDown') ? 1 : 0) - this.joy.y;
    let right = (this.has('KeyD', 'ArrowRight') ? 1 : 0) - (this.has('KeyA', 'ArrowLeft') ? 1 : 0) + this.joy.x;
    const len = Math.hypot(fwd, right);
    if (len < 1e-3) return { x: 0, z: 0 };
    if (len > 1) { fwd /= len; right /= len; }
    const s = Math.sin(yaw), c = Math.cos(yaw);
    return { x: -s * fwd + c * right, z: -c * fwd - s * right };
  }

  // Kontrol kendaraan: gas/mundur (W/S atau joystick atas/bawah), setir (A/D atau joystick kiri/kanan), rem (Space / tombol Rem).
  readVehicle() {
    if (!this.enabled) return { t: 0, st: 0, b: 0 };
    const clamp = (v) => (v < -1 ? -1 : v > 1 ? 1 : v);
    const t = clamp((this.has('KeyW', 'ArrowUp') ? 1 : 0) - (this.has('KeyS', 'ArrowDown') ? 1 : 0) - this.joy.y);
    const st = clamp((this.has('KeyD', 'ArrowRight') ? 1 : 0) - (this.has('KeyA', 'ArrowLeft') ? 1 : 0) + this.joy.x);
    return { t, st, b: this.has('Space') || this.touchJump ? 1 : 0 };
  }

  isRun() { return this.has('ShiftLeft', 'ShiftRight') || this.touchRun; }
  isJump() { return this.has('Space') || this.touchJump; }

  consumeLook() {
    const l = { x: this.lookX, y: this.lookY };
    this.lookX = this.lookY = 0;
    return l;
  }
  consumeZoom() { const z = this.zoom; this.zoom = 0; return z; }
}
