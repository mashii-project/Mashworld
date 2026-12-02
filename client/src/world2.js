import * as THREE from 'three';
import { ANIM } from '/shared/constants.js';
import { LAKE, DOCK, SHOPS, VILLAGE, canFish, SHORE_BLOCKS, BEACH, HIGHWAYS } from '/shared/world2.js';
import { createCharacter, createNameTag } from './characters.js';

export function setupWorld2(game) {
  const scene = game.scene;
  const group = new THREE.Group();
  scene.add(group);
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const box = (w, h, d, mat, x, y, z, parent = group) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // ================= 1. JALAN TOL LINGKAR GTA V & JALAN SAMBUNGAN KOTA =================
  const asphalt = lam(0x22242a), lineYel = lam(0xf1c40f), lineWht = lam(0xffffff), barrier = lam(0x7f8c8d);

  // 4 Ruas Utama Jalan Tol Lingkar Luar (Lebar 24 meter, 4 Jalur)
  for (const h of HIGHWAYS) {
    box(h.w, 0.18, h.d, asphalt, h.x, 0.12, h.z);
    if (h.w > h.d) {
      box(h.w, 0.9, 0.6, barrier, h.x, 0.55, h.z);
      box(h.w, 0.02, 0.25, lineYel, h.x, 0.22, h.z + 5.5);
      box(h.w, 0.02, 0.25, lineYel, h.x, 0.22, h.z - 5.5);
      // Tiang lampu penerangan jalan tol setiap 60 meter
      for (let lx = -h.w / 2 + 30; lx <= h.w / 2 - 30; lx += 60) {
        box(0.3, 7.5, 0.3, lam(0x95a5a6), h.x + lx, 3.8, h.z);
        box(2.8, 0.2, 0.4, lam(0x95a5a6), h.x + lx, 7.5, h.z);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffeaa7 }));
        bulb.position.set(h.x + lx - 1.2, 7.3, h.z);
        const bulb2 = bulb.clone(); bulb2.position.x = h.x + lx + 1.2;
        group.add(bulb, bulb2);
      }
    } else {
      box(0.6, 0.9, h.d, barrier, h.x, 0.55, h.z);
      box(0.25, 0.02, h.d, lineYel, h.x + 5.5, 0.22, h.z);
      box(0.25, 0.02, h.d, lineYel, h.x - 5.5, 0.22, h.z);
      for (let lz = -h.d / 2 + 30; lz <= h.d / 2 - 30; lz += 60) {
        box(0.3, 7.5, 0.3, lam(0x95a5a6), h.x, 3.8, h.z + lz);
        box(0.4, 0.2, 2.8, lam(0x95a5a6), h.x, 7.5, h.z + lz);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffeaa7 }));
        bulb.position.set(h.x, 7.3, h.z + lz - 1.2);
        const bulb2 = bulb.clone(); bulb2.position.z = h.z + lz + 1.2;
        group.add(bulb, bulb2);
      }
    }
  }

  // 4 Jalan Arteri Penghubung (Exit Ramps): Menyambung Kota Lama langsung ke Jalan Tol
  // Arteri Utara (z: -80 ke z: -350)
  box(18, 0.16, 270, asphalt, 0, 0.11, -215);
  // Arteri Selatan (z: 80 ke z: 350)
  box(18, 0.16, 270, asphalt, 0, 0.11, 215);
  // Arteri Timur (x: 80 ke x: 420)
  box(340, 0.16, 18, asphalt, 250, 0.11, 0);
  // Arteri Barat ke Pantai (x: -80 ke x: -370)
  box(290, 0.16, 18, asphalt, -225, 0.11, 0);

  // Rambu Papan Tol Hijau Besar (Overhead Highway Signs)
  function highwaySign(text, x, z, ry = 0) {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z); sg.rotation.y = ry;
    box(0.4, 6.5, 0.4, lam(0x2d3436), -10, 3.25, 0, sg);
    box(0.4, 6.5, 0.4, lam(0x2d3436), 10, 3.25, 0, sg);
    box(21, 0.3, 0.3, lam(0x2d3436), 0, 6.2, 0, sg);
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#006266'; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 44px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64, 480);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(16, 3.5), new THREE.MeshBasicMaterial({ map: tex }));
    signBoard.position.set(0, 6.0, 0.25);
    sg.add(signBoard);
    group.add(sg);
  }
  highwaySign('FREEWAY 1 NORTH ➜ ALAMO LAKE', 0, -335);
  highwaySign('FREEWAY 2 WEST ➜ DEL PERRO BEACH', -355, 0, Math.PI / 2);
  highwaySign('EXIT ➜ DOWNTOWN MASH CITY', 0, -100);

  // ================= 2. REST AREA & GAS STATION 24 JAM =================
  const gasStation = new THREE.Group();
  gasStation.position.set(160, 0, -325);
  // Kanopi merah-kuning besar
  box(22, 0.6, 12, lam(0xe74c3c), 0, 4.8, 0, gasStation);
  box(22, 0.8, 0.5, lam(0xf1c40f), 0, 4.8, 6, gasStation);
  // 4 Tiang
  for (const sx of [-8, 8]) for (const sz of [-4, 4]) box(0.6, 4.8, 0.6, lam(0xffffff), sx, 2.4, sz, gasStation);
  // 4 Pompa Bensin
  for (const sx of [-5, 5]) {
    box(1.2, 1.8, 0.8, lam(0x34495e), sx, 0.9, -2, gasStation);
    box(1.2, 1.8, 0.8, lam(0x34495e), sx, 0.9, 2, gasStation);
  }
  group.add(gasStation);

  // ================= 3. PESISIR PANTAI & DERMAGA SANTA MONICA PIER =================
  const beachSand = lam(0xf7d794);
  const bw = BEACH.maxX - BEACH.minX, bd = BEACH.maxZ - BEACH.minZ;
  box(bw, 0.15, bd, beachSand, (BEACH.minX + BEACH.maxX) / 2, 0.08, (BEACH.minZ + BEACH.maxZ) / 2);

  // Samudra Laut Lepas Ombak
  const oceanMat = new THREE.MeshLambertMaterial({ color: 0x0984e3, transparent: true, opacity: 0.84 });
  const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(800, bd), oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(BEACH.waterX - 400, 0.15, 0);
  group.add(oceanMesh);

  // Dermaga Kayu Panjang (Santa Monica Pier style)
  const pierWood = lam(0x795548);
  box(180, 0.4, 14, pierWood, BEACH.waterX - 70, 1.2, 0);
  // Tiang pancang dermaga ke laut
  for (let px = BEACH.waterX + 10; px >= BEACH.waterX - 150; px -= 18) {
    for (const pz of [-5.5, 5.5]) box(0.5, 3.2, 0.5, lam(0x4e342e), px, 0.2, pz);
  }
  // Mercusuar di ujung dermaga (Lighthouse)
  const lighthouse = new THREE.Group();
  lighthouse.position.set(BEACH.waterX - 150, 1.4, 0);
  box(6, 18, 6, lam(0xffffff), 0, 9, 0, lighthouse);
  box(6.5, 2.5, 6.5, lam(0xe74c3c), 0, 14, 0, lighthouse);
  const lampLight = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff275 }));
  lampLight.position.set(0, 18.5, 0); lighthouse.add(lampLight);
  group.add(lighthouse);

  // Payung pantai & Pohon Kelapa Pesisir
  for (let z = -300; z <= 300; z += 40) {
    const px = BEACH.waterX + 22;
    box(0.12, 2.4, 0.12, lam(0x8a5a44), px, 1.2, z);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 0.9, 8), lam(z % 80 === 0 ? 0xff4757 : 0x2ed573));
    cone.position.set(px, 2.5, z); group.add(cone);
    box(1.0, 0.35, 1.9, lam(0xffffff), px - 1.4, 0.25, z);
    // Pohon Kelapa
    const palm = new THREE.Group();
    palm.position.set(BEACH.maxX - 8, 0, z + 15);
    box(0.35, 6.5, 0.35, lam(0x8d6e63), 0, 3.2, 0, palm);
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.2, 6), lam(0x27ae60));
    leaf.position.y = 6.4; palm.add(leaf);
    group.add(palm);
  }

  // ================= 4. DANAU BESAR DENGAN KEDALAMAN 3D NYATA =================
  // Cekungan dasar danau (dasar gelap berkedalaman 4.5 meter di bawah permukaan tanah)
  const lakeBedMat = lam(0x0c2461);
  const lakeBed = new THREE.Mesh(new THREE.CircleGeometry(1, 48), lakeBedMat);
  lakeBed.rotation.x = -Math.PI / 2;
  lakeBed.scale.set(LAKE.rx * 0.75, LAKE.rz * 0.75, 1);
  lakeBed.position.set(LAKE.x, -0.6, LAKE.z); // dasar cekung

  const lakeSandMat = lam(0xdfe6e9);
  const lakeSand = new THREE.Mesh(new THREE.CircleGeometry(1, 48), lakeSandMat);
  lakeSand.rotation.x = -Math.PI / 2;
  lakeSand.scale.set(LAKE.rx * 1.15, LAKE.rz * 1.15, 1);
  lakeSand.position.set(LAKE.x, 0.05, LAKE.z);

  // Permukaan Air Danau Jernih Biru Bergradasi
  const lakeWaterMat = new THREE.MeshLambertMaterial({ color: 0x00a8ff, transparent: true, opacity: 0.82 });
  const lakeWater = new THREE.Mesh(new THREE.CircleGeometry(1, 48), lakeWaterMat);
  lakeWater.rotation.x = -Math.PI / 2;
  lakeWater.scale.set(LAKE.rx, LAKE.rz, 1);
  lakeWater.position.set(LAKE.x, 0.18, LAKE.z);
  group.add(lakeSand, lakeBed, lakeWater);

  // Dermaga Pancing Danau
  box(DOCK.len, 0.22, DOCK.w, lam(0x795548), DOCK.x + DOCK.len / 2, 0.42, DOCK.z);
  for (let i = 0; i <= 6; i++) {
    for (const s of [-1, 1]) box(0.28, 1.4, 0.28, lam(0x4e342e), DOCK.x + 0.4 + i * (DOCK.len - 0.8) / 6, 0.1, DOCK.z + s * (DOCK.w / 2 - 0.2));
  }

  // Perahu Nelayan Kayu Terapung di Danau
  const boat = new THREE.Group();
  boat.position.set(LAKE.x + 15, 0.2, LAKE.z - 10);
  box(5.5, 0.8, 2.2, lam(0x8d6e63), 0, 0.4, 0, boat);
  group.add(boat);

  // ================= 5. MENGISI KEKOSONGAN MAP 3000x3000 DENGAN BANGUNAN & RUKO =================
  // Bangun deretan 80+ gedung ruko & perkantoran bertingkat di koridor jalan arteri
  const bldgColors = [0xecf0f1, 0xbdc3c7, 0x95a5a6, 0x7f8c8d, 0x34495e, 0xf39c12, 0xd35400];
  let bSeed = 42;
  const bRnd = () => { bSeed = (bSeed * 16807) % 2147483647; return bSeed / 2147483647; };

  // Koridor Arteri Utara & Selatan
  for (let z = -320; z <= 320; z += 35) {
    if (Math.abs(z) < 95) continue;
    for (const side of [-1, 1]) {
      const bx = side * 22, bz = z;
      const bw = 16, bd = 18, bh = 8 + bRnd() * 18;
      const bMat = lam(bldgColors[Math.floor(bRnd() * bldgColors.length)]);
      box(bw, bh, bd, bMat, bx, bh / 2, bz);
      // Jendela kaca berderet
      box(bw + 0.1, 1.2, bd - 2, lam(0x74b9ff), bx, bh * 0.4, bz);
      box(bw + 0.1, 1.2, bd - 2, lam(0x74b9ff), bx, bh * 0.7, bz);
    }
  }

  // Koridor Arteri Timur & Barat
  for (let x = -340; x <= 390; x += 40) {
    if (Math.abs(x) < 95) continue;
    for (const side of [-1, 1]) {
      const bx = x, bz = side * 22;
      const bw = 18, bd = 16, bh = 8 + bRnd() * 16;
      const bMat = lam(bldgColors[Math.floor(bRnd() * bldgColors.length)]);
      box(bw, bh, bd, bMat, bx, bh / 2, bz);
      box(bw - 2, 1.2, bd + 0.1, lam(0x74b9ff), bx, bh * 0.5, bz);
    }
  }

  // Toko & Penjual
  const WALL = 0.4;
  function building(b, color, roofColor, opts = {}) {
    const g = new THREE.Group();
    const wm = lam(color), minX = b.x - b.w / 2, maxX = b.x + b.w / 2, minZ = b.z - b.d / 2, maxZ = b.z + b.d / 2, D = b.door.w;
    box(b.w, 0.15, b.d, lam(0xc9a97a), b.x, 0.12, b.z, g);
    box(b.w, b.h, WALL, wm, b.x, b.h / 2, minZ + WALL / 2, g);
    box(WALL, b.h, b.d, wm, minX + WALL / 2, b.h / 2, b.z, g);
    box(WALL, b.h, b.d, wm, maxX - WALL / 2, b.h / 2, b.z, g);
    const fw = (b.w - D) / 2;
    box(fw, b.h, WALL, wm, minX + fw / 2, b.h / 2, maxZ - WALL / 2, g);
    box(fw, b.h, WALL, wm, maxX - fw / 2, b.h / 2, maxZ - WALL / 2, g);
    box(D, b.h - 2.6, WALL, wm, b.x, 2.6 + (b.h - 2.6) / 2, maxZ - WALL / 2, g);
    box(b.w + 1, 0.4, b.d + 1, lam(roofColor), b.x, b.h + 0.2, b.z, g);
    if (opts.pitched) {
      const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.78, 2.2, 4), lam(roofColor));
      r.rotation.y = Math.PI / 4; r.position.set(b.x, b.h + 1.5, b.z); g.add(r);
    }
    group.add(g);
    return g;
  }
  function signTex(text, bg) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 50px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 68, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const vendors = [];
  for (const sh of SHOPS) {
    building(sh, sh.color, sh.roof);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(sh.w - 2, 2.2), new THREE.MeshBasicMaterial({ map: signTex(sh.text, sh.bg) }));
    sign.position.set(sh.x, sh.h - 0.4, sh.z + sh.d / 2 + 0.06); group.add(sign);
    box(sh.counter.w, sh.counter.h, sh.counter.d, lam(0x8a5a44), sh.counter.x, sh.counter.h / 2, sh.counter.z);
    box(sh.counter.w, 0.08, sh.counter.d + 0.2, lam(0xe6d3b3), sh.counter.x, sh.counter.h + 0.04, sh.counter.z);
    const char = createCharacter(sh.look);
    char.group.position.set(sh.vendorPos.x, 0, sh.vendorPos.z);
    char.group.rotation.y = 0;
    char.group.add(createNameTag(sh.vendor));
    scene.add(char.group);
    vendors.push({ sh, char });
  }
  for (const h of VILLAGE) {
    building(h, h.color, h.roof, { pitched: true });
  }

  // Animasi air berombak & mercusuar berputar
  const originalFrame = game.frame.bind(game);
  let last = performance.now(), time = 0;
  game.frame = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, 0.1); last = now; time += dt;
    lakeWaterMat.opacity = 0.82 + Math.sin(time * 1.5) * 0.05;
    oceanMat.opacity = 0.80 + Math.cos(time * 1.2) * 0.05;
    lampLight.position.x = Math.sin(time * 2) * 1.5;
    lampLight.position.z = Math.cos(time * 2) * 1.5;
    originalFrame();
  };
}
