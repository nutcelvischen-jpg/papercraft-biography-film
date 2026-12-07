# Bespoke Timeline & Floor Placard Styles (Anti-Monotony Guide)

Never reuse the exact same cream torn-paper strip + black pill plaque across every biography!
Each figure deserves a ground language printed in `H.printGround(({ g, ppu, X, Z, washes, torn }) => { ... })`
that mirrors the geometry and soul of their life's work.

## Style Catalog

| Subject Archetype | Timeline Path Style | Floor Plaque Geometry | Signature Example |
| :--- | :--- | :--- | :--- |
| **Classic Statesman / Investor** | Wide torn cream paper ribbon + stitched sepia dash trail | Rounded obsidian pill with gold sans text | Warren Buffett |
| **Aerospace / Rocketry / Engineering** | Twin steel CAD blueprint track + cross-tick station hash marks | Stamped blue-black aerospace mission badge | Elon Musk |
| **Designer / Typographer / Artist** | Variable-width calligraphy ink brushstroke wave + spaced **"Connecting the Dots"** discs | Minimalist pure-white `#faf8f2` gallery cardstock tile with hairline ink border | **Steve Jobs** |
| **Semiconductor / Deep-Tech Pioneer** | Twin `45°`-chamfered Gold (`#deb44b`) & Emerald (`#3ad48a`) silicon circuit bus + circular copper via pads | Deep emerald **Octagonal Silicon Die Wafer Plaque** (`#122b22` fill, dual gold/emerald outline) | **Morris Chang** |
| **Cinema / Journalism / Literature** | Continuous dual perforated `35mm` editorial filmstrip rails with white sprocket holes | Slate clapperboard plaque with angled diagonal top stripe | (Starter Template) |

---

## Drop-In Canvas 2D Implementations

### Motif A: Calligraphy Brushstroke + "Connecting the Dots" + White Gallery Tiles (Jobs Style)

```js
// Variable-width organic brush curve changing ink tone by era
for (let i = 0; i < PATH_LINE.pts.length - 1; i++) {
  const [x0, z0] = PATH_LINE.pts[i];
  const [x1, z1] = PATH_LINE.pts[i + 1];
  g.strokeStyle = x0 < -10 ? 'rgba(62, 46, 32, 0.78)' : (x0 < 33 ? 'rgba(216, 155, 56, 0.85)' : 'rgba(210, 224, 245, 0.90)');
  g.lineWidth = (0.16 + 0.07 * Math.sin(x0 * 0.25)) * ppu;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(X(x0), Z(z0)); g.lineTo(X(x1), Z(z1)); g.stroke();
}

// Regularly spaced tactile paper discs ("dots") along the brush path
for (let dx = -68; dx <= 96; dx += 4.5) {
  const idx = Math.min(PATH_LINE.pts.length - 1, Math.max(0, Math.round((dx + 70) / 0.6)));
  const [px, pz] = PATH_LINE.pts[idx] || [dx, 1.6];
  g.fillStyle = '#faf8f2';
  g.beginPath(); g.arc(X(px), Z(pz), 0.36 * ppu, 0, Math.PI * 2); g.fill();
  g.fillStyle = dx < -10 ? '#221f1d' : '#d89b38';
  g.beginPath(); g.arc(X(px), Z(pz), 0.22 * ppu, 0, Math.PI * 2); g.fill();
}
```

### Motif B: 45° Chamfered Silicon Traces + Circular Via Pads + Octagonal Die Plaques (Chang Style)

```js
const TRACE_NODES = [
  [-70, 1.65], [-56, 1.65], [-52, 1.15], [-38, 1.15], [-34, 1.75],
  [-18, 1.75], [-14, 1.25], [8, 1.25], [14, 1.75], [30, 1.75],
  [36, 1.25], [56, 1.25], [62, 1.75], [86, 1.75], [98, 1.45],
];

const drawBus = (zOff, col, lw) => {
  g.strokeStyle = col; g.lineWidth = lw * ppu; g.lineJoin = 'miter';
  g.beginPath();
  TRACE_NODES.forEach(([nx, nz], i) => (i === 0 ? g.moveTo(X(nx), Z(nz + zOff)) : g.lineTo(X(nx), Z(nz + zOff))));
  g.stroke();
};
drawBus(-0.34, 'rgba(222, 180, 75, 0.25)', 0.95);
drawBus(-0.22, '#deb44b', 0.14);
drawBus(+0.22, '#3ad48a', 0.12);
drawBus(0.0, '#fff2c2', 0.06);

// Copper/gold silicon-via rings at every node bend
for (const [nx, nz] of TRACE_NODES) {
  g.fillStyle = '#102920';
  g.beginPath(); g.arc(X(nx), Z(nz), 0.34 * ppu, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#deb44b'; g.lineWidth = 0.08 * ppu; g.stroke();
  g.fillStyle = '#3ad48a';
  g.beginPath(); g.arc(X(nx), Z(nz), 0.14 * ppu, 0, Math.PI * 2); g.fill();
}

// Octagonal silicon-die floor placard
for (const [mx, mz, label] of marks) {
  const hw = Math.max(4.6, label.length * 0.36 + 1.0) * 0.5, hh = 0.44, ch = 0.22;
  g.fillStyle = '#122b22';
  g.beginPath();
  g.moveTo(X(mx - hw + ch), Z(mz - hh)); g.lineTo(X(mx + hw - ch), Z(mz - hh));
  g.lineTo(X(mx + hw), Z(mz - hh + ch)); g.lineTo(X(mx + hw), Z(mz + hh - ch));
  g.lineTo(X(mx + hw - ch), Z(mz + hh)); g.lineTo(X(mx - hw + ch), Z(mz + hh));
  g.lineTo(X(mx - hw), Z(mz + hh - ch)); g.lineTo(X(mx - hw), Z(mz - hh + ch));
  g.closePath(); g.fill();
  g.strokeStyle = '#deb44b'; g.lineWidth = 0.06 * ppu; g.stroke();
  g.fillStyle = '#fff5d6'; g.fillText(label, X(mx), Z(mz));
}
```
