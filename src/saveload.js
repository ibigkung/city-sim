/* ═══════════════════════════════════
   Save / Load — localStorage persistence
   ═══════════════════════════════════ */

const SAVE_KEY = 'citysim_save';

export class SaveLoad {
  constructor(city, simulation) {
    this.city = city;
    this.simulation = simulation;
  }

  /* ─── Save current state ─── */
  save() {
    const data = {
      version: 1,
      timestamp: Date.now(),
      simulation: {
        population: this.simulation.population,
        money: this.simulation.money,
        energy: this.simulation.energy,
        day: this.simulation.day,
      },
      buildings: this.city.buildings.map(b => ({
        type: b.type,
        gx: b.gx,
        gz: b.gz,
      })),
    };

    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn('Save failed:', e);
      return false;
    }
  }

  /* ─── Load saved state ─── */
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;

      const data = JSON.parse(raw);
      if (!data || data.version !== 1) return false;

      // Clear current city
      const currentBuildings = [...this.city.buildings];
      for (const b of currentBuildings) {
        this.city.removeBuilding(b.gx, b.gz);
      }

      // Wait for demolish animations, then rebuild
      setTimeout(() => {
        // Restore simulation state
        this.simulation.population = data.simulation.population;
        this.simulation.money = data.simulation.money;
        this.simulation.energy = data.simulation.energy;
        this.simulation.day = data.simulation.day;

        // Rebuild city with slight stagger for visual effect
        data.buildings.forEach((b, i) => {
          setTimeout(() => {
            this.city.placeBuilding(b.gx, b.gz, b.type);
          }, i * 30);
        });
      }, 300);

      return true;
    } catch (e) {
      console.warn('Load failed:', e);
      return false;
    }
  }

  /* ─── Check if save exists ─── */
  hasSave() {
    return localStorage.getItem(SAVE_KEY) !== null;
  }

  /* ─── Delete save ─── */
  deleteSave() {
    localStorage.removeItem(SAVE_KEY);
  }

  /* ─── Auto-save (call every N seconds) ─── */
  startAutoSave(intervalSec = 30) {
    this._autoSaveInterval = setInterval(() => {
      if (this.city.buildings.length > 0) {
        this.save();
      }
    }, intervalSec * 1000);
  }

  stopAutoSave() {
    if (this._autoSaveInterval) clearInterval(this._autoSaveInterval);
  }
}
