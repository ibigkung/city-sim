import { BUILDING_CONFIG } from './city.js';

/* ═══════════════════════════════════
   Simulation — Population, Money, Energy
   ═══════════════════════════════════ */

export class Simulation {
  constructor(city) {
    this.city = city;
    this.population = 0;
    this.money = 5000;
    this.energy = 0;
    this.day = 1;
    this.speed = 1;       // 0 = pause, 1 = normal, 3 = fast
    this.tickTimer = 0;
    this.tickInterval = 1.0; // seconds per tick
  }

  update(delta) {
    if (this.speed === 0) return;

    this.tickTimer += delta * this.speed;
    if (this.tickTimer >= this.tickInterval) {
      this.tickTimer -= this.tickInterval;
      this._tick();
    }
  }

  _tick() {
    let popDelta = 0;
    let moneyDelta = 0;
    let energyDelta = 0;

    for (const b of this.city.getAllBuildings()) {
      const cfg = BUILDING_CONFIG[b.type];
      if (!cfg) continue;
      popDelta += cfg.population;
      moneyDelta += cfg.money;
      energyDelta += cfg.energy;
    }

    // Happiness multiplier based on parks
    const parkCount = this.city.countType('park');
    const happinessBonus = 1 + parkCount * 0.05;
    popDelta = Math.floor(popDelta * happinessBonus);

    this.population = Math.max(0, this.population + popDelta);
    this.money = Math.max(0, this.money + moneyDelta);
    this.energy += energyDelta; // can go negative (deficit signal to player)

    // Day counter (roughly every 20 ticks)
    if (this.population > 0) {
      this.day += 0.05;
    }
  }

  getStats() {
    return {
      population: this.population,
      money: this.money,
      energy: this.energy,
      day: Math.floor(this.day),
    };
  }

  setSpeed(s) {
    this.speed = s;
  }
}
