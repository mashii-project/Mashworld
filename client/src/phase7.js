import { Homes } from './homes.js';
import { NPCs } from './npcs.js';
import { SAFE_ZONE } from '/shared/constants.js';
import { HOMES } from '/shared/map.js';

const PUNCH_COOLDOWN = 0.6, PUNCH_ANIM = 0.18;

function showError(e) {
  const box = document.getElementById('err');
  if (box) box.textContent += String((e && e.stack) || e) + '\n';
}

// Phase 7 (Part 1-4): rumah masuk, NPC berjalan + dialog, memukul (dengan animasi), NPC marah.
export function setupPhase7(game, sound) {
  const tone = sound && sound.tone ? sound.tone : () => {};

  const bubble = document.createElement('div');
  bubble.style.cssText = 'position:fixed;left:50%;bottom:30%;transform:translateX(-50%);z-index:15;max-width:86vw;padding:10px 16px;border-radius:14px;background:rgba(10,14,28,.85);border:1px solid #8fd8ff;color:#fff;font:15px system-ui,sans-serif;pointer-events:none;display:none;text-align:center';
  document.body.appendChild(bubble);
  let bubbleTimer = 0;
  const speak = (name, text) => {
    bubble.textContent = '';
    const b = document.createElement('b');
    b.style.color = '#ff9ccb';
    b.textContent = name + ': ';
    bubble.appendChild(b);
    bubble.appendChild(document.createTextNode(text));
    bubble.style.display = 'block';
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { bubble.style.display = 'none'; }, 3200);
  };

  const homes = new Homes(game.scene);
  const npcs = new NPCs(game.scene, speak, tone);

  // tandai rumah di mini-map
  try {
    const g = game.minimap.bg.getContext('2d');
    g.fillStyle = '#ffd24a';
    g.strokeStyle = '#6d5a20';
    for (const h of HOMES) {
      g.fillRect((h.x - h.w / 2 + 150) * 2, (h.z - h.d / 2 + 150) * 2, h.w * 2, h.d * 2);
      g.strokeRect((h.x - h.w / 2 + 150) * 2, (h.z - h.d / 2 + 150) * 2, h.w * 2, h.d * 2);
    }
  } catch (e) { showError(e); }

  const playing = () => game.mode === 'play' && game.player && !game.paused && !game.chatOpen;
  const typing = (e) => { const t = e.target && e.target.tagName; return t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA'; };

  const api = { homes, npcs, onPunch: null };
  game.phase7 = api;

  let lastPunch = -10, punchAnim = 0;
  const nowSec = () => performance.now() / 1000;
  function punch() {
    if (!playing() || game.player.driving || game.player.riding) return;
    const t = nowSec();
    if (t - lastPunch < PUNCH_COOLDOWN) return;
    lastPunch = t;
    punchAnim = PUNCH_ANIM;
    const ch = game.player.char;
    if (ch && ch.punch) ch.punch(); // animasi lengan memukul
    tone(220, 90, 0.08, 0.3, 'square');
    if (api.onPunch) api.onPunch();
    const p = game.player.pos;
    if (Math.hypot(p.x - SAFE_ZONE.x, p.z - SAFE_ZONE.z) <= SAFE_ZONE.r) { game.ui.toast('Tidak boleh memukul di zona aman'); return; }
    const n = npcs.hit(p);
    if (n) game.ui.toast('Memukul ' + n.def.name);
  }

  game.renderer.domElement.addEventListener('mousedown', (e) => { if (e.button === 0 && !game.controls.isTouch) punch(); });
  window.addEventListener('keydown', (e) => {
    if (typing(e) || e.repeat) return;
    if (e.code === 'KeyQ') punch();
    if (e.code === 'KeyE' && playing()) npcs.talk(game.player.pos);
  });
  if (game.controls.isTouch) {
    const btn = document.createElement('button');
    btn.textContent = 'Pukul';
    btn.style.cssText = 'position:absolute;right:190px;bottom:86px;width:68px;height:68px;border-radius:50%;border:2px solid rgba(255,255,255,.4);background:rgba(220,60,80,.65);color:#fff;font:700 14px system-ui,sans-serif;pointer-events:auto;touch-action:none';
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); punch(); });
    document.getElementById('touch').appendChild(btn);
    const talk = document.createElement('button');
    talk.textContent = 'Bicara';
    talk.style.cssText = 'position:absolute;right:190px;bottom:160px;width:68px;height:48px;border-radius:14px;border:2px solid rgba(255,255,255,.4);background:rgba(20,24,50,.6);color:#fff;font:700 13px system-ui,sans-serif;pointer-events:auto;touch-action:none';
    talk.addEventListener('pointerdown', (e) => { e.preventDefault(); if (playing()) npcs.talk(game.player.pos); });
    document.getElementById('touch').appendChild(talk);
  }

  const original = game.frame.bind(game);
  let last = performance.now();
  let failed = false;
  game.frame = () => {
    const t = performance.now();
    const dt = Math.min((t - last) / 1000, 0.1);
    last = t;
    original();
    if (failed) return;
    try {
      const p = game.mode === 'play' && game.player ? game.player : null;
      homes.update(p ? p.pos : null, dt);
      npcs.update(game.worldTime(), dt, p ? p.pos : null);
      if (p && punchAnim > 0 && !p.driving && !p.riding) {
        punchAnim -= dt;
        const off = 0.3 * Math.sin(Math.PI * Math.max(0, 1 - punchAnim / PUNCH_ANIM));
        const g = p.char.group;
        g.position.x += Math.sin(p.heading) * off;
        g.position.z += Math.cos(p.heading) * off;
      }
      if (!p) bubble.style.display = 'none';
    } catch (e) { failed = true; showError(e); }
  };
}
