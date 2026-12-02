import { HOMES } from '/shared/map.js';
import { PLOTS, CROPS, CELL_RANGE } from '/shared/garden.js';
import { setDoorLocked } from '/shared/doors.js';
import { createNameTag } from './characters.js';
import { GardenView } from './garden.js';

const DOOR_RANGE = 3.2;

// Phase 7B/7C (klien): dompet, papan rumah, kunci pintu, kebun, benih, dan pukulan ke server.
export function setupEconomy(game, sound) {
  const tone = sound && sound.tone ? sound.tone : () => {};
  let wallet = { money: 0, house: -1, seed: 'wortel' };
  let homes = [];
  const signs = new Map();
  const garden = new GardenView(game.scene);

  const card = document.getElementById('pcard');
  const moneyEl = document.createElement('div');
  moneyEl.style.cssText = 'margin-top:5px;font-size:13px;font-weight:700;color:#ffd24a';
  if (card) card.appendChild(moneyEl);
  const seedName = () => (CROPS[wallet.seed] || CROPS.wortel).name;
  const showMoney = () => {
    moneyEl.textContent = 'Rp ' + wallet.money + (wallet.house >= 0 ? '  ·  Rumah #' + (wallet.house + 1) : '') + '  ·  Benih: ' + seedName();
  };
  showMoney();

  function refreshSigns() {
    for (const h of HOMES) {
      const info = homes.find((x) => x.id === h.id);
      if (!info) continue;
      const text = info.owner ? 'Rumah ' + info.owner + (info.locked ? ' (terkunci)' : '') : 'Dijual Rp ' + info.price;
      const old = signs.get(h.id);
      if (old && old.text === text) continue;
      if (old) {
        game.scene.remove(old.sprite);
        if (old.sprite.material.map) old.sprite.material.map.dispose();
        old.sprite.material.dispose();
      }
      const sprite = createNameTag(text);
      sprite.scale.set(3.4, 0.85, 1);
      sprite.position.set(h.door.x, 3.3, h.door.z + 0.9);
      game.scene.add(sprite);
      signs.set(h.id, { text, sprite });
    }
  }

  function applyHomes(list) {
    homes = list;
    refreshSigns();
    garden.setState(list);
    for (const info of list) {
      setDoorLocked(info.id, !!info.locked);
      if (game.phase7 && game.phase7.homes) game.phase7.homes.setLocked(info.id, !!info.locked);
    }
  }

  const attach = setInterval(() => {
    const s = game.net && game.net.socket;
    if (!s) return;
    clearInterval(attach);
    s.on('wallet', (w) => { wallet = w; showMoney(); });
    s.on('homes', (list) => applyHomes(list));
    s.on('hit', (e) => { if (e && e.to === game.myPidValue) tone(180, 60, 0.2, 0.3, 'sawtooth'); });
  }, 200);

  const nearDoor = (pos) => HOMES.find((h) => Math.hypot(h.door.x - pos.x, h.door.z - pos.z) <= DOOR_RANGE);
  function nearCell(pos) {
    let best = null, bd = CELL_RANGE * CELL_RANGE;
    HOMES.forEach((h, i) => {
      const plot = PLOTS[i];
      if (!plot) return;
      plot.cells.forEach((c, idx) => {
        const d = (c.x - pos.x) ** 2 + (c.z - pos.z) ** 2;
        if (d < bd) { bd = d; best = { id: h.id, idx }; }
      });
    });
    return best;
  }

  const originalPrompt = game.promptFor.bind(game);
  game.promptFor = (p) => {
    if (!p.driving) {
      const h = nearDoor(p.pos);
      const info = h && homes.find((x) => x.id === h.id);
      if (info) {
        if (!info.owner) return 'E — Beli Rumah #' + (h.id + 1) + ' (Rp ' + info.price + ')';
        if (info.owner === game.myName) return info.locked ? 'E — Buka kunci pintu' : 'E — Kunci pintu rumahmu';
        return info.locked ? 'Rumah ' + info.owner + ' terkunci' : 'Rumah ' + info.owner + ' — silakan masuk';
      }
      const c = nearCell(p.pos);
      const ci = c && homes.find((x) => x.id === c.id);
      if (ci && ci.owner) {
        if (ci.owner !== game.myName) return 'Kebun milik ' + ci.owner;
        const s = ci.garden[c.idx];
        if (!s) { const crop = CROPS[wallet.seed] || CROPS.wortel; return 'E — Tanam ' + crop.name + ' (Rp ' + crop.seed + ')   T — ganti benih'; }
        const name = CROPS[s.c].name;
        if (s.r) return 'E — Panen ' + name + ' (+Rp ' + CROPS[s.c].reward + ')';
        if (!s.w) return 'E — Siram ' + name + ' (' + s.p + '%)';
        return name + ' tumbuh ' + s.p + '%';
      }
    }
    return originalPrompt(p);
  };

  const playing = () => game.mode === 'play' && game.player && !game.paused && !game.chatOpen;
  window.addEventListener('keydown', (e) => {
    const t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA' || e.repeat) return;
    if (e.code === 'KeyT' && playing()) game.net.send('act', 'seed');
  });
  if (game.controls.isTouch) {
    const btn = document.createElement('button');
    btn.textContent = 'Benih';
    btn.style.cssText = 'position:absolute;right:190px;bottom:214px;width:68px;height:44px;border-radius:14px;border:2px solid rgba(255,255,255,.4);background:rgba(40,120,60,.65);color:#fff;font:700 13px system-ui,sans-serif;pointer-events:auto;touch-action:none';
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (playing()) game.net.send('act', 'seed'); });
    document.getElementById('touch').appendChild(btn);
  }

  if (game.phase7) game.phase7.onPunch = () => game.net.send('punch');
}
