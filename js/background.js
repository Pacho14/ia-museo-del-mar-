/* ═══════════════════════════════════════════════════
   background.js — Three.js deep-ocean particle field (ES Module)
═══════════════════════════════════════════════════ */
import * as THREE from 'three';

const canvas = document.getElementById('bgCanvas');
if (canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene  = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.z = 50;

  const COUNT     = 600;
  const positions = new Float32Array(COUNT * 3);
  const speeds    = new Float32Array(COUNT);

  for (let i = 0; i < COUNT; i++) {
    positions[i * 3]     = (Math.random() - 0.5) * 140;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 80;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 80;
    speeds[i] = 0.006 + Math.random() * 0.012;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: 0x4de8ff, size: 0.55, transparent: true, opacity: 0.18, sizeAttenuation: true,
  });

  const particles = new THREE.Points(geo, mat);
  scene.add(particles);

  let frame = 0;
  (function loop() {
    requestAnimationFrame(loop);
    frame++;
    const pos = geo.attributes.position.array;
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3 + 1] += speeds[i] * 0.25;
      pos[i * 3]     += Math.sin(frame * 0.004 + i) * 0.005;
      if (pos[i * 3 + 1] > 42) pos[i * 3 + 1] = -42;
    }
    geo.attributes.position.needsUpdate = true;
    particles.rotation.y += 0.00018;
    particles.rotation.x += 0.00006;
    renderer.render(scene, camera);
  })();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}
