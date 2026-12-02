// Kontrol kendaraan NON-ANALOG, layout ala game balapan mobile:
// - Mobil/motor: kiri belok, kanan GAS/MUNDUR/REM
// - Saat di kendaraan joystick dan tombol jalan kaki disembunyikan agar tidak bertumpuk
// - Helikopter: kiri belok, kanan MAJU/MUNDUR/NAIK/TURUN
// - Jalan kaki tetap memakai joystick analog
export function setupVehicleControls(game) {
  const st = { up: 0, down: 0, left: 0, right: 0, rise: 0, sink: 0, brake: 0 };
  const keys = new Set();

  const isTyping = (e) => { const t = e.target && e.target.tagName; return t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA'; };
  const playing = () => game.mode === 'play' && game.player && !game.paused && !game.chatOpen;
  const inHeli = () => !!(game.heli && game.heli.ride !== null && game.heli.ride !== undefined);
  const mode = () => (inHeli() ? 'heli' : game.player && game.player.driving ? 'vehicle' : 'walk');

  if (game.controls) {
    game.controls.readVehicle = () => ({ t: st.up - st.down, st: st.right - st.left, b: st.brake });
  }

  const map = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    Space: 'rise', ShiftLeft: 'sink', ShiftRight: 'sink', KeyB: 'brake'
  };
  const down = (code) => { if (map[code]) st[map[code]] = 1; };
  const up = (code) => { if (map[code]) st[map[code]] = 0; };
  window.addEventListener('keydown', (e) => { if (!isTyping(e)) { keys.add(e.code); down(e.code); } });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); up(e.code); });
  window.addEventListener('blur', () => { keys.clear(); for (const k of Object.keys(st)) st[k] = 0; });

  setInterval(() => {
    if (!playing() || mode() !== 'heli' || !game.net) return;
    game.net.send('heli', { f: st.up - st.down, y: st.rise - st.sink, l: st.left - st.right });
  }, 50);

  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:20;pointer-events:none;display:none';
  const btns = {};
  const mk = (id, label, css, code) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'position:absolute;pointer-events:auto;touch-action:none;border:2px solid rgba(255,255,255,.45);background:rgba(20,24,50,.62);color:#fff;font:700 15px system-ui,sans-serif;border-radius:18px;width:86px;height:74px;' + css;
    if (code) {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); down(code); b.style.background = 'rgba(80,120,255,.8)'; });
      const release = () => { up(code); b.style.background = 'rgba(20,24,50,.62)'; };
      b.addEventListener('pointerup', release);
      b.addEventListener('pointercancel', release);
      b.addEventListener('pointerleave', release);
    }
    wrap.appendChild(b);
    btns[id] = b;
    return b;
  };

  // KIRI: kemudi
  mk('left', '◀', 'left:20px;bottom:36px', 'KeyA');
  mk('right', '▶', 'left:130px;bottom:36px', 'KeyD');

  // KANAN: mobil/motor
  mk('up', 'GAS', 'right:20px;bottom:36px', 'KeyW');
  mk('down', 'MUNDUR', 'right:20px;bottom:130px', 'KeyS');
  mk('brake', 'REM', 'right:130px;bottom:36px', 'KeyB');

  // KANAN: helikopter (maju/mundur + naik/turun)
  mk('hforward', 'MAJU', 'right:20px;bottom:36px', 'KeyW');
  mk('hback', 'MUNDUR', 'right:130px;bottom:36px', 'KeyS');
  mk('rise', '▲ NAIK', 'right:20px;bottom:130px', 'Space');
  mk('sink', '▼ TURUN', 'right:130px;bottom:130px', 'ShiftLeft');

  const exit = mk('exit', 'KELUAR', 'left:50%;margin-left:-52px;top:16px', null);
  exit.style.width = '104px';
  exit.style.height = '46px';
  exit.addEventListener('pointerdown', (e) => { e.preventDefault(); if (playing()) game.net.send('act', 'vehicle'); });
  document.body.appendChild(wrap);

  const originalFrame = game.frame.bind(game);
  game.frame = () => {
    originalFrame();
    const m = playing() ? mode() : 'walk';
    wrap.style.display = m === 'walk' ? 'none' : 'block';
    const joy = document.getElementById('joy'), tb = document.getElementById('tbtns');
    const inVeh = m !== 'walk';
    if (joy) joy.style.visibility = inVeh ? 'hidden' : '';
    if (tb) tb.querySelectorAll('button').forEach((b) => {
      const a = b.dataset.act;
      b.style.visibility = inVeh && a !== 'escape' && a !== 'chat' && a !== 'zoom' ? 'hidden' : '';
    });
    if (m !== 'walk') {
      const heli = m === 'heli';
      btns.up.style.display = heli ? 'none' : 'block';
      btns.down.style.display = heli ? 'none' : 'block';
      btns.brake.style.display = heli ? 'none' : 'block';
      btns.hforward.style.display = heli ? 'block' : 'none';
      btns.hback.style.display = heli ? 'block' : 'none';
      btns.rise.style.display = heli ? 'block' : 'none';
      btns.sink.style.display = heli ? 'block' : 'none';
    }
  };
}
