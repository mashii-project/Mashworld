import { makeLimiter } from './validation.js';
import { HP } from '../shared/constants.js';

export class ServerPlayer {
  constructor(socket, pid, name, look, uuid) {
    this.socket = socket;
    this.pid = pid;
    this.name = name;
    this.nick = String(name).toLowerCase();
    this.look = look;
    this.uuid = uuid;
    this.room = null;
    this.state = null;
    this.veh = -1;
    this.rideVeh = -1;
    this.hp = HP.max;
    this.healAt = 0;
    this.money = 0;
    this.house = -1;
    this.seed = 'wortel';
    this.mission = null;
    this.pendingBuy = null;
    this.incomeT = 0;
    this.punchAt = 0;
    this.slot = 0;
    this.queue = [];
    this.credit = 0;
    this.lastSeq = 0;
    this.lastQueued = 0;
    this.epoch = 0;
    this.lim = { cmd: makeLimiter(45, 70), chat: makeLimiter(0.8, 3), act: makeLimiter(4, 6), punch: makeLimiter(3, 4) };
  }

  info() { return { pid: this.pid, name: this.name, look: this.look }; }
}
