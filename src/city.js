import * as THREE from 'three';

/* ═══════════════════════════════════
   City — Grid, Buildings, Roads
   ═══════════════════════════════════ */

// Building config: height range, color, cost, per-type stats
const BUILDING_CONFIG = {
  residential: {
    minH: 1.2, maxH: 3.5,
    colors: [0x5b8bd4, 0x6c9be0, 0x4a7ac4, 0x7aaaf0],
    cost: 100,
    population: 10, money: -2, energy: -1,
  },
  commercial: {
    minH: 2.0, maxH: 5.5,
    colors: [0xe8a838, 0xd4952c, 0xf0b848, 0xc88820],
    cost: 250,
    population: 0, money: 8, energy: -3,
  },
  industrial: {
    minH: 1.5, maxH: 3.0,
    colors: [0x7a7a8a, 0x6a6a78, 0x8a8a98, 0x5e5e6e],
    cost: 400,
    population: 0, money: -1, energy: 12,
  },
  park: {
    minH: 0.15, maxH: 0.15,
    colors: [0x2ecc71, 0x27ae60, 0x1abc9c, 0x3dd68c],
    cost: 50,
    population: 0, money: -1, energy: 0,
  },
  road: {
    minH: 0.05, maxH: 0.05,
    colors: [0x444450],
    cost: 25,
    population: 0, money: 0, energy: 0,
  },
};

export class City {
  constructor(scene, gridSize) {
    this.scene = scene;
    this.gridSize = gridSize;
    this.half = gridSize / 2;
    // grid[x][z] = { type, mesh, group } | null
    this.grid = [];
    for (let x = 0; x < gridSize; x++) {
      this.grid[x] = [];
      for (let z = 0; z < gridSize; z++) {
        this.grid[x][z] = null;
      }
    }
    this.buildings = [];   // all building groups for iteration
    this.roadCells = [];   // list of {x, z} for vehicles
  }

  /* ─── helpers ─── */
  worldToGrid(wx, wz) {
    const x = Math.floor(wx + this.half);
    const z = Math.floor(wz + this.half);
    return { x, z };
  }

  gridToWorld(gx, gz) {
    return {
      wx: gx - this.half + 0.5,
      wz: gz - this.half + 0.5,
    };
  }

  isValid(gx, gz) {
    return gx >= 0 && gx < this.gridSize && gz >= 0 && gz < this.gridSize;
  }

  getCell(gx, gz) {
    if (!this.isValid(gx, gz)) return null;
    return this.grid[gx][gz];
  }

  getConfig(type) {
    return BUILDING_CONFIG[type] || null;
  }

  /* ─── place ─── */
  placeBuilding(gx, gz, type) {
    if (!this.isValid(gx, gz)) return false;
    if (this.grid[gx][gz] !== null) return false;

    const config = BUILDING_CONFIG[type];
    if (!config) return false;

    const { wx, wz } = this.gridToWorld(gx, gz);
    const group = new THREE.Group();
    group.position.set(wx, 0, wz);

    if (type === 'road') {
      this._createRoad(group, config);
      this.roadCells.push({ x: gx, z: gz });
    } else if (type === 'park') {
      this._createPark(group, config);
    } else {
      this._createBuilding(group, config, type);
    }

    this.scene.add(group);

    const entry = { type, group, gx, gz };
    this.grid[gx][gz] = entry;
    this.buildings.push(entry);

    // Animate pop-in
    group.scale.set(0.01, 0.01, 0.01);
    this._animateScale(group, 1.0, 0.35);

    return true;
  }

  /* ─── remove ─── */
  removeBuilding(gx, gz) {
    if (!this.isValid(gx, gz)) return false;
    const cell = this.grid[gx][gz];
    if (!cell) return false;

    // Animate pop-out then remove
    this._animateScale(cell.group, 0.01, 0.2, () => {
      this.scene.remove(cell.group);
      cell.group.traverse(c => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) {
          if (Array.isArray(c.material)) c.material.forEach(m => m.dispose());
          else c.material.dispose();
        }
      });
    });

    if (cell.type === 'road') {
      this.roadCells = this.roadCells.filter(r => !(r.x === gx && r.z === gz));
    }

    this.buildings = this.buildings.filter(b => b !== cell);
    this.grid[gx][gz] = null;
    return true;
  }

  /* ─── mesh creators ─── */
  _createBuilding(group, config, type) {
    const h = THREE.MathUtils.lerp(config.minH, config.maxH, Math.random());
    const w = 0.45 + Math.random() * 0.35;
    const d = 0.45 + Math.random() * 0.35;
    const color = config.colors[Math.floor(Math.random() * config.colors.length)];

    // Main body — pick random shape variant
    const variant = Math.random();
    let geo;

    if (type === 'residential' && variant < 0.3) {
      // Wider, squatter variant
      geo = new THREE.BoxGeometry(w * 1.2, h * 0.85, d);
    } else if (type === 'commercial' && variant < 0.25) {
      // Cylinder tower
      geo = new THREE.CylinderGeometry(w * 0.45, w * 0.48, h, 12);
    } else {
      geo = new THREE.BoxGeometry(w, h, d);
    }

    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.6,
      metalness: 0.18,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // ── Roof Variations ──
    const roofRoll = Math.random();

    if (type === 'residential') {
      if (roofRoll < 0.4) {
        // Pyramid roof
        const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.55, h * 0.25, 4);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x994433, roughness: 0.8 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = h + h * 0.125;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        group.add(roof);
      } else if (roofRoll < 0.7) {
        // Sloped roof (wedge-like using a stretched box)
        const roofGeo = new THREE.BoxGeometry(w * 1.05, 0.15, d * 1.05);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x885533, roughness: 0.8 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = h + 0.075;
        roof.castShadow = true;
        group.add(roof);
      }
      // else: flat roof (nothing to add)
    }

    if (type === 'commercial') {
      if (h > 3.0) {
        // Antenna / spire
        const spireGeo = new THREE.CylinderGeometry(0.015, 0.015, h * 0.2, 4);
        const spireMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.6, roughness: 0.3 });
        const spire = new THREE.Mesh(spireGeo, spireMat);
        spire.position.y = h + h * 0.1;
        group.add(spire);

        // Light on top
        const lightGeo = new THREE.SphereGeometry(0.04, 6, 6);
        const lightMat = new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0xff3333, emissiveIntensity: 0.6 });
        const light = new THREE.Mesh(lightGeo, lightMat);
        light.position.y = h + h * 0.2 + 0.04;
        group.add(light);
      }
      if (roofRoll < 0.35) {
        // Rooftop equipment box
        const boxGeo = new THREE.BoxGeometry(w * 0.3, 0.2, d * 0.3);
        const boxMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7 });
        const box = new THREE.Mesh(boxGeo, boxMat);
        box.position.set(w * 0.15, h + 0.1, d * 0.15);
        box.castShadow = true;
        group.add(box);
      }
    }

    if (type === 'industrial') {
      // Chimney stacks
      const chimneyCount = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < chimneyCount; i++) {
        const cx = (Math.random() - 0.5) * w * 0.5;
        const cz = (Math.random() - 0.5) * d * 0.5;
        const ch = h * 0.35 + Math.random() * h * 0.2;
        const chimneyGeo = new THREE.CylinderGeometry(0.05, 0.07, ch, 8);
        const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x555560, roughness: 0.8 });
        const chimney = new THREE.Mesh(chimneyGeo, chimneyMat);
        chimney.position.set(cx, h + ch / 2, cz);
        chimney.castShadow = true;
        group.add(chimney);

        // Smoke puff (small translucent sphere)
        const smokeGeo = new THREE.SphereGeometry(0.08, 6, 6);
        const smokeMat = new THREE.MeshStandardMaterial({
          color: 0xcccccc, transparent: true, opacity: 0.3, roughness: 1,
        });
        const smoke = new THREE.Mesh(smokeGeo, smokeMat);
        smoke.position.set(cx, h + ch + 0.08, cz);
        group.add(smoke);
      }
    }

    // ── Windows ──
    if (type !== 'park') {
      const rows = Math.floor(h / 0.5);
      const windowGeo = new THREE.PlaneGeometry(0.12, 0.15);
      const windowMat = new THREE.MeshStandardMaterial({
        color: 0xffeebb,
        emissive: 0xffeebb,
        emissiveIntensity: 0,
        roughness: 0.3,
        metalness: 0.1,
        transparent: true,
        opacity: 0.7,
      });
      windowMat.userData.isWindow = true;

      for (let row = 0; row < rows; row++) {
        const y = 0.4 + row * 0.5;
        // Multiple windows per side for wider buildings
        const winCountW = w > 0.6 ? 2 : 1;
        for (let side = 0; side < 4; side++) {
          for (let wi = 0; wi < winCountW; wi++) {
            const win = new THREE.Mesh(windowGeo, windowMat.clone());
            win.material.userData.isWindow = true;
            const offset = 0.01;
            const wShift = winCountW > 1 ? (wi - 0.5) * 0.18 : 0;
            if (side === 0) { win.position.set(wShift, y, d / 2 + offset); }
            else if (side === 1) { win.position.set(w / 2 + offset, y, wShift); win.rotation.y = Math.PI / 2; }
            else if (side === 2) { win.position.set(wShift, y, -d / 2 - offset); win.rotation.y = Math.PI; }
            else { win.position.set(-w / 2 - offset, y, wShift); win.rotation.y = -Math.PI / 2; }
            group.add(win);
          }
        }
      }
    }
  }

  _createRoad(group, config) {
    const geo = new THREE.PlaneGeometry(0.95, 0.95);
    const mat = new THREE.MeshStandardMaterial({
      color: config.colors[0],
      roughness: 0.95,
      metalness: 0.0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.02;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Center line
    const lineGeo = new THREE.PlaneGeometry(0.06, 0.3);
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xcccc66, roughness: 0.8 });
    const line = new THREE.Mesh(lineGeo, lineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.025;
    group.add(line);
  }

  _createPark(group, config) {
    // Grass patch
    const grassGeo = new THREE.PlaneGeometry(0.9, 0.9);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x44bb55, roughness: 0.9 });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = 0.02;
    grass.receiveShadow = true;
    group.add(grass);

    // Trees
    const treeCount = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < treeCount; i++) {
      const tx = (Math.random() - 0.5) * 0.6;
      const tz = (Math.random() - 0.5) * 0.6;
      const th = 0.5 + Math.random() * 0.6;

      // Trunk
      const trunkGeo = new THREE.CylinderGeometry(0.04, 0.06, th * 0.5, 6);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B5E3C, roughness: 0.9 });
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(tx, th * 0.25, tz);
      trunk.castShadow = true;
      group.add(trunk);

      // Canopy
      const canopyGeo = new THREE.SphereGeometry(th * 0.35, 8, 6);
      const canopyColor = config.colors[Math.floor(Math.random() * config.colors.length)];
      const canopyMat = new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.8 });
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.position.set(tx, th * 0.55, tz);
      canopy.castShadow = true;
      group.add(canopy);
    }
  }

  /* ─── animate scale helper ─── */
  _animateScale(obj, target, duration, onComplete) {
    const start = { x: obj.scale.x, y: obj.scale.y, z: obj.scale.z };
    const startTime = performance.now();
    const tick = () => {
      const t = Math.min((performance.now() - startTime) / (duration * 1000), 1);
      const ease = 1 - Math.pow(1 - t, 3); // ease-out cubic
      obj.scale.set(
        start.x + (target - start.x) * ease,
        start.y + (target - start.y) * ease,
        start.z + (target - start.z) * ease,
      );
      if (t < 1) {
        requestAnimationFrame(tick);
      } else if (onComplete) {
        onComplete();
      }
    };
    tick();
  }

  /* ─── count helpers ─── */
  countType(type) {
    return this.buildings.filter(b => b.type === type).length;
  }

  getAllBuildings() {
    return this.buildings;
  }
}

export { BUILDING_CONFIG };
