export const VERSION = { name: '0.6.0', phase: 6 };
export const WORLD = { size: 4400, half: 2200, bound: 2185 };
export const SIM = { dt: 1 / 30, maxSteps: 5 };
export const PLAYER = { walk: 134, run: 256, radius: 0.45, jump: 224, gravity: 704, turnRate: 14 };
export const ANIM = { IDLE: 0, WALK: 1, RUN: 2, JUMP: 3, SIT: 4 };
export const CAMERA = { dist: 240, min: 96, max: 448, height: 51.2, minPitch: -0.2, maxPitch: 1.15, sens: 0.0022 };
export const DAY_LENGTH = 240;
export const RANGE = { interact: 2.6 };
export const SAFE_ZONE = { x: 0, z: 12, r: 18 };
export const HP = { max: 100, regenSafe: 10, crashMin: 9, crashScale: 2.5, healCooldownMs: 2500 };
export const NET = {
  tickRate: 15, tickDt: 1 / 15, simDt: 1 / 30,
  maxPlayers: 4, maxRooms: 3, chatMax: 120, defaultRoom: 'MAIN',
  interpDelay: 0.12, sendInterval: 0.05
};

export const PALETTE = {
  skin: [0xffe0c8, 0xf5c7a0, 0xe0a67a, 0xb97c54, 0x7a4a30],
  hair: [0x2b2b3a, 0x5a3b2a, 0xd9a441, 0xe8607a, 0x5aa9ff, 0xf2f2f2, 0x8a5cff],
  top: [0x4f8cff, 0xff6b81, 0xffd24a, 0x3ddc97, 0xf2f2f2, 0x2b2b3a, 0xb36bff],
  bottom: [0x2f3542, 0x3b5bdb, 0xf2f2f2, 0x8a5a44, 0xff8fb1]
};

export const DEFAULT_LOOK = { g: 'm', skin: 0, hair: 0, hs: 0, top: 0, bottom: 0 };

export function sanitizeLook(l) {
  if (!l || typeof l !== 'object') return { ...DEFAULT_LOOK };
  const pick = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
  return {
    g: l.g === 'f' ? 'f' : 'm',
    skin: pick(l.skin, PALETTE.skin.length),
    hair: pick(l.hair, PALETTE.hair.length),
    hs: pick(l.hs, 3),
    top: pick(l.top, PALETTE.top.length),
    bottom: pick(l.bottom, PALETTE.bottom.length)
  };
}

export const WATER = {
  surfaceY: -0.35,
  shallowDepth: 0.6,
  deepDepth: 1.4,
  walkFactor: 0.45,
  runFactor: 0.25,
  sinkSpeed: -0.55,
  maxSinkDepth: 2.2
};

