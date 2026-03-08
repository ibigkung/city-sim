import * as THREE from 'three';

/* ═══════════════════════════════════
   Day / Night Cycle
   ═══════════════════════════════════ */

export class DayNight {
  constructor(scene, sunLight, ambientLight, hemiLight) {
    this.scene = scene;
    this.sunLight = sunLight;
    this.ambientLight = ambientLight;
    this.hemiLight = hemiLight;
    this.time = 0.25; // 0–1, 0.25 = noon start
    this.cycleDuration = 60; // seconds for a full cycle at 1x

    // Sky colors
    this.skyDay     = new THREE.Color(0x88bbee);
    this.skySunset  = new THREE.Color(0xee8855);
    this.skyNight   = new THREE.Color(0x0a0e1a);

    this.fogDay     = new THREE.Color(0x88bbee);
    this.fogSunset  = new THREE.Color(0xcc7744);
    this.fogNight   = new THREE.Color(0x060810);

    // Reusable scratch colors (avoid GC from .clone() every frame)
    this._scratchSky = new THREE.Color();
    this._scratchFog = new THREE.Color();
  }

  update(delta, speed) {
    if (speed === 0) return;

    this.time += (delta * speed) / this.cycleDuration;
    if (this.time > 1) this.time -= 1;

    const angle = this.time * Math.PI * 2;
    const sunY = Math.sin(angle) * 30;
    const sunX = Math.cos(angle) * 25;
    this.sunLight.position.set(sunX, Math.max(sunY, -5), 10);

    // Sun intensity based on height
    const sunFactor = THREE.MathUtils.clamp(sunY / 30, 0, 1);
    this.sunLight.intensity = THREE.MathUtils.lerp(0.05, 1.8, sunFactor);
    this.ambientLight.intensity = THREE.MathUtils.lerp(0.15, 0.5, sunFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.08, 0.35, sunFactor);

    // Sky / fog color (reuse scratch objects to avoid per-frame allocations)
    const skyColor = this._scratchSky;
    const fogColor = this._scratchFog;
    if (sunFactor > 0.3) {
      // Day
      const t = (sunFactor - 0.3) / 0.7;
      skyColor.copy(this.skySunset).lerp(this.skyDay, t);
      fogColor.copy(this.fogSunset).lerp(this.fogDay, t);
    } else if (sunFactor > 0.05) {
      // Sunset / sunrise
      const t = (sunFactor - 0.05) / 0.25;
      skyColor.copy(this.skyNight).lerp(this.skySunset, t);
      fogColor.copy(this.fogNight).lerp(this.fogSunset, t);
    } else {
      // Night
      skyColor.copy(this.skyNight);
      fogColor.copy(this.fogNight);
    }

    this.scene.background = skyColor;
    if (this.scene.fog) this.scene.fog.color.copy(fogColor);

    // Sun color warm at sunset
    const warmth = 1 - sunFactor;
    this.sunLight.color.setHSL(0.1 - warmth * 0.06, 0.6 + warmth * 0.3, 0.7 + sunFactor * 0.3);

    // Window glow toggle
    const isNight = sunFactor < 0.15;
    this._setWindowGlow(isNight ? 0.8 : 0);
  }

  _setWindowGlow(intensity) {
    this.scene.traverse(obj => {
      if (obj.isMesh && obj.material && obj.material.userData.isWindow) {
        obj.material.emissiveIntensity = intensity;
      }
    });
  }

  isNight() {
    const angle = this.time * Math.PI * 2;
    return Math.sin(angle) < 0.05;
  }

  getTimeIcon() {
    return this.isNight() ? '🌙' : '☀️';
  }
}
