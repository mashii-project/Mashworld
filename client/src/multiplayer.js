// Pembungkus Socket.IO client. Modul client dimuat dari server sendiri (tanpa CDN).
export class Multiplayer {
  constructor() {
    this.socket = null;
    this.connected = false;
    this.handlers = new Map();
  }

  on(event, fn) {
    if (!this.handlers.has(event)) this.handlers.set(event, []);
    this.handlers.get(event).push(fn);
  }

  fire(event, data) {
    for (const fn of this.handlers.get(event) || []) fn(data);
  }

  async connect() {
    let mod;
    try { mod = await import('/vendor/socket.io/socket.io.esm.min.js'); }
    catch (e) { mod = await import('/socket.io/socket.io.esm.min.js'); }
    this.socket = mod.io({ transports: ['websocket', 'polling'], reconnectionDelay: 800, reconnectionDelayMax: 4000 });
    const s = this.socket;
    s.on('connect', () => { this.connected = true; this.fire('connect'); });
    s.on('disconnect', (reason) => { this.connected = false; this.fire('disconnect', reason); });
    s.on('connect_error', (err) => { this.connected = false; this.fire('connect_error', err); });
    for (const ev of ['welcome', 'snap', 'player:joined', 'player:left', 'chat', 'notice']) s.on(ev, (d) => this.fire(ev, d));
  }

  send(event, data) {
    if (this.connected) this.socket.emit(event, data);
  }

  request(event, data, timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
      if (!this.connected) { reject(new Error('offline')); return; }
      this.socket.timeout(timeoutMs).emit(event, data, (err, res) => (err ? reject(err) : resolve(res)));
    });
  }
}
