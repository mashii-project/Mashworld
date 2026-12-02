import express from 'express';
import compression from 'compression';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { NET, VERSION, sanitizeLook } from '../shared/constants.js';
import { RoomManager } from './rooms.js';
import { ServerPlayer } from './players.js';
import { doAction, doPunch } from './game-state.js';
import { heliInput } from './heli.js';
import { listCharacters } from './vendor-utils.js';
import { initDatabase, saveProfile } from './database.js';
import { openAccount, saveAccount, sendWallet, loadOwners, homeList, setOnChange, setPlayersProvider, incomeTick } from './economy.js';
import { missionTick } from './missions.js';
import '../shared/world2.js';
import { sanitizeName, sanitizeChat, sanitizeCode, sanitizeUuid, makeLimiter, parseCmdBatch } from './validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 7777;
const MAX_CONNECTIONS = 40;
const ACTIONS = new Set(['interact', 'sit', 'reset', 'vehicle', 'seed', 'fish']);

const threeDir = path.join(ROOT, 'node_modules', 'three', 'build');
if (!fs.existsSync(path.join(threeDir, 'three.module.js'))) {
  console.error('three.js belum terpasang. Jalankan: npm install');
  process.exit(1);
}

await initDatabase(path.join(ROOT, 'data', 'game.db'));
loadOwners();

const noCache = (res) => res.setHeader('Cache-Control', 'no-cache');
const app = express();
app.disable('x-powered-by');
app.use(compression());
app.use('/vendor/three', express.static(threeDir, { maxAge: '7d' }));
// Modul tambahan Three.js dan loader VRM; memakai instance Three.js yang sama.
app.use('/vendor/three-addons', express.static(path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm'), { maxAge: '7d' }));
app.use('/vendor/three-vrm', express.static(path.join(ROOT, 'node_modules', '@pixiv', 'three-vrm', 'lib'), { maxAge: '7d' }));
app.use('/vendor/socket.io', express.static(path.join(ROOT, 'node_modules', 'socket.io', 'client-dist'), { maxAge: '7d' }));
app.use('/shared', express.static(path.join(ROOT, 'shared'), { setHeaders: noCache }));
app.use(express.static(path.join(ROOT, 'client'), { setHeaders: noCache }));

const characterDir = path.join(ROOT, 'client', 'assets', 'characters');
app.get('/api/characters', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ files: listCharacters(characterDir) });
});

const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 20000,
  pingInterval: 10000,
  pingTimeout: 10000,
  transports: ['websocket', 'polling']
});

const mgr = new RoomManager((code, event, data) => io.to(code).emit(event, data));
setOnChange(() => io.emit('homes', homeList()));

const allPlayers = function* () {
  for (const r of mgr.rooms.values()) yield* r.players.values();
};
setPlayersProvider(() => [...allPlayers()]);

app.get('/health', (req, res) => {
  res.json({
    status: 'ok', game: 'Mash World', version: VERSION.name, phase: VERSION.phase, part: 'heli', port: PORT,
    uptime: Math.round(process.uptime()), connections: io.engine.clientsCount,
    rooms: mgr.list(), vehiclesPerRoom: mgr.main.vehicles.length, homes: homeList().map((h) => ({ id: h.id, owner: h.owner, locked: h.locked })), memoryMB: Math.round(process.memoryUsage().rss / 1048576)
  });
});

io.on('connection', (socket) => {
  if (io.engine.clientsCount > MAX_CONNECTIONS) { socket.disconnect(true); return; }

  const ctx = { player: null, limRoom: makeLimiter(1, 3), limList: makeLimiter(2, 4), limHeli: makeLimiter(40, 60) };
  socket.emit('welcome', { id: socket.id, max: NET.maxPlayers, serverTime: Date.now(), version: VERSION.name, phase: VERSION.phase });

  const leave = () => {
    const p = ctx.player;
    if (!p) return;
    ctx.player = null;
    saveAccount(p);
    const room = mgr.leave(p);
    socket.leave(room ? room.code : '');
    if (room) {
      io.to(room.code).emit('player:left', { pid: p.pid, name: p.name });
      if (room.size > 0) room.say(`${p.name} keluar`);
    }
  };

  const join = (mode, data, cb) => {
    const reply = typeof cb === 'function' ? cb : () => {};
    if (!ctx.limRoom()) return reply({ ok: false, error: 'Terlalu cepat, coba lagi sebentar.' });
    if (ctx.player) return reply({ ok: false, error: 'Kamu sudah berada di sebuah room.' });
    const name = sanitizeName(data && data.name);
    if (!name) return reply({ ok: false, error: 'Nickname harus 2-16 karakter (huruf/angka).' });
    const look = sanitizeLook(data && data.look);
    const uuid = sanitizeUuid(data && data.uuid);

    let room = null;
    if (mode === 'quick') room = mgr.main;
    else if (mode === 'join') {
      const code = sanitizeCode(data && data.code);
      room = code ? mgr.rooms.get(code) : null;
      if (!room) return reply({ ok: false, error: 'Room tidak ditemukan.' });
    } else if (mode === 'create') {
      if (mgr.rooms.size >= NET.maxRooms) return reply({ ok: false, error: 'Jumlah room maksimum tercapai.' });
    }
    if (room && room.size >= NET.maxPlayers) return reply({ ok: false, error: 'Room penuh (maksimal 4 pemain).' });
    const lower = name.toLowerCase();
    for (const r of mgr.rooms.values()) {
      for (const q of r.players.values()) {
        if (q.nick === lower) return reply({ ok: false, error: 'Nickname sedang dipakai pemain online.' });
      }
    }
    const opened = openAccount(name, uuid);
    if (!opened.ok) return reply({ ok: false, error: opened.error });
    if (!room) room = mgr.createRoom();
    if (!room) return reply({ ok: false, error: 'Tidak bisa membuat room.' });

    const p = new ServerPlayer(socket, mgr.nextPid(), name, look, uuid);
    p.money = opened.acc.money;
    p.house = opened.acc.house;
    room.add(p);
    ctx.player = p;
    socket.join(room.code);
    socket.emit('vrms', [...room.players.values()]
      .filter((q) => q !== p && q.vrmFile)
      .map((q) => ({ pid: q.pid, file: q.vrmFile })));
    saveProfile(uuid, name, look);
    saveAccount(p);
    socket.to(room.code).emit('player:joined', p.info());
    room.say(`${name} bergabung`);

    const s = p.state;
    reply({
      ok: true, code: room.code, you: p.info(),
      players: [...room.players.values()].filter((q) => q !== p).map((q) => q.info()),
      vehicles: room.vehicleList(),
      t0: room.t0, serverTime: Date.now(), epoch: p.epoch, hp: p.hp,
      state: { x: s.x, y: s.y, z: s.z, ry: s.ry, vy: s.vy },
      history: room.chat.slice(-20)
    });
    sendWallet(p);
    socket.emit('homes', homeList());
  };

  socket.on('rooms:list', (cb) => {
    if (typeof cb !== 'function' || !ctx.limList()) return;
    cb({ ok: true, rooms: mgr.list() });
  });
  socket.on('room:quick', (d, cb) => join('quick', d, cb));
  socket.on('room:create', (d, cb) => join('create', d, cb));
  socket.on('room:join', (d, cb) => join('join', d, cb));
  socket.on('room:leave', () => leave());

  socket.on('cmd', (data) => {
    const p = ctx.player;
    if (!p || !p.lim.cmd()) return;
    const batch = parseCmdBatch(data);
    if (!batch || batch.epoch !== p.epoch) return;
    for (const c of batch.list) {
      if (c.s <= p.lastQueued) continue;
      if (p.queue.length >= 24) break;
      p.queue.push(c);
      p.lastQueued = c.s;
    }
  });

  socket.on('act', (type) => {
    const p = ctx.player;
    if (!p || !p.lim.act()) return;
    if (!ACTIONS.has(type)) return;
    const msg = doAction(p.room, p, type);
    if (msg) socket.emit('notice', msg);
  });

  socket.on('vrm', (file) => {
    const p = ctx.player;
    if (!p || !p.room) return;
    const safe = typeof file === 'string' && /^[\w][\w .()-]{0,60}\.(vrm|glb|txt)$/i.test(file)
      && listCharacters(characterDir).some((f) => f.name === file) ? file : null;
    p.vrmFile = safe;
    socket.to(p.room.code).emit('vrm', { pid: p.pid, file: safe });
  });

  socket.on('heli', (d) => {
    const p = ctx.player;
    if (!p || !p.room || !ctx.limHeli()) return;
    heliInput(p.room, p, d);
  });

  socket.on('punch', () => {
    const p = ctx.player;
    if (!p || !p.lim.punch()) return;
    const msg = doPunch(p.room, p);
    if (msg) socket.emit('notice', msg);
  });

  socket.on('chat', (text) => {
    const p = ctx.player;
    if (!p) return;
    if (!p.lim.chat()) { socket.emit('notice', 'Chat terlalu cepat, tunggu sebentar.'); return; }
    const t = sanitizeChat(text);
    if (!t) return;
    const m = { pid: p.pid, name: p.name, text: t };
    p.room.pushChat(m);
    io.to(p.room.code).emit('chat', m);
  });

  socket.on('disconnect', () => leave());
});

let slow = 0;
setInterval(() => {
  const t0 = process.hrtime.bigint();
  mgr.tick();
  const now = Date.now();
  for (const r of mgr.rooms.values()) { incomeTick(r, NET.tickDt); missionTick(r, now); }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  if (ms > 30 && ++slow % 10 === 1) console.warn(`Tick lambat: ${ms.toFixed(1)} ms`);
}, 1000 / NET.tickRate);

setInterval(() => { if (io.engine.clientsCount > 0) io.emit('homes', homeList()); }, 10000);

const saveAll = () => { for (const p of allPlayers()) saveAccount(p); };
setInterval(saveAll, 30000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { saveAll(); process.exit(0); });

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Mash World v${VERSION.name} (Phase ${VERSION.phase}, helikopter) berjalan di http://localhost:${PORT}`);
});
