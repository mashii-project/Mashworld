// Part 3: mekanik memukul (klik kiri / tombol Pukul)
// Pemain bisa memukul NPC atau pemain lain bila dekat; damage ringan, dorongan kecil, cooldown.
export const PUNCH_RANGE = 2.2;
export const PUNCH_COOLDOWN = 0.8;
export const PUNCH_DAMAGE = 8;
export const PUNCH_PUSH = 1.5;

export function canPunch(state) {
  return state.lastPunch === undefined || (performance.now()/1000 - state.lastPunch) >= PUNCH_COOLDOWN;
}
export function doPunch(state, targetPos, targetState) {
  if (!canPunch(state)) return false;
  const d = Math.hypot(targetPos.x-state.x, targetPos.z-state.z);
  if (d > PUNCH_RANGE) return false;
  state.lastPunch = performance.now()/1000;
  if (targetState) {
    targetState.hp = Math.max(0,(targetState.hp||100)-PUNCH_DAMAGE);
    const dx = targetPos.x-state.x, dz = targetPos.z-state.z, len = Math.hypot(dx,dz)||1;
    targetState.x += dx/len*PUNCH_PUSH;
    targetState.z += dz/len*PUNCH_PUSH;
  }
  return true;
}
