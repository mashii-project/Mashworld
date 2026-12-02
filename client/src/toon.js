import * as THREE from 'three';

let grad = null;
export function gradient() {
  if (!grad) {
    grad = new THREE.DataTexture(new Uint8Array([90, 150, 210, 255]), 4, 1, THREE.RedFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter;
    grad.generateMipmaps = false;
    grad.unpackAlignment = 1;
    grad.needsUpdate = true;
  }
  return grad;
}

export function toon(color, opts = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: gradient(), ...opts });
}
