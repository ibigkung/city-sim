/* ═══════════════════════════════════
   Stats Dashboard — Canvas-drawn graphs
   ═══════════════════════════════════ */

export class StatsDashboard {
  constructor(simulation) {
    this.simulation = simulation;
    this.history = {
      population: [],
      money: [],
      energy: [],
    };
    this.maxPoints = 120;   // ~2 minutes of data at 1 sample/sec
    this.sampleTimer = 0;
    this.sampleInterval = 1; // seconds

    this.visible = false;
    this._createDOM();
  }

  /* ─── Create overlay DOM ─── */
  _createDOM() {
    // Overlay
    this.overlay = document.createElement('div');
    this.overlay.id = 'stats-overlay';
    this.overlay.className = 'stats-hidden';
    this.overlay.innerHTML = `
      <div id="stats-modal">
        <button id="stats-close">✕</button>
        <h2>📊 City Statistics</h2>
        <div class="stats-graphs">
          <div class="stats-graph-container">
            <h4>👥 Population</h4>
            <canvas id="graph-pop" width="560" height="120"></canvas>
          </div>
          <div class="stats-graph-container">
            <h4>💰 Money</h4>
            <canvas id="graph-money" width="560" height="120"></canvas>
          </div>
          <div class="stats-graph-container">
            <h4>⚡ Energy</h4>
            <canvas id="graph-energy" width="560" height="120"></canvas>
          </div>
        </div>
        <div class="stats-summary" id="stats-summary"></div>
      </div>
    `;
    document.body.appendChild(this.overlay);

    // Close handlers
    document.getElementById('stats-close').addEventListener('click', () => this.toggle());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.toggle();
    });
  }

  /* ─── Toggle visibility ─── */
  toggle() {
    this.visible = !this.visible;
    this.overlay.classList.toggle('stats-hidden', !this.visible);
    if (this.visible) this._draw();
  }

  /* ─── Sample data (call from game loop) ─── */
  update(delta) {
    this.sampleTimer += delta;
    if (this.sampleTimer >= this.sampleInterval) {
      this.sampleTimer -= this.sampleInterval;
      const stats = this.simulation.getStats();
      this.history.population.push(stats.population);
      this.history.money.push(stats.money);
      this.history.energy.push(stats.energy);

      // Trim
      for (const key of Object.keys(this.history)) {
        if (this.history[key].length > this.maxPoints) {
          this.history[key].shift();
        }
      }

      if (this.visible) this._draw();
    }
  }

  /* ─── Draw all graphs ─── */
  _draw() {
    this._drawGraph('graph-pop', this.history.population, '#4ea8ff', '#1a3a5c');
    this._drawGraph('graph-money', this.history.money, '#34d399', '#1a3c2e');
    this._drawGraph('graph-energy', this.history.energy, '#ffa94e', '#3c2e1a');
    this._drawSummary();
  }

  _drawGraph(canvasId, data, lineColor, fillColor) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const pad = 8;

    ctx.clearRect(0, 0, w, h);

    if (data.length < 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Collecting data…', w / 2, h / 2);
      return;
    }

    const minVal = Math.min(...data);
    const maxVal = Math.max(...data);
    const range = maxVal - minVal || 1;

    const plotW = w - pad * 2;
    const plotH = h - pad * 2;

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad + (plotH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(w - pad, y);
      ctx.stroke();
    }

    // Fill area
    ctx.beginPath();
    ctx.moveTo(pad, h - pad);
    data.forEach((val, i) => {
      const x = pad + (i / (data.length - 1)) * plotW;
      const y = pad + plotH - ((val - minVal) / range) * plotH;
      ctx.lineTo(x, y);
    });
    ctx.lineTo(pad + plotW, h - pad);
    ctx.closePath();
    ctx.fillStyle = fillColor + '88';
    ctx.fill();

    // Line
    ctx.beginPath();
    data.forEach((val, i) => {
      const x = pad + (i / (data.length - 1)) * plotW;
      const y = pad + plotH - ((val - minVal) / range) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Current value label
    const lastVal = data[data.length - 1];
    ctx.fillStyle = lineColor;
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(this._fmt(lastVal), w - pad - 2, pad + 14);

    // Min label
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '10px Inter, sans-serif';
    ctx.fillText(this._fmt(minVal), w - pad - 2, h - pad - 4);
  }

  _drawSummary() {
    const el = document.getElementById('stats-summary');
    if (!el) return;
    const stats = this.simulation.getStats();
    const bCount = this.simulation.city.buildings.length;
    const rCount = this.simulation.city.roadCells.length;
    el.innerHTML = `
      <span>🏗️ Buildings: <strong>${bCount}</strong></span>
      <span>🛤️ Roads: <strong>${rCount}</strong></span>
      <span>📅 Day: <strong>${stats.day}</strong></span>
    `;
  }

  _fmt(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return Math.round(n).toString();
  }
}
