import * as THREE from 'three';

// Bahan dan alat gaya anime 3D: cel-shading 3 tingkat + garis tepi (rim outline) di shader, wajah anime berbasis tekstur,
// dan penggabungan geometri agar tiap karakter hanya memakai sedikit draw call (penting untuk HP Android).

let rimEnabled = !(typeof location !== 'undefined' && /[?&]plain(=|&|$)/.test(location.search || '')); // tambahkan ?plain=1 pada URL untuk mematikan garis tepi
const rimMaterials = new Set();
const matCache = new Map();
let gradientTex = null;

const hexToRgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return (c[0] << 16) | (c[1] << 8) | c[2];
}

function gradient() {
  if (!gradientTex) {
    gradientTex = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
    gradientTex.minFilter = gradientTex.magFilter = THREE.NearestFilter;
    gradientTex.generateMipmaps = false;
    gradientTex.unpackAlignment = 1;
    gradientTex.needsUpdate = true;
  }
  return gradientTex;
}

// Material toon bergaya anime. Garis tepi digambar di fragment shader (tanpa mesh tambahan).
export function animeMat(color) {
  const key = 'm' + color;
  if (matCache.has(key)) return matCache.get(key);
  const mat = new THREE.MeshToonMaterial({ color, gradientMap: gradient() });
  const outline = new THREE.Color(mixHex(color, 0x1a1030, 0.7));
  mat.onBeforeCompile = (shader) => {
    if (!rimEnabled) return;
    shader.uniforms.uOutline = { value: outline };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 uOutline;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\n' +
        '\tfloat ndv = clamp( dot( normalize( normal ), geometryViewDir ), 0.0, 1.0 );\n' +
        '\tfloat rimEdge = 1.0 - smoothstep( 0.16, 0.34, ndv );\n' +
        '\tgl_FragColor.rgb = mix( gl_FragColor.rgb, uOutline, rimEdge * 0.9 );'
      );
  };
  mat.customProgramCacheKey = () => (rimEnabled ? 'anime-rim' : 'anime-plain');
  rimMaterials.add(mat);
  matCache.set(key, mat);
  return mat;
}

// Bahan bercahaya (aksen neon pakaian).
export function glowMat(color) {
  const key = 'g' + color;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshBasicMaterial({ color }));
  return matCache.get(key);
}

// Jika shader garis tepi gagal dikompilasi di perangkat, matikan fitur itu dan pakai toon biasa.
export function disableRim() {
  if (!rimEnabled) return;
  rimEnabled = false;
  rimMaterials.forEach((m) => { m.needsUpdate = true; });
  console.warn('Garis tepi anime dimatikan (shader tidak didukung perangkat ini).');
}

export function installAnimeGuard(renderer) {
  try { renderer.debug.onShaderError = () => disableRim(); } catch (e) { /* abaikan */ }
}

// ---------- Penggabungan geometri ----------
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();

// Kumpulkan banyak bagian bertransformasi per bahan lalu jadikan satu mesh per bahan.
export class Batch {
  constructor() { this.lists = new Map(); }

  add(mat, geo, o = {}) {
    _p.set(o.x || 0, o.y || 0, o.z || 0);
    _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0));
    _s.set(o.sx === undefined ? 1 : o.sx, o.sy === undefined ? 1 : o.sy, o.sz === undefined ? 1 : o.sz);
    _m.compose(_p, _q, _s);
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    g.applyMatrix4(_m);
    if (!this.lists.has(mat)) this.lists.set(mat, []);
    this.lists.get(mat).push(g);
    geo.dispose();
    return this;
  }

  build(parent) {
    const meshes = [];
    for (const [mat, list] of this.lists) {
      let n = 0;
      for (const g of list) n += g.getAttribute('position').count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
      let off = 0;
      for (const g of list) {
        const c = g.getAttribute('position').count;
        pos.set(g.getAttribute('position').array, off * 3);
        nor.set(g.getAttribute('normal').array, off * 3);
        off += c;
        g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      const mesh = new THREE.Mesh(geo, mat);
      parent.add(mesh);
      meshes.push(mesh);
    }
    this.lists.clear();
    return meshes;
  }
}

// ---------- Wajah anime ----------
const faceCache = new Map();

function paintFace(ctx, W, H, eyeColor, female) {
  const eye = '#' + eyeColor.toString(16).padStart(6, '0');
  const eyeDark = '#' + mixHex(eyeColor, 0x0a0614, 0.62).toString(16).padStart(6, '0');
  const eyeLight = '#' + mixHex(eyeColor, 0xffffff, 0.45).toString(16).padStart(6, '0');
  ctx.clearRect(0, 0, W, H);
  const ey = H * 0.44;
  for (const s of [-1, 1]) {
    const cx = W * (0.5 + s * 0.21);
    const rw = W * 0.105, rh = H * (female ? 0.115 : 0.1);
    ctx.fillStyle = 'rgba(255,110,135,0.30)';
    ctx.beginPath(); ctx.ellipse(cx + s * 4, ey + H * 0.16, W * 0.075, H * 0.032, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, ey, rw, rh, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - rw, ey - rh, rw * 2, rh * 2);
    const grad = ctx.createLinearGradient(0, ey - rh, 0, ey + rh);
    grad.addColorStop(0, eyeDark); grad.addColorStop(0.55, eye); grad.addColorStop(1, eyeLight);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(cx, ey + rh * 0.08, rw * 0.74, rh * 1.0, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#120c1c';
    ctx.beginPath(); ctx.ellipse(cx, ey + rh * 0.12, rw * 0.3, rh * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx - rw * 0.28, ey - rh * 0.34, rw * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + rw * 0.3, ey + rh * 0.38, rw * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#1a1424'; ctx.lineCap = 'round'; ctx.lineWidth = W * 0.022;
    ctx.beginPath(); ctx.ellipse(cx, ey, rw * 1.04, rh * 1.04, 0, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke();
    ctx.lineWidth = W * 0.014;
    ctx.beginPath();
    ctx.moveTo(cx + s * rw * 1.0, ey - rh * 0.25);
    ctx.lineTo(cx + s * rw * 1.28, ey - rh * 0.62);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,40,70,0.45)'; ctx.lineWidth = W * 0.008;
    ctx.beginPath(); ctx.ellipse(cx, ey, rw * 0.95, rh * 0.98, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,28,52,0.85)'; ctx.lineWidth = W * 0.016;
    ctx.beginPath(); ctx.moveTo(cx - rw * 0.9, ey - rh * 1.55 + s * 2); ctx.quadraticCurveTo(cx, ey - rh * 1.85, cx + rw * 0.9, ey - rh * 1.5); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(150,80,90,0.9)'; ctx.lineWidth = W * 0.012;
  ctx.beginPath(); ctx.moveTo(W * 0.46, H * 0.79); ctx.quadraticCurveTo(W * 0.5, H * 0.83, W * 0.54, H * 0.79); ctx.stroke();
  ctx.fillStyle = 'rgba(150,90,80,0.35)';
  ctx.beginPath(); ctx.arc(W * 0.5, H * 0.66, W * 0.01, 0, Math.PI * 2); ctx.fill();
}

// Tekstur wajah dibagi pakai (cache) agar hemat memori.
export function faceTexture(eyeColor, female) {
  if (typeof document === 'undefined') return null;
  const key = eyeColor + (female ? 'f' : 'm');
  if (faceCache.has(key)) return faceCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  paintFace(ctx, 256, 256, eyeColor, female);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  faceCache.set(key, tex);
  return tex;
}

let shadowMat = null;
export function shadowMaterial() {
  if (!shadowMat) shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
  return shadowMat;
}
