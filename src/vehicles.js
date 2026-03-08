import * as THREE from 'three';

/* ═══════════════════════════════════
   Vehicles — Cars driving on roads
   ═══════════════════════════════════ */

export class Vehicles {
  constructor(scene, city) {
    this.scene = scene;
    this.city = city;
    this.cars = [];
    this.spawnTimer = 0;
    this.maxCars = 15;

    // Car colors
    this.carColors = [0xe74c3c, 0x3498db, 0xf1c40f, 0x2ecc71, 0xe67e22, 0x9b59b6, 0xecf0f1];
  }

  update(delta) {
    this.spawnTimer += delta;

    // Try to spawn a new car every 2 seconds
    if (this.spawnTimer > 2 && this.cars.length < this.maxCars && this.city.roadCells.length > 1) {
      this.spawnTimer = 0;
      this._spawnCar();
    }

    // Update existing cars
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      car.progress += delta * car.speed;

      if (car.progress >= 1) {
        // Pick next road cell
        const nextCell = this._findNextRoad(car.targetCell, car.currentCell);
        if (nextCell) {
          car.currentCell = car.targetCell;
          car.targetCell = nextCell;
          car.startPos.copy(car.endPos);
          const wp = this.city.gridToWorld(nextCell.x, nextCell.z);
          car.endPos.set(wp.wx, 0.12, wp.wz);
          car.progress = 0;

          // Rotate towards movement direction
          const dir = new THREE.Vector3().subVectors(car.endPos, car.startPos);
          if (dir.length() > 0.01) {
            car.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          }
        } else {
          // Dead end — remove car
          this.scene.remove(car.mesh);
          car.mesh.geometry.dispose();
          car.mesh.material.dispose();
          this.cars.splice(i, 1);
          continue;
        }
      }

      // Lerp position
      car.mesh.position.lerpVectors(car.startPos, car.endPos, car.progress);
    }
  }

  _spawnCar() {
    const roads = this.city.roadCells;
    if (roads.length < 2) return;

    const startIdx = Math.floor(Math.random() * roads.length);
    const startCell = roads[startIdx];

    // Find an adjacent road
    const nextCell = this._findNextRoad(startCell, null);
    if (!nextCell) return;

    const color = this.carColors[Math.floor(Math.random() * this.carColors.length)];
    const geo = new THREE.BoxGeometry(0.25, 0.15, 0.45);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;

    const sp = this.city.gridToWorld(startCell.x, startCell.z);
    const ep = this.city.gridToWorld(nextCell.x, nextCell.z);

    const startPos = new THREE.Vector3(sp.wx, 0.12, sp.wz);
    const endPos = new THREE.Vector3(ep.wx, 0.12, ep.wz);
    mesh.position.copy(startPos);

    const dir = new THREE.Vector3().subVectors(endPos, startPos);
    if (dir.length() > 0.01) {
      mesh.rotation.y = Math.atan2(dir.x, dir.z);
    }

    this.scene.add(mesh);

    this.cars.push({
      mesh,
      currentCell: startCell,
      targetCell: nextCell,
      startPos,
      endPos,
      progress: 0,
      speed: 0.6 + Math.random() * 0.6,
    });
  }

  _findNextRoad(from, exclude) {
    const neighbors = [
      { x: from.x + 1, z: from.z },
      { x: from.x - 1, z: from.z },
      { x: from.x, z: from.z + 1 },
      { x: from.x, z: from.z - 1 },
    ];

    const validNeighbors = neighbors.filter(n => {
      if (exclude && n.x === exclude.x && n.z === exclude.z) return false;
      const cell = this.city.getCell(n.x, n.z);
      return cell && cell.type === 'road';
    });

    if (validNeighbors.length === 0) return null;
    return validNeighbors[Math.floor(Math.random() * validNeighbors.length)];
  }
}
