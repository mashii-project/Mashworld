import * as THREE from 'three';
import { HOMES } from '/shared/map.js';
import { PLOTS, CROPS, BED } from '/shared/garden.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

// Tampilan kebun: tanah per petak + tanaman yang membesar sesuai progres (data dari server).
export class GardenView {
  constructor(scene) {
    this.scene = scene;
    this.dry = lam(0x9a6b3f);
    this.wet = lam(0x5b3b22);
    this.stemMat = lam(0x3aa65a);
    this.headMats = {};
    for (const [k, c] of Object.entries(CROPS)) this.headMats[k] = lam(c.color);
    this.plots = HOMES.map((h, i) => {
      const plot = PLOTS[i];
      if (!plot) return null;
      const group = new THREE.Group();
      group.visible = false;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(BED.w, 0.1, BED.d), lam(0x6e4a2b));
      bed.position.set(plot.x, 0.06, plot.z);
      group.add(bed);
      const cells = plot.cells.map((c) => {
        const soil = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 1.0), this.dry);
        soil.position.set(c.x, 0.15, c.z);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1, 6), this.stemMat);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), this.headMats.wortel);
        stem.visible = false; head.visible = false;
        group.add(soil, stem, head);
        return { soil, stem, head, x: c.x, z: c.z };
      });
      scene.add(group);
      return { group, cells };
    });
  }

  setState(list) {
    for (const info of list) {
      const view = this.plots[info.id];
      if (!view) continue;
      view.group.visible = !!info.owner;
      view.cells.forEach((cell, idx) => {
        const s = info.garden && info.garden[idx];
        if (!s) { cell.stem.visible = false; cell.head.visible = false; cell.soil.material = this.dry; return; }
        cell.soil.material = s.w ? this.wet : this.dry;
        const k = 0.25 + 0.75 * Math.min(1, s.p / 100);
        cell.stem.visible = true;
        cell.stem.scale.set(1, 0.6 * k, 1);
        cell.stem.position.set(cell.x, 0.22 + 0.3 * k, cell.z);
        cell.head.visible = true;
        cell.head.material = s.r ? this.headMats[s.c] : this.stemMat;
        cell.head.scale.setScalar(s.r ? 1.3 : 0.5 + 0.6 * k);
        cell.head.position.set(cell.x, 0.3 + 0.6 * k, cell.z);
      });
    }
  }
}
