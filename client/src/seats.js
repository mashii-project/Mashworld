import { VEHICLE, seatWorld, ENTER_RANGE } from '/shared/vehicle.js';

// Phase 7E (klien): penumpang di kendaraan (mobil 4, motor 2), petunjuk F, dan animasi pukulan pemain lain.
export function setupSeats(game) {
  let ride = null;

  const provider = () => {
    if (!ride || game.mode !== 'play') return null;
    const view = game.vehicles.get(ride.veh);
    if (!view) return null;
    const idx = (view.server.passengers || []).indexOf(game.myPidValue);
    if (idx < 0) return null;
    const p = seatWorld({ x: view.state.x, z: view.state.z, ry: view.state.ry, type: view.type }, idx + 1);
    return { x: p.x, z: p.z, ry: view.state.ry, type: view.type };
  };

  const attach = setInterval(() => {
    const s = game.net && game.net.socket;
    if (!s) return;
    clearInterval(attach);
    s.on('ride', (d) => { ride = d && typeof d.veh === 'number' ? d : null; });
    s.on('punched', (e) => {
      if (!e || e.pid === game.myPidValue) return;
      const r = game.remotes.get(e.pid);
      if (r && r.char && r.char.punch) r.char.punch();
    });
  }, 200);

  // pasang provider ke pemain lokal sebelum frame diproses
  const originalFrame = game.frame.bind(game);
  game.frame = () => {
    if (game.mode !== 'play') ride = null;
    if (game.player && game.player.rideProvider !== provider) game.player.rideProvider = provider;
    originalFrame();
  };

  // pemain lain yang duduk sebagai penumpang: posisikan di kursi tepat sebelum render
  const renderer = game.renderer;
  const baseRender = renderer.render.bind(renderer);
  renderer.render = (scene, camera) => {
    try {
      game.vehicles.forEach((view) => {
        const list = view.server.passengers || [];
        list.forEach((pid, i) => {
          if (pid === game.myPidValue) return;
          const r = game.remotes.get(pid);
          if (!r) return;
          const g = r.char.group;
          const p = seatWorld({ x: view.state.x, z: view.state.z, ry: view.state.ry, type: view.type }, i + 1);
          g.position.set(p.x, view.type === 'moto' ? 0.3 : 0.45, p.z);
          g.rotation.y = view.state.ry;
          g.visible = g.visible && view.type === 'moto';
        });
      });
    } catch (e) { /* jangan hentikan render */ }
    baseRender(scene, camera);
  };

  // petunjuk F: kendaraan terdekat menentukan peran (pengemudi / penumpang)
  const originalPrompt = game.promptFor.bind(game);
  game.promptFor = (p) => {
    if (provider()) return 'F — Turun dari kendaraan';
    if (!p.driving && !p.state.sit) {
      let best = null, bd = ENTER_RANGE * ENTER_RANGE;
      game.vehicles.forEach((v) => {
        const d = (v.state.x - p.pos.x) ** 2 + (v.state.z - p.pos.z) ** 2;
        if (d < bd) { bd = d; best = v; }
      });
      if (best) {
        const T = VEHICLE[best.type];
        if (best.server.driver === -1) return 'F — Naik ' + T.name + ' (pengemudi)';
        const used = (best.server.passengers || []).length + 1;
        return used < T.seats ? `F — Naik ${T.name} sebagai penumpang (kursi ${used + 1}/${T.seats})` : T.name + ' penuh';
      }
    }
    return originalPrompt(p);
  };
}
