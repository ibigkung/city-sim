import * as THREE from 'three';
import { BUILDING_CONFIG } from './city.js';

/* ═══════════════════════════════════
   UI — HUD, raycasting, placement, SFX, Save/Load, Keyboard Shortcuts
   ═══════════════════════════════════ */

// Tool order for keyboard shortcuts 1-5 + D
const TOOL_KEYS = ['residential', 'commercial', 'industrial', 'park', 'road'];

export class UI {
  constructor(city, simulation, dayNight, camera, ground, sfx, saveLoad, statsDashboard) {
    this.city = city;
    this.simulation = simulation;
    this.dayNight = dayNight;
    this.camera = camera;
    this.ground = ground;
    this.sfx = sfx;
    this.saveLoad = saveLoad;
    this.statsDashboard = statsDashboard;

    this.activeTool = 'residential';
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.hoverGrid = null;

    // Ghost preview
    this.ghost = null;
    this._createGhost();

    // DOM refs
    this.valPop = document.getElementById('val-pop');
    this.valMoney = document.getElementById('val-money');
    this.valEnergy = document.getElementById('val-energy');
    this.timeIcon = document.getElementById('time-icon');
    this.timeText = document.getElementById('time-text');
    this.tooltip = document.getElementById('tooltip');
    this.tooltipText = document.getElementById('tooltip-text');

    // Toast notification element
    this.toast = document.getElementById('toast');

    this._bindEvents();
  }

  /* ─── select tool helper ─── */
  _selectTool(type) {
    document.querySelectorAll('.build-btn').forEach(b => b.classList.remove('active'));
    const btn = document.querySelector(`.build-btn[data-type="${type}"]`);
    if (btn) btn.classList.add('active');
    this.activeTool = type;
    this.sfx.playClick();
    this._createGhost();
  }

  /* ─── events ─── */
  _bindEvents() {
    // Build palette
    document.querySelectorAll('.build-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._selectTool(btn.dataset.type);
      });
    });

    // Speed controls
    document.querySelectorAll('.speed-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.simulation.setSpeed(parseInt(btn.dataset.speed));
        this.sfx.playClick();
      });
    });

    // Mouse move for raycasting
    const canvas = document.getElementById('game-canvas');
    canvas.addEventListener('mousemove', (e) => {
      this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this._updateRaycast();
      this._updateTooltip(e.clientX, e.clientY);
    });

    // Click to place / remove
    canvas.addEventListener('click', (e) => {
      if (e.target !== canvas) return;

      if (this.hoverGrid) {
        const { x, z } = this.hoverGrid;
        if (this.activeTool === 'demolish') {
          if (this.city.removeBuilding(x, z)) {
            this.sfx.playDemolish();
          }
        } else {
          const config = BUILDING_CONFIG[this.activeTool];
          if (config && this.simulation.money >= config.cost) {
            if (this.city.placeBuilding(x, z, this.activeTool)) {
              this.simulation.money -= config.cost;
              this.sfx.playPlace();
            } else {
              this.sfx.playError();
            }
          } else {
            this.sfx.playError();
          }
        }
      }
    });

    // Right-click to demolish
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.hoverGrid) {
        if (this.city.removeBuilding(this.hoverGrid.x, this.hoverGrid.z)) {
          this.sfx.playDemolish();
        }
      }
    });

    // Hide tooltip when leaving canvas
    canvas.addEventListener('mouseleave', () => {
      this.tooltip.classList.add('hidden');
      if (this.ghost) this.ghost.visible = false;
    });

    // Help modal toggle
    const helpOverlay = document.getElementById('help-overlay');
    const helpBtn = document.getElementById('help-btn');
    const helpClose = document.getElementById('help-close');
    const toggleHelp = () => helpOverlay.classList.toggle('help-hidden');
    helpBtn.addEventListener('click', toggleHelp);
    helpClose.addEventListener('click', toggleHelp);
    helpOverlay.addEventListener('click', (e) => {
      if (e.target === helpOverlay) toggleHelp();
    });

    // New Game / Save / Load / Stats / Mute buttons
    document.getElementById('btn-newgame')?.addEventListener('click', () => {
      this.sfx.playClick();
      this._resetGame();
    });

    document.getElementById('btn-save')?.addEventListener('click', () => {
      this.sfx.playClick();
      const ok = this.saveLoad.save();
      this._showToast(ok ? '💾 City saved!' : '❌ Save failed');
    });

    document.getElementById('btn-load')?.addEventListener('click', () => {
      this.sfx.playClick();
      if (this.saveLoad.hasSave()) {
        this.saveLoad.load();
        this._showToast('📂 City loaded!');
      } else {
        this._showToast('No save found');
      }
    });

    document.getElementById('btn-stats')?.addEventListener('click', () => {
      this.sfx.playClick();
      this.statsDashboard.toggle();
    });

    document.getElementById('btn-mute')?.addEventListener('click', () => {
      const muted = this.sfx.toggleMute();
      document.getElementById('btn-mute').textContent = muted ? '🔇' : '🔊';
      this._showToast(muted ? '🔇 Sound off' : '🔊 Sound on');
    });

    // ── Keyboard Shortcuts ──
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      const key = e.key.toLowerCase();

      // 1-5 select building tool
      if (key >= '1' && key <= '5') {
        const idx = parseInt(key) - 1;
        if (TOOL_KEYS[idx]) this._selectTool(TOOL_KEYS[idx]);
        return;
      }

      switch (key) {
        case 'd':
          this._selectTool('demolish');
          break;
        case ' ':
          e.preventDefault();
          this._togglePause();
          break;
        case 'h':
          toggleHelp();
          break;
        case 's':
          if (e.ctrlKey) {
            e.preventDefault();
            this.saveLoad.save();
            this._showToast('💾 City saved!');
          } else {
            this.statsDashboard.toggle();
          }
          break;
        case 'l':
          if (this.saveLoad.hasSave()) {
            this.saveLoad.load();
            this._showToast('📂 City loaded!');
          }
          break;
        case 'm': {
          const muted = this.sfx.toggleMute();
          document.getElementById('btn-mute').textContent = muted ? '🔇' : '🔊';
          this._showToast(muted ? '🔇 Sound off' : '🔊 Sound on');
          break;
        }
        case 'n':
          this._resetGame();
          break;
      }
    });
  }

  /* ─── pause toggle ─── */
  _togglePause() {
    const isPaused = this.simulation.speed === 0;
    const speed = isPaused ? 1 : 0;
    this.simulation.setSpeed(speed);
    document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
    const btn = document.querySelector(`.speed-btn[data-speed="${speed}"]`);
    if (btn) btn.classList.add('active');
    this.sfx.playClick();
  }

  /* ─── toast notification ─── */
  _showToast(msg) {
    if (!this.toast) return;
    this.toast.textContent = msg;
    this.toast.classList.remove('toast-hidden');
    clearTimeout(this._toastTimeout);
    this._toastTimeout = setTimeout(() => {
      this.toast.classList.add('toast-hidden');
    }, 2000);
  }

  /* ─── new game / reset ─── */
  _resetGame() {
    if (this.city.buildings.length === 0) {
      this._showToast('City is already empty');
      return;
    }

    // Confirm with the player
    const confirmed = window.confirm(
      '🆕 Start a New Game?\n\nThis will demolish all buildings and reset your resources. Your saved game will also be cleared.'
    );
    if (!confirmed) return;

    // Demolish all buildings
    const allBuildings = [...this.city.buildings];
    allBuildings.forEach((b, i) => {
      setTimeout(() => {
        this.city.removeBuilding(b.gx, b.gz);
      }, i * 20);
    });

    // Reset simulation after demolish animations
    setTimeout(() => {
      this.simulation.population = 0;
      this.simulation.money = 5000;
      this.simulation.energy = 0;
      this.simulation.day = 1;
      this.simulation.tickTimer = 0;

      // Clear saved data
      this.saveLoad.deleteSave();

      // Reset stats history
      this.statsDashboard.history.population = [];
      this.statsDashboard.history.money = [];
      this.statsDashboard.history.energy = [];

      this._showToast('🆕 New game started!');
      this.sfx.playPlace();
    }, allBuildings.length * 20 + 300);
  }

  /* ─── raycaster ─── */
  _updateRaycast() {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObject(this.ground);

    if (intersects.length > 0) {
      const p = intersects[0].point;
      const gp = this.city.worldToGrid(p.x, p.z);

      if (this.city.isValid(gp.x, gp.z)) {
        this.hoverGrid = gp;
        const { wx, wz } = this.city.gridToWorld(gp.x, gp.z);

        if (this.ghost) {
          this.ghost.visible = true;
          this.ghost.position.set(wx, 0.02, wz);

          const occupied = this.city.getCell(gp.x, gp.z) !== null;
          const isDemolish = this.activeTool === 'demolish';
          if (isDemolish) {
            this.ghost.material.color.set(occupied ? 0xff4444 : 0x666666);
          } else {
            this.ghost.material.color.set(occupied ? 0xff4444 : 0x44ff88);
          }
        }
      } else {
        this.hoverGrid = null;
        if (this.ghost) this.ghost.visible = false;
      }
    } else {
      this.hoverGrid = null;
      if (this.ghost) this.ghost.visible = false;
    }
  }

  /* ─── ghost preview mesh ─── */
  _createGhost() {
    if (this.ghost) {
      this.ghost.parent?.remove(this.ghost);
      this.ghost.geometry.dispose();
      this.ghost.material.dispose();
    }

    const geo = new THREE.PlaneGeometry(0.95, 0.95);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x44ff88,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ghost = new THREE.Mesh(geo, mat);
    this.ghost.rotation.x = -Math.PI / 2;
    this.ghost.visible = false;
    this.ground.parent.add(this.ghost);
  }

  /* ─── tooltip ─── */
  _updateTooltip(mx, my) {
    if (!this.hoverGrid) {
      this.tooltip.classList.add('hidden');
      return;
    }

    const cell = this.city.getCell(this.hoverGrid.x, this.hoverGrid.z);

    let text;
    if (this.activeTool === 'demolish') {
      text = cell ? `🗑️ Demolish ${cell.type}` : 'Empty cell';
    } else if (cell) {
      text = `Occupied: ${cell.type}`;
    } else {
      const cfg = BUILDING_CONFIG[this.activeTool];
      text = `Place ${this.activeTool} ($${cfg.cost})`;
    }

    this.tooltipText.textContent = text;
    this.tooltip.style.left = (mx + 16) + 'px';
    this.tooltip.style.top = (my - 10) + 'px';
    this.tooltip.classList.remove('hidden');
  }

  /* ─── frame update ─── */
  update() {
    const stats = this.simulation.getStats();
    this.valPop.textContent = this._formatNumber(stats.population);
    this.valMoney.textContent = this._formatNumber(stats.money);
    this.valEnergy.textContent = this._formatNumber(stats.energy);
    this.timeIcon.textContent = this.dayNight.getTimeIcon();
    this.timeText.textContent = `Day ${stats.day}`;
  }

  _formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return n.toString();
  }
}
