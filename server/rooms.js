import { NET } from '../shared/constants.js';
import { snapshot, processCommands, spawnPlayer, createVehicles, tickVehicles, releaseVehicle, vehicleInfo, regenerate } from './game-state.js';
import { fishTick } from './fishing.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const randomCode = () => Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

export class Room {
  constructor(code, emit, persistent = false) {
    this.code = code;
    this.emit = emit;
    this.persistent = persistent;
    this.players = new Map();
    this.t0 = Date.now();
    this.chat = [];
    this.vehicles = createVehicles();
    this.lastV = {};
  }

  get size() { return this.players.size; }

  vehicleList() { return this.vehicles.map(vehicleInfo); }

  freeSlot() {
    const used = new Set([...this.players.values()].map((p) => p.slot));
    for (let i = 0; i < NET.maxPlayers; i++) if (!used.has(i)) return i;
    return 0;
  }

  add(p) {
    spawnPlayer(p, this.freeSlot());
    p.room = this;
    this.players.set(p.pid, p);
  }

  remove(pid) {
    const p = this.players.get(pid);
    if (!p) return null;
    releaseVehicle(this, p);
    this.players.delete(pid);
    p.queue.length = 0;
    p.room = null;
    return p;
  }

  pushChat(m) {
    this.chat.push(m);
    if (this.chat.length > 30) this.chat.shift();
  }

  say(text) {
    const m = { pid: 0, name: '', text, sys: true };
    this.pushChat(m);
    this.emit(this.code, 'chat', m);
  }

  tick(now) {
    if (!this.players.size) return;
    for (const p of this.players.values()) processCommands(p, this);
    tickVehicles(this, NET.tickDt);
    regenerate(this, NET.tickDt);
    fishTick(this, now);
    this.emit(this.code, 'snap', snapshot(this, now));
  }

  summary() { return { code: this.code, players: this.size, max: NET.maxPlayers }; }
}

export class RoomManager {
  constructor(emit) {
    this.emit = emit;
    this.rooms = new Map();
    this.pidCounter = 0;
    this.main = this.createRoom(NET.defaultRoom, true);
  }

  nextPid() { return ++this.pidCounter; }

  createRoom(code, persistent = false) {
    if (!persistent && this.rooms.size >= NET.maxRooms) return null;
    if (!code) { do { code = randomCode(); } while (this.rooms.has(code)); }
    const room = new Room(code, this.emit, persistent);
    this.rooms.set(code, room);
    return room;
  }

  leave(p) {
    const room = p.room;
    if (!room) return null;
    room.remove(p.pid);
    if (!room.persistent && room.size === 0) this.rooms.delete(room.code);
    return room;
  }

  list() { return [...this.rooms.values()].map((r) => r.summary()); }

  tick() {
    const now = Date.now();
    for (const r of this.rooms.values()) r.tick(now);
  }
}
