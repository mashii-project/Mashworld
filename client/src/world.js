import * as THREE from 'three';
import { toon } from './toon.js';
import { DAY_LENGTH, WORLD } from '/shared/constants.js';
import * as MAP from '/shared/map.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addKenneyModels } from './kenney-models.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ZONE_COLOR = { downtown: 0xc4c8d2, residential: 0x9fd18a, shops: 0xd9d3c7, shops2: 0xd9d3c7, garage: 0x8a8f99, park: 0x6fbf73 };

function makeInstanced(geo, mat, items) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  mesh.count = items.length;
  items.forEach((it, i) => {
    _p.set(it.p[0], it.p[1], it.p[2]);
    _e.set(it.rx || 0, it.ry || 0, 0);
    _q.setFromEuler(_e);
    _s.set(...(it.s || [1, 1, 1]));
    _m.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m);
    if (it.c !== undefined) { _c.setHex(it.c); mesh.setColorAt(i, _c); }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

function signTexture(text, bg) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 112);
  g.fillStyle = '#ffffff';
  g.font = 'bold 60px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 68, 460);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class World {
  constructor(scene, settings) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.winDay = new THREE.Color(0x9fd8ff);
    this.winNight = new THREE.Color(0xffe08a);
    this.windowMat = new THREE.MeshBasicMaterial({ color: this.winDay });
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
    this.neonMat = new THREE.MeshBasicMaterial({ color: 0xff8fb1 });
    this.tmp = new THREE.Vector3();
    this.cTop = new THREE.Color(); this.cBot = new THREE.Color(); this.cTmp = new THREE.Color();
    this.buildSky();
    this.buildLights();
    // Map lama dinonaktifkan
    // this.buildGround();
    // this.buildRoads();
    // this.buildBuildings();
    // this.buildNature();
    // this.buildProps();
    // this.buildSigns();
    // this.buildBeacon();
    this.portal = null;
    this.gtaLoaded = false;
    // this.buildPortal();
    this.setFog(settings.fog);
    this.enterGta();
  }

  setFog(far) {
    if (!this.scene.fog) this.scene.fog = new THREE.Fog(0xcfeaff, far * 0.35, far);
    this.scene.fog.near = far * 0.35;
    this.scene.fog.far = far;
  }

  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color(0x5db7ff) }, bottom: { value: new THREE.Color(0xcfeaff) } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float h; void main(){ gl_FragColor = vec4(mix(bottom, top, clamp(h*1.7,0.0,1.0)),1.0);\n#include <colorspace_fragment>\n}',
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(450, 16, 12), this.skyMat);
    this.sky.renderOrder = -3;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.sun = new THREE.Mesh(new THREE.SphereGeometry(16, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1b8, fog: false }));
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(11, 12, 8), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, fog: false }));
    this.sun.renderOrder = this.moon.renderOrder = -2;
    this.sun.frustumCulled = this.moon.frustumCulled = false;
    this.scene.add(this.sun, this.moon);
    const pos = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos[i * 3] = Math.cos(a) * r * 430; pos[i * 3 + 1] = Math.abs(u) * 430; pos[i * 3 + 2] = Math.sin(a) * r * 430;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    this.stars = new THREE.Points(sg, this.starMat);
    this.stars.renderOrder = -2;
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0xbfe4ff, 0x4a5b3a, 1.0);
    this.dir = new THREE.DirectionalLight(0xfff3d0, 1.4);
    this.scene.add(this.hemi, this.dir);
  }

  plane(w, d, x, z, y, color) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lam(color));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    this.group.add(m);
    return m;
  }

  buildGround() {
    this.plane(WORLD.size, WORLD.size, 0, 0, 0, 0x5a7d42);
    const ring = [];
    const flat = (x, z, w, d, y, c) => ({ p: [x, y, z], rx: -Math.PI / 2, s: [w, d, 1], c });
    for (const b of MAP.BLOCKS) {
      const w = b.maxX - b.minX, d = b.maxZ - b.minZ, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
      this.plane(w, d, cx, cz, 0.03, ZONE_COLOR[b.zone]);
      ring.push(flat(cx, b.minZ + 1, w, 2, 0.07, 0xdadde3), flat(cx, b.maxZ - 1, w, 2, 0.07, 0xdadde3));
      ring.push(flat(b.minX + 1, cz, 2, d - 4, 0.07, 0xdadde3), flat(b.maxX - 1, cz, 2, d - 4, 0.07, 0xdadde3));
    }
    const pk = MAP.ZONES.park, f = MAP.FOUNTAIN;
    const path = 0xe8dcc0;
    ring.push(flat(f.x, f.z, pk.maxX - pk.minX - 4, 3, 0.08, path), flat(f.x, (pk.minZ + pk.maxZ) / 2, 3, pk.maxZ - pk.minZ - 4, 0.08, path));
    const pad = MAP.ZONES.pad;
    ring.push(flat((pad.minX + pad.maxX) / 2, (pad.minZ + pad.maxZ) / 2, pad.maxX - pad.minX, pad.maxZ - pad.minZ, 0.08, 0x6b7078));
    this.group.add(makeInstanced(new THREE.PlaneGeometry(1, 1), lam(0xffffff), ring));
    const pond = new THREE.Mesh(new THREE.CircleGeometry(MAP.POND.r, 20), new THREE.MeshBasicMaterial({ color: 0x6fc8ff }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(MAP.POND.x, 0.09, MAP.POND.z);
    this.group.add(pond);
  }

  buildRoads() {
    for (const r of MAP.ROADS) this.plane(r.w, r.d, r.x, r.z, 0.05, 0x3f444d);
    const items = [];
    const flat = (x, z, w, d) => items.push({ p: [x, 0.11, z], rx: -Math.PI / 2, s: [w, d, 1] });
    for (const r of MAP.ROAD_AXES) {
      for (let v = -146; v <= 146; v += 8) {
        if (MAP.ROAD_AXES.some((c) => Math.abs(v - c.c) < c.w / 2 + 6)) continue;
        flat(v, r.c, 4, 0.35);
        flat(r.c, v, 0.35, 4);
      }
    }
    for (const it of MAP.INTERSECTIONS) {
      for (let k = -6; k <= 6; k++) {
        const o = k * 1.4;
        if (Math.abs(o) < it.wh / 2 - 0.8) { flat(it.x + it.wv / 2 + 2.3, it.z + o, 3, 0.7); flat(it.x - it.wv / 2 - 2.3, it.z + o, 3, 0.7); }
        if (Math.abs(o) < it.wv / 2 - 0.8) { flat(it.x + o, it.z + it.wh / 2 + 2.3, 0.7, 3); flat(it.x + o, it.z - it.wh / 2 - 2.3, 0.7, 3); }
      }
    }
    for (const p of MAP.PARKING) flat(p.x, p.z, 0.25, 7);
    this.group.add(makeInstanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xf4f4f4 }), items));
  }

  buildBuildings() {
    const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0);
    const roofGeo = new THREE.ConeGeometry(1, 1, 4, 1); roofGeo.rotateY(Math.PI / 4); roofGeo.translate(0, 0.5, 0);
    const bodies = [], roofs = [], houseRoofs = [], wins = [], neon = [];
    for (const b of MAP.BUILDINGS) {
      bodies.push({ p: [b.x, 0, b.z], s: [b.w, b.h, b.d], c: b.color });
      if (b.kind === 'house') {
        houseRoofs.push({ p: [b.x, b.h, b.z], s: [(b.w + 1.2) / 2 / 0.7071, 2.6, (b.d + 1.2) / 2 / 0.7071], c: b.roof });
        continue;
      }
      roofs.push({ p: [b.x, b.h, b.z], s: [b.w + 1, 0.8, b.d + 1], c: b.roof });
      if (b.kind === 'tower') {
        roofs.push({ p: [b.x, b.h + 0.8, b.z], s: [b.w * 0.4, 2, b.d * 0.4], c: 0x9aa3b2 });
        neon.push({ p: [b.x, b.h - 3, b.z + b.d / 2 + 0.06], s: [b.w * 0.5, 0.5, 1] });
      }
      if (b.kind === 'tower' || b.kind === 'mid') {
        for (let y = 3; y < b.h - 2; y += 4.2) {
          wins.push({ p: [b.x, y, b.z + b.d / 2 + 0.04], ry: 0, s: [b.w * 0.78, 1.7, 1] });
          wins.push({ p: [b.x, y, b.z - b.d / 2 - 0.04], ry: Math.PI, s: [b.w * 0.78, 1.7, 1] });
          wins.push({ p: [b.x + b.w / 2 + 0.04, y, b.z], ry: Math.PI / 2, s: [b.d * 0.78, 1.7, 1] });
          wins.push({ p: [b.x - b.w / 2 - 0.04, y, b.z], ry: -Math.PI / 2, s: [b.d * 0.78, 1.7, 1] });
        }
      }
    }
    const bm = toon(0xffffff);
    this.group.add(makeInstanced(boxGeo, bm, bodies));
    this.group.add(makeInstanced(boxGeo, bm, roofs));
    this.group.add(makeInstanced(roofGeo, bm, houseRoofs));
    const planeGeo = new THREE.PlaneGeometry(1, 1);
    this.group.add(makeInstanced(planeGeo, this.windowMat, wins));
    this.group.add(makeInstanced(planeGeo, this.neonMat, neon));

    const L = MAP.LANDMARK;
    const seg = (r0, r1, y0, y1, color) => {
      const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 4, 1); g.rotateY(Math.PI / 4);
      const m = new THREE.Mesh(g, toon(color)); m.position.set(L.x, (y0 + y1) / 2, L.z); this.group.add(m);
    };
    seg(7, 4.5, 0, 18, 0xe8472b); seg(4.5, 2.6, 18, 36, 0xf5f5f5); seg(2.6, 0.5, 36, L.h, 0xe8472b);
    for (const [y, w] of [[18, 10], [36, 7]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, w), toon(0xffffff)); p.position.set(L.x, y, L.z); this.group.add(p);
    }
  }

  buildNature() {
    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.4, 2.6, 6); trunkGeo.translate(0, 1.3, 0);
    const leafGeo = new THREE.IcosahedronGeometry(1.9, 0); leafGeo.translate(0, 3.8, 0);
    this.group.add(makeInstanced(trunkGeo, toon(0xffffff), MAP.TREES.map((t) => ({ p: [t.x, 0, t.z], s: [t.s, t.s, t.s], c: 0x6b4a2f }))));
    this.group.add(makeInstanced(leafGeo, toon(0xffffff), MAP.TREES.map((t) => ({ p: [t.x, 0, t.z], s: [t.s, t.s, t.s], c: t.c }))));
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 5, 6); poleGeo.translate(0, 2.5, 0);
    const headGeo = new THREE.SphereGeometry(0.38, 8, 6); headGeo.translate(0, 5.1, 0);
    const lamps = MAP.LAMPS.map((l) => ({ p: [l.x, 0, l.z] }));
    this.group.add(makeInstanced(poleGeo, toon(0x39414f), lamps));
    this.group.add(makeInstanced(headGeo, this.lampMat, lamps));
  }

  buildProps() {
    const seatMat = toon(0x8a5a44), legMat = toon(0x4a4f5a);
    for (const b of MAP.BENCHES) {
      const g = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.5), seatMat); seat.position.y = 0.45;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.08), seatMat); back.position.set(0, 0.75, -0.24);
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.45), legMat); l1.position.set(-0.7, 0.22, 0);
      const l2 = l1.clone(); l2.position.x = 0.7;
      g.add(seat, back, l1, l2);
      g.position.set(b.x, 0, b.z); g.rotation.y = b.ry;
      this.group.add(g);
    }
    for (const b of MAP.BOXES) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), toon(b.color));
      m.position.set(b.x, b.h / 2, b.z);
      this.group.add(m);
    }
    for (const v of MAP.VENDING) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.9, 0.8), toon(v.color)); m.position.set(v.x, 0.95, v.z);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.1), new THREE.MeshBasicMaterial({ color: 0xfff6c8 })); f.position.set(v.x, 1.1, v.z + 0.41);
      this.group.add(m, f);
    }
    const f = MAP.FOUNTAIN;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.9, 16), toon(0xcfd6e4)); basin.position.set(f.x, 0.45, f.z);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.05, 16), new THREE.MeshBasicMaterial({ color: 0x6fc8ff })); water.position.set(f.x, 0.88, f.z);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 1.8, 8), toon(0xe6ebf5)); col.position.set(f.x, 1.5, f.z);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), toon(0xbfe3ff)); top.position.set(f.x, 2.5, f.z);
    this.group.add(basin, water, col, top);
    const red = toon(0xd8332a), blk = toon(0x2b2b3a);
    for (const t of MAP.TORII) {
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 5, 8), red); p.position.set(t.x + s * 3.5, 2.5, t.z);
        this.group.add(p);
      }
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 0.8), blk); b1.position.set(t.x, 5.1, t.z);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 0.6), red); b2.position.set(t.x, 4.2, t.z);
      this.group.add(b1, b2);
    }
  }

  buildSigns() {
    const doorMat = toon(0x2b3345);
    const awnColors = [0xd8574a, 0x2f9e8f, 0x4a6fa5, 0xf0a030];
    MAP.SIGNS.forEach((s, i) => {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w * 0.25), new THREE.MeshBasicMaterial({ map: signTexture(s.text, s.bg) }));
      sign.position.set(s.x, Math.min(s.h - 1.4, 5.2), s.z + 0.06);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.6), doorMat);
      door.position.set(s.x, 1.3, s.z + 0.05);
      const awn = new THREE.Mesh(new THREE.BoxGeometry(s.w * 0.8, 0.25, 1.4), toon(awnColors[i % awnColors.length]));
      awn.position.set(s.x, 3.1, s.z + 0.7);
      this.group.add(sign, door, awn);
    });
  }

  // Tiang cahaya oranye di atas lapangan kendaraan (depan GARAGE) agar mudah ditemukan dari jauh.
  buildBeacon() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 70, 14, 1, true), mat);
    this.beacon.position.set(MAP.GARAGE.x, 35, MAP.GARAGE.frontZ + 6);
    this.beacon.frustumCulled = false;
    this.group.add(this.beacon);
    const ring = new THREE.Mesh(new THREE.RingGeometry(9, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(MAP.GARAGE.x + 1, 0.13, MAP.GARAGE.frontZ + 4);
    this.group.add(ring);
  }

  buildPortal() {
    const portal = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 6, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x8a5cff, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    portal.position.set(MAP.GARAGE.x, 3, MAP.GARAGE.frontZ + 8);
    this.group.add(portal);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 2.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xc39bff, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(MAP.GARAGE.x, 0.15, MAP.GARAGE.frontZ + 8);
    this.group.add(ring);
  }

  enterGta() {
    if (this.gtaLoaded) return;
    this.gtaLoaded = true;
    this.group.visible = false;
    if (!this.gtaGroup) {
      this.gtaGroup = new THREE.Group();
      this.scene.add(this.gtaGroup);
      const base = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 400),
        new THREE.MeshLambertMaterial({ color: 0x2b2b31 })
      );
      base.rotation.x = -Math.PI / 2;
      base.position.y = -0.05;
      this.gtaGroup.add(base);
      this.gtaGroup.visible = true;
      const loader = new GLTFLoader();
      loader.load('/assets/models/gta-sa/map.glb', (gltf) => {
        this.gtaGroup.add(gltf.scene);
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const ctr = box.getCenter(new THREE.Vector3());
        gltf.scene.position.x -= ctr.x;
        gltf.scene.position.z -= ctr.z;
        gltf.scene.updateMatrixWorld(true);
        const ray = new THREE.Raycaster(new THREE.Vector3(MAP.SPAWN.x, 5000, MAP.SPAWN.z), new THREE.Vector3(0, -1, 0), 0, 10000);
        const hit = ray.intersectObject(gltf.scene, true)[0];
        gltf.scene.position.y -= hit ? hit.point.y : box.min.y;
        const loaderCity = new GLTFLoader();
        loaderCity.load('/assets/models/city/map.glb', (gc) => {
          const bc = new THREE.Box3().setFromObject(gc.scene);
          const cc = bc.getCenter(new THREE.Vector3());
          gc.scene.position.x -= cc.x;
          gc.scene.position.z -= cc.z;
          gc.scene.position.x += 2600;
          gc.scene.updateMatrixWorld(true);
          this.gtaGroup.add(gc.scene);
        }, undefined, (e) => console.warn('city gagal dimuat', e));
        const loader2 = new GLTFLoader();
        loader2.load('/assets/models/city2/map.glb', (g2) => {
          const b2 = new THREE.Box3().setFromObject(g2.scene);
          const c2 = b2.getCenter(new THREE.Vector3());
          g2.scene.position.x -= c2.x;
          g2.scene.position.z -= c2.z;
          g2.scene.position.x += 2400;
          g2.scene.updateMatrixWorld(true);
          this.gtaGroup.add(g2.scene);
        }, undefined, (e) => console.warn('city2 gagal dimuat', e)); if (this.onGtaReady) this.onGtaReady(gltf.scene);
      });
      const kenney = new THREE.Group();
      kenney.position.set(40, 0, 0);
      this.gtaGroup.add(kenney);
      addKenneyModels(kenney);
    }
  }

  update(time, camPos) {
    let coords = document.getElementById('kenney-coords');
    if (!coords) {
      coords = document.createElement('div');
      coords.id = 'kenney-coords';
      coords.style.cssText = 'position:fixed;top:8px;left:8px;z-index:9999;padding:5px 8px;background:#000b;color:#fff;font:13px monospace;pointer-events:none';
      document.getElementById('hud').appendChild(coords);
    }
    const label = `Kamera  X: ${camPos.x.toFixed(0)}  Z: ${camPos.z.toFixed(0)}`;
    if (coords.textContent !== label) coords.textContent = label;
    const t = 0.25;
    const a = t * Math.PI * 2, e = Math.sin(a);
    const d = smooth(-0.08, 0.25, e);
    const sunset = Math.max(0, 1 - Math.abs(e) / 0.28) * 0.85;
    this.cTop.setHex(0x050a1f).lerp(this.cTmp.setHex(0x5db7ff), d).lerp(this.cTmp.setHex(0xff8f6b), sunset);
    this.cBot.setHex(0x1b2447).lerp(this.cTmp.setHex(0xcfeaff), d).lerp(this.cTmp.setHex(0xffd6a0), sunset);
    this.skyMat.uniforms.top.value.copy(this.cTop);
    this.skyMat.uniforms.bottom.value.copy(this.cBot);
    this.scene.fog.color.copy(this.cBot);
    this.sky.position.copy(camPos);
    this.stars.position.copy(camPos);
    this.tmp.set(Math.cos(a) * 0.8, e, 0.45).normalize();
    this.sun.position.copy(camPos).addScaledVector(this.tmp, 380);
    this.moon.position.copy(camPos).addScaledVector(this.tmp, -380);
    this.dir.position.copy(this.tmp).multiplyScalar(e >= 0 ? 100 : -100);
    this.dir.intensity = 0.2 + 1.3 * d;
    this.dir.color.setHex(0xfff3d0).lerp(this.cTmp.setHex(0xffa070), sunset * 0.7);
    this.hemi.intensity = 0.3 + 0.8 * d;
    this.hemi.color.setHex(0x3a4a8a).lerp(this.cTmp.setHex(0xbfe4ff), d);
    this.hemi.groundColor.setHex(0x1a2030).lerp(this.cTmp.setHex(0x4a5b3a), d);
    this.windowMat.color.copy(this.winNight).lerp(this.winDay, d);
    this.lampMat.color.setHex(0x555555).lerp(this.cTmp.setHex(0xfff2c0), 1 - d);
    this.neonMat.color.setHex(0x444455).lerp(this.cTmp.setHex(0xff8fb1), 1 - d);
    this.starMat.opacity = Math.max(0, 1 - d * 1.6);
    if (this.beacon) this.beacon.material.opacity = 0.2 + 0.1 * Math.sin(time * 2);
  }
}
