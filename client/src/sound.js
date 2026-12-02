export function addSound(game) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  let ctx, bus, engine, engineGain, muted = false, previous = null, stride = 0;
  try { muted = localStorage.getItem('aco.mute') === '1'; } catch (e) { /* abaikan */ }
  const toggle = document.createElement('button');
  toggle.className = 'btn ghost';
  toggle.type = 'button';
  const label = () => { toggle.textContent = muted ? 'Suara: Mati' : 'Suara: Aktif'; toggle.setAttribute('aria-pressed', String(!muted)); };
  label();
  const panel = document.querySelector('#s-settings .panel');
  if (panel) panel.insertBefore(toggle, document.getElementById('btn-fs'));
  const VOL = 0.9;
  function unlock() {
    if (!ctx) {
      ctx = new Audio(); bus = ctx.createGain(); bus.gain.value = muted ? 0 : VOL; bus.connect(ctx.destination);
      engine = ctx.createOscillator(); engine.type = 'triangle';
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(engineGain); engineGain.connect(bus); engine.start();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  for (const event of ['pointerup', 'keydown', 'click']) window.addEventListener(event, unlock, { capture: true, passive: true });
  toggle.addEventListener('click', () => {
    muted = !muted; label();
    try { localStorage.setItem('aco.mute', muted ? '1' : '0'); } catch (e) { /* abaikan */ }
    if (bus) bus.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, .02);
  });
  function tone(a, b, seconds, volume, type = 'sine') {
    if (muted || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + seconds);
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(volume, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + seconds);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + seconds); o.onended = () => { o.disconnect(); g.disconnect(); };
  }
  const frame = game.frame.bind(game);
  game.frame = () => {
    frame();
    const p = game.player, active = game.mode === 'play' && !game.paused && !game.chatOpen && !document.hidden;
    const v = active && p && p.driving ? p.pred.veh : null;
    if (ctx && ctx.state === 'running') {
      engine.frequency.setTargetAtTime(v ? (v.type === 'moto' ? 65 : 42) + Math.abs(v.speed) * 3 : 42, ctx.currentTime, .09);
      engineGain.gain.setTargetAtTime(v ? .1 + Math.min(.16, Math.abs(v.speed) * .006) : 0, ctx.currentTime, .05);
    }
    if (!active || !p) { previous = null; stride = 0; return; }
    const now = { p, x: p.pos.x, z: p.pos.z, grounded: p.state.grounded, driving: p.driving, epoch: p.pred.epoch };
    if (previous && previous.p === p) {
      if (now.driving !== previous.driving) tone(now.driving ? 330 : 480, now.driving ? 520 : 300, .13, .2, 'triangle');
      if (!now.driving && !previous.driving && now.epoch === previous.epoch) {
        if (previous.grounded && !now.grounded && p.state.vy > 0) tone(230, 470, .13, .18, 'triangle');
        if (!previous.grounded && now.grounded) tone(120, 49, .11, .2, 'triangle');
        const d = Math.hypot(now.x - previous.x, now.z - previous.z);
        if (now.grounded && previous.grounded && p.state.moving && d < 1.5) {
          stride += d;
          if (stride >= (p.state.run ? 1.65 : 1.2)) { stride = 0; tone(110, 46, .08, .16, 'triangle'); }
        } else stride = 0;
      } else stride = 0;
    }
    previous = now;
  };
  return { tone };
}
