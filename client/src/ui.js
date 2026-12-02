import { PALETTE } from '/shared/constants.js';

const $ = (id) => document.getElementById(id);
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export class UI {
  constructor() {
    this.screens = {
      menu: $('menu'), play: $('s-play'), char: $('s-char'),
      settings: $('s-settings'), about: $('s-about'), pause: $('pause')
    };
    this.current = null;
    this.settingsReturn = 'menu';
    this.hud = $('hud');
    this.touch = $('touch');
    this.promptEl = $('prompt');
    this.toastEl = $('toast');
    this.fpsEl = $('fps');
    this.nick = $('nick');
    this.opts = $('opts');
    this.statusEl = $('srv-status');
    this.joinMsg = $('join-msg');
    this.roomsEl = $('rooms');
    this.roomInfo = $('roominfo');
    this.chatLog = $('chat-log');
    this.chatInput = $('chat-input');
    this.hpFill = $('hp-fill');
    this.hpText = $('hp-text');
    this.pname = $('pname');
    this.toastTimer = 0;
    this.lastPrompt = '';
    this.lastHp = -1;
    this.chatOpen = false;
    setInterval(() => this.fadeChat(), 2000);
  }

  // name: salah satu dari menu, play, char, settings, about, pause; null menutup semua layar.
  showScreen(name) {
    for (const [key, el] of Object.entries(this.screens)) el.classList.toggle('hidden', key !== name);
    this.current = name;
  }

  buildOptions(look, onChange) {
    const defs = [
      { key: 'g', label: 'Gender', items: [['m', 'Pria'], ['f', 'Wanita']] },
      { key: 'skin', label: 'Warna kulit', items: PALETTE.skin.map((c, i) => [i, hex(c)]), color: true },
      { key: 'hair', label: 'Warna rambut', items: PALETTE.hair.map((c, i) => [i, hex(c)]), color: true },
      { key: 'hs', label: 'Gaya rambut', items: [[0, 'Pendek'], [1, 'Panjang'], [2, 'Twin-tail']] },
      { key: 'top', label: 'Atasan', items: PALETTE.top.map((c, i) => [i, hex(c)]), color: true },
      { key: 'bottom', label: 'Bawahan', items: PALETTE.bottom.map((c, i) => [i, hex(c)]), color: true }
    ];
    this.opts.innerHTML = '';
    const refreshers = [];
    for (const d of defs) {
      const row = document.createElement('div');
      row.className = 'orow';
      const label = document.createElement('label');
      label.textContent = d.label;
      const wrap = document.createElement('div');
      wrap.className = 'choices';
      const buttons = d.items.map(([value, view]) => {
        const b = document.createElement('button');
        b.type = 'button';
        if (d.color) { b.className = 'sw'; b.style.background = view; b.title = d.label; }
        else b.textContent = view;
        b.addEventListener('click', () => {
          look[d.key] = value;
          refreshers.forEach((r) => r());
          onChange(look);
        });
        wrap.appendChild(b);
        return [value, b];
      });
      refreshers.push(() => buttons.forEach(([v, b]) => b.classList.toggle('on', look[d.key] === v)));
      row.appendChild(label);
      row.appendChild(wrap);
      this.opts.appendChild(row);
    }
    refreshers.forEach((r) => r());
  }

  showHud(on) { this.hud.classList.toggle('hidden', !on); }
  showTouch(on) { this.touch.classList.toggle('hidden', !on); }

  setStatus(text, ok) {
    this.statusEl.textContent = text;
    this.statusEl.className = 'status ' + (ok ? 'on' : 'off');
  }

  setJoinMsg(text) { this.joinMsg.textContent = text || ''; }

  renderRooms(list, onJoin) {
    this.roomsEl.innerHTML = '';
    for (const r of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${r.code}  ${r.players}/${r.max}`;
      b.disabled = r.players >= r.max;
      b.addEventListener('click', () => onJoin(r.code));
      this.roomsEl.appendChild(b);
    }
  }

  setRoomInfo(code, names, meName, vehicleCount) {
    this.roomInfo.innerHTML = '';
    const head = document.createElement('div');
    const b = document.createElement('b');
    b.textContent = 'Room ' + code;
    head.appendChild(b);
    head.appendChild(document.createTextNode(`  ${names.length}/4`));
    this.roomInfo.appendChild(head);
    for (const n of names) {
      const d = document.createElement('div');
      d.textContent = '• ' + n;
      if (n === meName) d.className = 'me';
      this.roomInfo.appendChild(d);
    }
    const v = document.createElement('div');
    v.textContent = vehicleCount > 0 ? `Kendaraan: ${vehicleCount} (G di peta)` : 'Kendaraan: 0 — restart server!';
    if (vehicleCount === 0) v.className = 'warn';
    this.roomInfo.appendChild(v);
  }

  setPlayerName(name) { this.pname.textContent = name; }

  setHp(hp, max) {
    if (hp === this.lastHp) return;
    this.lastHp = hp;
    const pct = Math.max(0, Math.min(100, (hp / max) * 100));
    this.hpFill.style.width = pct + '%';
    this.hpFill.classList.toggle('low', pct < 30);
    this.hpText.textContent = `HP ${hp}/${max}`;
  }

  clearChat() { this.chatLog.innerHTML = ''; }

  addChat(m) {
    const d = document.createElement('div');
    d.dataset.t = String(Date.now());
    if (m.sys) { d.className = 'sys'; d.textContent = m.text; }
    else {
      const b = document.createElement('b');
      b.textContent = m.name + ': ';
      d.appendChild(b);
      d.appendChild(document.createTextNode(m.text));
    }
    this.chatLog.appendChild(d);
    while (this.chatLog.children.length > 40) this.chatLog.removeChild(this.chatLog.firstChild);
  }

  fadeChat() {
    if (this.chatOpen) return;
    const now = Date.now();
    for (const d of this.chatLog.children) if (now - Number(d.dataset.t) > 14000) d.classList.add('old');
  }

  openChat() {
    this.chatOpen = true;
    for (const d of this.chatLog.children) d.classList.remove('old');
    this.chatInput.classList.remove('hidden');
    this.chatInput.value = '';
    this.chatInput.focus();
  }

  closeChat() {
    this.chatOpen = false;
    this.chatInput.classList.add('hidden');
    this.chatInput.blur();
  }

  setPrompt(text) {
    if (text === this.lastPrompt) return;
    this.lastPrompt = text;
    this.promptEl.textContent = text;
    this.promptEl.classList.toggle('hidden', !text);
  }

  toast(msg, ms = 2600) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), ms);
  }

  setFps(text) {
    this.fpsEl.classList.toggle('hidden', !text);
    if (text) this.fpsEl.textContent = text;
  }
}
