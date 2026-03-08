import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { City } from './city.js';
import { Simulation } from './simulation.js';
import { DayNight } from './daynight.js';
import { Vehicles } from './vehicles.js';
import { UI } from './ui.js';
import { SFX } from './sfx.js';
import { SaveLoad } from './saveload.js';
import { StatsDashboard } from './stats.js';

/* ═══════════════════════════════════════════
   Main Entry — Scene, Camera, Renderer, Loop
   ═══════════════════════════════════════════ */

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x88bbee, 0.012);

// ── Camera ──
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 500);
camera.position.set(18, 22, 18);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2.15;
controls.minDistance = 8;
controls.maxDistance = 60;
controls.update();

// ── Lighting ──
const ambientLight = new THREE.AmbientLight(0x8899cc, 0.5);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.6);
sunLight.position.set(20, 30, 10);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 0.1;
sunLight.shadow.camera.far = 100;
sunLight.shadow.camera.left = -30;
sunLight.shadow.camera.right = 30;
sunLight.shadow.camera.top = 30;
sunLight.shadow.camera.bottom = -30;
sunLight.shadow.bias = -0.001;
scene.add(sunLight);

const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x556633, 0.35);
scene.add(hemiLight);

// ── Ground Plane ──
const GRID_SIZE = 30;
const groundGeo = new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x3a7d44,
  roughness: 0.9,
  metalness: 0.0,
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
ground.name = 'ground';
scene.add(ground);

// Grid helper (subtle)
const gridHelper = new THREE.GridHelper(GRID_SIZE, GRID_SIZE, 0x2d6b35, 0x2d6b35);
gridHelper.position.y = 0.01;
gridHelper.material.opacity = 0.25;
gridHelper.material.transparent = true;
scene.add(gridHelper);

// ── Game Systems ──
const city = new City(scene, GRID_SIZE);
const simulation = new Simulation(city);
const dayNight = new DayNight(scene, sunLight, ambientLight, hemiLight);
const vehicles = new Vehicles(scene, city);
const sfx = new SFX();
const saveLoad = new SaveLoad(city, simulation);
const statsDashboard = new StatsDashboard(simulation);
const ui = new UI(city, simulation, dayNight, camera, ground, sfx, saveLoad, statsDashboard);

// Start ambient sound on first click
let ambientStarted = false;
document.addEventListener('click', () => {
  if (!ambientStarted) {
    sfx.startAmbient();
    ambientStarted = true;
  }
}, { once: true });

// Auto-save every 30 seconds
saveLoad.startAutoSave(30);

// Load existing save if available
if (saveLoad.hasSave()) {
  setTimeout(() => saveLoad.load(), 500);
}

// ── Resize ──
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

// ── Game Loop ──
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  controls.update();
  simulation.update(delta);
  dayNight.update(delta, simulation.speed);
  vehicles.update(delta);
  statsDashboard.update(delta);
  ui.update();

  renderer.render(scene, camera);
}

animate();
