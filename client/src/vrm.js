import * as THREE from 'three';
import { applyVrmPose, BONE_NAMES } from './vrm-pose.js';
const VQ = new URLSearchParams(location.search);
const VA = VQ.get('va') === '1' ? 1 : -1;
const VL = VQ.get('vl') === '1' ? 1 : -1;

const TARGET_HEIGHT = 1.72; // tinggi karakter VRM di dunia (meter)
const ASSET_URL = '/assets/characters/';

// ---------- pemuatan pustaka & file ----------
let libPromise = null;
function loadLib() {
  if (!libPromise) {
    libPromise = Promise.all([
      import('/vendor/three-addons/loaders/GLTFLoader.js'),
      import('/vendor/three-vrm/three-vrm.module.js')
    ]).then(([g, v]) => ({ GLTFLoader: g.GLTFLoader, VRMLoaderPlugin: v.VRMLoaderPlugin, VRMUtils: v.VRMUtils }))
      .catch((e) => { libPromise = null; throw e; });
  }
  return libPromise;
}

const bufCache = new Map();
function fetchBuffer(file) {
  if (!bufCache.has(file)) {
    const p = fetch(ASSET_URL + encodeURIComponent(file)).then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    });
    p.catch(() => bufCache.delete(file));
    bufCache.set(file, p);
  }
  return bufCache.get(file);
}

// File .vrm / .glb / .txt dibaca sebagai biner; ekstensi tidak berpengaruh.
async function parseVrm(file) {
  const [lib, buf] = await Promise.all([loadLib(), fetchBuffer(file)]);
  const head = new TextDecoder().decode(new Uint8Array(buf, 0, 4));
  if (head !== 'glTF') throw new Error('Bukan file VRM/GLB yang valid (header salah)');
  const loader = new lib.GLTFLoader();
  loader.register((parser) => new lib.VRMLoaderPlugin(parser));
  const gltf = await new Promise((res, rej) => loader.parse(buf.slice(0), '', res, rej));
  const vrm = gltf.userData && gltf.userData.vrm;
  if (!vrm) throw new Error('File ini bukan model VRM');
  const U = lib.VRMUtils;
  try { if (U.removeUnnecessaryVertices) U.removeUnnecessaryVertices(gltf.scene); } catch (e) { /* abaikan */ }
  try { if (U.combineSkeletons) U.combineSkeletons(gltf.scene); else if (U.removeUnnecessaryJoints) U.removeUnnecessaryJoints(gltf.scene); } catch (e) { /* abaikan */ }
  try { if (vrm.meta && vrm.meta.metaVersion === '0' && U.rotateVRM0) U.rotateVRM0(vrm); } catch (e) { /* abaikan */ }
  vrm.scene.traverse((o) => { o.frustumCulled = false; });
  return { vrm, utils: U };
}

// ---------- pasang / lepas VRM pada karakter prosedural ----------
function proceduralParts(group) {
  return group.children.filter((c) => !c.isSprite && !(c.geometry && c.geometry.type === 'CircleGeometry') && c !== group.userData.vrmScene);
}

export function detachVrm(char) {
  const st = char.vrmState;
  if (!st) return;
  char.setAnim = st.baseSetAnim;
  char.dispose = st.baseDispose;
  char.group.remove(st.vrm.scene);
  try { st.utils.deepDispose(st.vrm.scene); } catch (e) { /* abaikan */ }
  for (const c of st.hidden) c.visible = true;
  char.group.userData.vrmScene = null;
  char.vrmState = null;
  char.vrmFile = null;
}

export async function attachVrm(char, file) {
  char.vrmFile = file;
  const { vrm, utils } = await parseVrm(file);
  if (char.vrmFile !== file || char.disposed) { try { utils.deepDispose(vrm.scene); } catch (e) { /* abaikan */ } return; }
  if (char.vrmState) detachVrm(char);
  char.vrmFile = file;

  const get = (n) => (vrm.humanoid.getNormalizedBoneNode ? vrm.humanoid.getNormalizedBoneNode(n) : vrm.humanoid.getBoneNode(n));
  const bones = {};
  for (const n of BONE_NAMES) bones[n] = get(n) || null;
  if (!bones.hips) throw new Error('Model VRM tidak punya tulang pinggul');
  const restHipsY = bones.hips.position.y || 0.9;

  const box = new THREE.Box3().setFromObject(vrm.scene);
  const h = box.max.y - box.min.y;
  if (h > 0.2) vrm.scene.scale.setScalar(Math.min(2.5, Math.max(0.4, TARGET_HEIGHT / h)));

  const hidden = proceduralParts(char.group);
  for (const c of hidden) c.visible = false;
  char.group.add(vrm.scene);
  char.group.userData.vrmScene = vrm.scene;

  const baseSetAnim = char.setAnim, baseDispose = char.dispose;
  let blinkT = 1 + Math.random() * 3, blinkPhase = -1;
  const blink = (dt) => {
    const em = vrm.expressionManager;
    if (!em) return;
    blinkT -= dt;
    if (blinkT <= 0 && blinkPhase < 0) blinkPhase = 0;
    if (blinkPhase >= 0) {
      blinkPhase += dt / 0.16;
      const v = blinkPhase < 1 ? Math.sin(blinkPhase * Math.PI) : 0;
      try { em.setValue('blink', v); } catch (e) { /* abaikan */ }
      if (blinkPhase >= 1) { blinkPhase = -1; blinkT = 2 + Math.random() * 4; }
    }
  };

  char.setAnim = (anim, t, dt) => {
    baseSetAnim(anim, t, dt); // menghitung pose pada rig prosedural (tersembunyi)
    applyVrmPose(bones, char.rig, restHipsY, VA, VL);
    const d = Math.min(Math.max(dt, 0), 0.1);
    blink(d);
    vrm.update(d); // spring bone (rambut/rok), ekspresi, humanoid
  };
  char.dispose = () => {
    char.disposed = true;
    baseDispose();
    try { utils.deepDispose(vrm.scene); } catch (e) { /* abaikan */ }
  };
  char.vrmState = { vrm, utils, hidden, baseSetAnim, baseDispose };
}

// ---------- pemilih karakter + sinkronisasi jaringan ----------
export function setupVrm(game) {
  let files = [];
  let selected = '';
  const remoteVrm = new Map();
  const failed = new Set();
  let announcedPid = null;

  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;top:8px;right:8px;z-index:30;display:none;font:12px system-ui,sans-serif;color:#fff;background:rgba(10,14,30,.7);border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:6px 8px;align-items:center;gap:6px';
  const label = document.createElement('span');
  label.textContent = 'Karakter:';
  const select = document.createElement('select');
  select.style.cssText = 'max-width:150px;background:#1a2036;color:#fff;border:1px solid #556;border-radius:6px;padding:3px;font:12px system-ui,sans-serif';
  const status = document.createElement('span');
  status.style.cssText = 'color:#ffd24a;max-width:130px;font-size:11px';
  box.append(label, select, status);
  document.body.appendChild(box);

  const nickKey = () => 'aco_vrm_' + String(game.myName || '').toLowerCase();
  const toast = (m) => { try { game.ui.toast(m); } catch (e) { status.textContent = m; } };

  const fill = () => {
    select.textContent = '';
    const o0 = document.createElement('option');
    o0.value = ''; o0.textContent = 'Anime bawaan';
    select.appendChild(o0);
    for (const f of files) {
      const o = document.createElement('option');
      o.value = f.name; o.textContent = f.name.replace(/\.(vrm|glb|txt)$/i, '') + ' (' + Math.round(f.size / 1048576 * 10) / 10 + ' MB)';
      select.appendChild(o);
    }
    select.value = files.some((f) => f.name === selected) ? selected : '';
  };

  const updateVrmMenu = () => {
    box.style.display = (game.mode === 'menu' && files.length) ? 'flex' : 'none';
  };

  fetch('/api/characters').then((r) => r.json()).then((d) => {
    files = (d && d.files) || [];
    fill();
    updateVrmMenu();
  }).catch(() => {});

  select.addEventListener('change', () => {
    selected = select.value;
    try { localStorage.setItem(nickKey(), selected); } catch (e) { /* abaikan */ }
    status.textContent = '';
    announce();
    ensure();
  });

  function announce() {
    const s = game.net && game.net.socket;
    if (s && game.mode === 'play') s.emit('vrm', selected || null);
  }

  const attach = setInterval(() => {
    const s = game.net && game.net.socket;
    if (!s) return;
    clearInterval(attach);
    s.on('vrm', (e) => { if (e) { if (e.file) remoteVrm.set(e.pid, e.file); else remoteVrm.delete(e.pid); } });
    s.on('vrms', (list) => { remoteVrm.clear(); for (const e of list || []) remoteVrm.set(e.pid, e.file); });
  }, 200);

  function apply(char, file, who) {
    if (!char || char.vrmLoading) return;
    const cur = char.vrmFile || null;
    if (cur === file) return;
    if (!file) { if (char.vrmState) detachVrm(char); else char.vrmFile = null; return; }
    if (failed.has(file) || char.vrmFailed === file) return;
    char.vrmLoading = true;
    status.textContent = 'Memuat ' + file + '...';
    attachVrm(char, file).then(() => { status.textContent = ''; }).catch((e) => {
      console.warn('VRM gagal:', file, e);
      char.vrmFailed = file; char.vrmFile = null; failed.add(file);
      status.textContent = '';
      if (who === 'me') toast('Gagal memuat VRM: ' + (e && e.message ? e.message : e));
    }).finally(() => { char.vrmLoading = false; });
  }

  function ensure() {
    if (game.mode !== 'play') return;
    if (game.player && game.player.char) apply(game.player.char, selected || null, 'me');
    game.remotes.forEach((r, pid) => { if (r.char) apply(r.char, remoteVrm.get(pid) || null, 'other'); });
  }

  const original = game.frame.bind(game);
  let acc = 0, last = performance.now();
  game.frame = () => {
    const now = performance.now();
    acc += now - last; last = now;
    updateVrmMenu();
    if (acc > 400) {
      acc = 0;
      if (game.mode === 'play') {
        if (game.myPidValue !== announcedPid) {
          announcedPid = game.myPidValue;
          try { selected = localStorage.getItem(nickKey()) || selected; } catch (e) { /* abaikan */ }
          if (files.length) fill();
          announce();
        }
        ensure();
      } else announcedPid = null;
    }
    original();
  };
}
