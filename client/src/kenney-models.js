import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const load = (url, pos, scale = 1, rotY = 0) => {
  loader.load(url, (gltf) => {
    const obj = gltf.scene;
    obj.position.set(pos[0], pos[1], pos[2]);
    obj.scale.setScalar(scale);
    obj.rotation.y = rotY;
    group.add(obj);
  }, undefined, (err) => console.error('Kenney model load failed', url, err));
};

let group;

export function addKenneyModels(targetGroup) {
  group = targetGroup;
  const base = '/client/assets/models/kenney/';

  // Rumah
  load(base + 'houses/building-sample-house-a.glb', [120, 0, -60], 2);
  load(base + 'houses/building-sample-house-b.glb', [140, 0, -60], 2);
  load(base + 'houses/building-sample-house-c.glb', [160, 0, -60], 2);

  // Gedung tinggi
  load(base + 'buildings/building-sample-tower-a.glb', [-120, 0, 60], 3);
  load(base + 'buildings/building-sample-tower-b.glb', [-140, 0, 60], 3);
  load(base + 'buildings/building-sample-tower-c.glb', [-160, 0, 60], 3);
  load(base + 'buildings/building-sample-tower-d.glb', [-180, 0, 60], 3);

  // Jalan contoh
  load(base + 'roads/road-straight.glb', [260, 0, 250], 2);
  load(base + 'roads/road-straight.glb', [268, 0, 250], 2);
  load(base + 'roads/road-straight.glb', [276, 0, 250], 2);
  load(base + 'roads/road-intersection.glb', [284, 0, 250], 2);
  load(base + 'roads/road-crossroad.glb', [292, 0, 250], 2);
  load(base + 'roads/road-curve.glb', [300, 0, 250], 2);
  load(base + 'roads/road-bend.glb', [308, 0, 250], 2);
}
