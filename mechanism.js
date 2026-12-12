// Schematic of the reweighted sparsity penalty: each round subtracts lam / previous estimate,
// then clips at zero. Not the full MAG1C algorithm; the measured version is the figure below.
const $ = id => document.getElementById(id);
const svg = $('sp-svg'), slider = $('sp-slider');
const LAM = 1, ROUNDS = 10, EPS = 1e-3;

function run(y) {
  const on = [y], off = [y];
  for (let k = 0; k < ROUNDS; k++) {
    const prev = on[on.length - 1];
    on.push(Math.max(0, y - LAM / (prev + EPS)));
    off.push(y);
  }
  return { on, off };
}

function draw() {
  const y = +slider.value, { on, off } = run(y);
  const x0 = 56, x1 = 610, y0 = 220, y1 = 20, ymax = 5.2;
  const X = k => x0 + k / ROUNDS * (x1 - x0), Y = v => y0 - v / ymax * (y0 - y1);
  const line = arr => arr.map((v, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const dots = (arr, c) => arr.map((v, k) => `<circle cx="${X(k)}" cy="${Y(v)}" r="4" fill="${c}"/>`).join('');
  const ticks = [0, 1, 2, 3, 4, 5].map(v => `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#22324a"/><text x="${x0 - 10}" y="${Y(v) + 4}" font-size="11" fill="#8d9db5" text-anchor="end">${v}</text>`).join('');
  svg.innerHTML = `${ticks}
    <line x1="${x0}" x2="${x1}" y1="${Y(2)}" y2="${Y(2)}" stroke="#f0a35e" stroke-dasharray="5 4"/>
    <text x="${(x0 + x1) / 2}" y="${Y(2) + 15}" font-size="11" fill="#f0a35e" text-anchor="middle">tipping point (2)</text>
    <path d="${line(off)}" fill="none" stroke="#6fd3c6" stroke-width="2.5"/>${dots(off, '#6fd3c6')}
    <path d="${line(on)}" fill="none" stroke="#f0a35e" stroke-width="2.5"/>${dots(on, '#f0a35e')}
    ${Array.from({ length: ROUNDS + 1 }, (_, k) => `<text x="${X(k)}" y="${y0 + 18}" font-size="11" fill="#8d9db5" text-anchor="middle">${k}</text>`).join('')}
    <text x="${(x0 + x1) / 2}" y="${y0 + 36}" font-size="12" fill="#a8b7ce" text-anchor="middle">cleaning round</text>
    <text x="14" y="${(y0 + y1) / 2}" font-size="12" fill="#a8b7ce" text-anchor="middle" transform="rotate(-90 14 ${(y0 + y1) / 2})">estimated signal</text>
    <text x="${X(ROUNDS) - 6}" y="${Y(off[ROUNDS]) - 9}" font-size="12" fill="#6fd3c6" text-anchor="end">sparsity off</text>
    <text x="${X(ROUNDS) - 6}" y="${Y(on[ROUNDS]) + (on[ROUNDS] < 0.3 ? -9 : 18)}" font-size="12" fill="#f0a35e" text-anchor="end">sparsity on</text>`;
  const last = on[ROUNDS];
  $('sp-off').textContent = `${y.toFixed(2)} (kept)`;
  $('sp-on').textContent = last === 0 ? '0 (erased)' : `${last.toFixed(2)} (kept, reduced)`;
  $('sp-out').textContent = `${y.toFixed(2)} ${y < 2 ? '· weak' : '· strong'}`;
}
if (svg) { slider.addEventListener('input', draw); draw(); }
