import * as THREE from 'three';
import { createCharacter } from './characters.js';
import { ANIM } from '/shared/constants.js';

export class CharacterPreview {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(canvas.width, canvas.height, false);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, canvas.width / canvas.height, 0.1, 50);
    this.camera.position.set(0, 1.15, 5.2);
    this.camera.lookAt(0, 0.95, 0);
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x55406a, 1.2));
    const d = new THREE.DirectionalLight(0xffffff, 1.5);
    d.position.set(2, 4, 3);
    this.scene.add(d);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.15 }));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.char = null;
    this.rot = 0.5;
    this.drag = false;
    this.lastX = 0;
    this.time = 0;
    this.running = false;
    this.last = 0;
    canvas.addEventListener('pointerdown', (e) => { this.drag = true; this.lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (this.drag) { this.rot += (e.clientX - this.lastX) * 0.012; this.lastX = e.clientX; } });
    canvas.addEventListener('pointerup', () => { this.drag = false; });
  }

  setLook(look) {
    if (this.char) { this.pivot.remove(this.char.group); this.char.dispose(); }
    this.char = createCharacter(look);
    this.pivot.add(this.char.group);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min((now - this.last) / 1000, 0.1);
      this.last = now;
      this.time += dt;
      if (!this.drag) this.rot += dt * 0.5;
      this.pivot.rotation.y = this.rot;
      if (this.char) this.char.setAnim(ANIM.IDLE, this.time, dt);
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() { this.running = false; }
}
