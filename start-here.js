// Teaching widgets for the Start-here page. All figures are schematic, not data.
import { GLOSSARY } from './site.js';
const $ = id => document.getElementById(id);
const sq = x => x * x;

/* ---- Step 3: illustrative spectrum with a deepening 2.3 µm dip ---- */
function spectrum() {
  const svg = $('dip-svg'), slider = $('dip-slider'), out = $('dip-out');
  if (!svg) return;
  const W = 380, H = 220, x0 = 36, x1 = 366, y0 = 186, y1 = 24;
  const wl = Array.from({ length: 220 }, (_, i) => 400 + i * 10); // 400–2590 nm
  const ground = w => 0.32 + 0.18 * Math.exp(-sq((w - 900) / 500)) - 0.06 * Math.exp(-sq((w - 2350) / 220))
    - 0.28 * Math.exp(-sq((w - 1400) / 45)) - 0.3 * Math.exp(-sq((w - 1880) / 60)) - 0.05 * Math.exp(-sq((w - 1140) / 30));
  const ch4 = w => [2210, 2260, 2290, 2320, 2350, 2370].reduce((s, c, k) => s + (k % 2 ? 0.7 : 1) * Math.exp(-sq((w - c) / 9)), 0);
  const X = w => x0 + (w - 400) / (2590 - 400) * (x1 - x0);
  const Y = v => y0 - v / 0.55 * (y0 - y1);
  const path = f => wl.map((w, i) => `${i ? 'L' : 'M'}${X(w).toFixed(1)},${Y(Math.max(0, f(w))).toFixed(1)}`).join('');
  svg.innerHTML = `
    <rect x="${X(2150)}" y="${y1}" width="${X(2450) - X(2150)}" height="${y0 - y1}" fill="#ffe1c7" opacity=".55"/>
    <text x="${X(2300)}" y="${y1 - 4}" font-size="11" fill="#f0a35e" text-anchor="middle">methane window</text>
    <line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="#5d6f88"/>
    <text x="${x0}" y="${y0 + 18}" font-size="11" fill="#8d9db5">400 nm</text>
    <text x="${x1 - 50}" y="${y0 + 18}" font-size="11" fill="#8d9db5">2500 nm</text>
    <text x="${x0 + 110}" y="${y0 + 18}" font-size="11" fill="#8d9db5">wavelength →</text>
    <text x="14" y="${(y0 + y1) / 2}" font-size="11" fill="#8d9db5" text-anchor="middle" transform="rotate(-90 14 ${(y0 + y1) / 2})">brightness</text>
    <path id="base-line" d="${path(ground)}" fill="none" stroke="#5d6f88" stroke-width="2" stroke-dasharray="4 3"/>
    <path id="gas-line" d="${path(ground)}" fill="none" stroke="#6fd3c6" stroke-width="2.4"/>
    <text x="${X(1400) - 30}" y="${Y(0.04) - 6}" font-size="10" fill="#8d9db5">water vapour</text>`;
  const draw = () => {
    const a = +slider.value / 100;
    $('gas-line').setAttribute('d', path(w => ground(w) * (1 - 0.22 * a * ch4(w) / 1.0)));
    $('gas-line').setAttribute('stroke', a ? '#f0a35e' : '#6fd3c6');
    out.textContent = a === 0 ? 'none' : a < 0.3 ? 'a little (weak leak)' : a < 0.7 ? 'moderate' : 'a lot (strong plume)';
  };
  slider.addEventListener('input', draw); draw();
}

/* ---- Step 4: find the faint moustache (minimal flat portraits) ---- */
function faces() {
  const svg = $('faces'), out = $('faces-out');
  if (!svg) return;
  const target = 4;
  // Simple flat portraits. Portrait 5 carries a faint moustache: the "weak signal".
  const P = [
    { skin: '#f1d3bb', shade: '#dcb498', hair: '#4a3426', bg: '#e3eef4', shirt: '#5b7f93', style: 'side' },
    { skin: '#d9a77f', shade: '#c08c64', hair: '#211a17', bg: '#eef0e2', shirt: '#7f9466', style: 'long' },
    { skin: '#b57a52', shade: '#9a6542', hair: '#1d1714', bg: '#f6e9df', shirt: '#c07a4c', style: 'curly' },
    { skin: '#ecc8a6', shade: '#d6ac87', hair: '#8a6240', bg: '#e6e9f4', shirt: '#6577a6', style: 'bun' },
    { skin: '#a56e4b', shade: '#8c5a3a', hair: '#1a1512', bg: '#e2f1ef', shirt: '#3f8a84', style: 'short' },
    { skin: '#f4dcc8', shade: '#e2c0a6', hair: '#b07c4e', bg: '#f1e6f0', shirt: '#93719a', style: 'buzz' },
  ];
  const hairBack = (cx, p) => p.style === 'long'
    ? `<path d="M${cx - 14.5} 50 C${cx - 16} 32 ${cx + 16} 32 ${cx + 14.5} 50 L${cx + 15.5} 75 C${cx + 11} 77 ${cx + 7} 74 ${cx + 6.5} 68 L${cx - 6.5} 68 C${cx - 7} 74 ${cx - 11} 77 ${cx - 15.5} 75Z" fill="${p.hair}"/>`
    : p.style === 'bun' ? `<circle cx="${cx}" cy="31.5" r="6" fill="${p.hair}"/>` : '';
  const hairFront = (cx, p) => ({
    side: `<path d="M${cx - 13.2} 52 C${cx - 15} 35 ${cx + 1} 30 ${cx + 9} 33.5 C${cx + 14} 36 ${cx + 14.5} 44 ${cx + 13.2} 51 C${cx + 12} 45 ${cx + 9} 41.5 ${cx + 5} 40.5 C${cx - 2} 44 ${cx - 9} 42.5 ${cx - 13.2} 52Z" fill="${p.hair}"/>`,
    long: `<path d="M${cx - 12.8} 50 C${cx - 13} 31 ${cx + 13} 31 ${cx + 12.8} 50 C${cx + 7} 41 ${cx - 2} 40 ${cx - 12.8} 50Z" fill="${p.hair}"/>`,
    curly: [[-10, 43, 5], [-5, 38, 5.6], [1.5, 36.2, 5.8], [7.5, 38.2, 5.4], [11.2, 43.5, 4.4], [-12.2, 48, 3.6], [12.6, 48.5, 3.2]]
      .map(([dx, y, r]) => `<circle cx="${cx + dx}" cy="${y}" r="${r}" fill="${p.hair}"/>`).join(''),
    bun: `<path d="M${cx - 12.9} 49 C${cx - 13.5} 30.5 ${cx + 13.5} 30.5 ${cx + 12.9} 49 C${cx + 8} 42 ${cx - 8} 42 ${cx - 12.9} 49Z" fill="${p.hair}"/>`,
    short: `<path d="M${cx - 13} 49.5 C${cx - 14} 35.5 ${cx - 5} 32.5 ${cx + 1} 33 C${cx + 9} 33 ${cx + 14} 38 ${cx + 13} 49.5 C${cx + 11} 43.5 ${cx + 6} 40.5 ${cx} 41 C${cx - 6} 41 ${cx - 10.5} 44 ${cx - 13} 49.5Z" fill="${p.hair}"/>`,
    buzz: `<path d="M${cx - 12.6} 47.5 C${cx - 13} 31.5 ${cx + 13} 31.5 ${cx + 12.6} 47.5 C${cx + 7} 42 ${cx - 7} 42 ${cx - 12.6} 47.5Z" fill="${p.hair}" opacity=".9"/>`,
  })[p.style];
  svg.setAttribute('viewBox', '0 0 384 104');
  svg.innerHTML = '<defs>' + P.map((_, i) => `<clipPath id="pc${i}"><circle cx="${32 + i * 64}" cy="52" r="29"/></clipPath>`).join('') + '</defs>' +
    P.map((p, i) => {
      const cx = 32 + i * 64;
      return `<g class="portrait" data-i="${i}" tabindex="0" role="button" aria-label="Portrait ${i + 1}">
      <circle cx="${cx}" cy="52" r="29" fill="${p.bg}"/>
      <g clip-path="url(#pc${i})">
        ${hairBack(cx, p)}
        <path d="M${cx - 30} 92 C${cx - 28} 76 ${cx - 15} 71 ${cx} 71 C${cx + 15} 71 ${cx + 28} 76 ${cx + 30} 92Z" fill="${p.shirt}"/>
        <path d="M${cx - 5} 62 h10 v9 c0 3-10 3-10 0Z" fill="${p.shade}"/>
        <ellipse cx="${cx - 12.6}" cy="53" rx="2.6" ry="3.6" fill="${p.shade}"/><ellipse cx="${cx + 12.6}" cy="53" rx="2.6" ry="3.6" fill="${p.shade}"/>
        <ellipse cx="${cx}" cy="51" rx="12.6" ry="15" fill="${p.skin}"/>
        ${hairFront(cx, p)}
        <path d="M${cx - 7.6} 47.6 Q${cx - 5.2} 46.4 ${cx - 2.9} 47.4 M${cx + 2.9} 47.4 Q${cx + 5.2} 46.4 ${cx + 7.6} 47.6" stroke="${p.hair}" stroke-width="1.25" fill="none" stroke-linecap="round" opacity=".85"/>
        <circle cx="${cx - 5.2}" cy="51.6" r="1.35" fill="#2b2421"/><circle cx="${cx + 5.2}" cy="51.6" r="1.35" fill="#2b2421"/>
        <path d="M${cx + .2} 53.6 Q${cx + 1.6} 56.6 ${cx - .3} 57.2" stroke="${p.shade}" stroke-width="1.1" fill="none" stroke-linecap="round"/>
        ${i === target ? `<path d="M${cx - 5.2} 59.2 Q${cx - 2.6} 57.9 ${cx} 58.9 Q${cx + 2.6} 57.9 ${cx + 5.2} 59.2 Q${cx + 2.6} 60.3 ${cx} 59.7 Q${cx - 2.6} 60.3 ${cx - 5.2} 59.2Z" fill="${p.hair}" opacity=".26"/>` : ''}
        <path d="M${cx - 3.2} 61 Q${cx} 62.8 ${cx + 3.2} 61" stroke="#7d4a39" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      </g>
      <circle class="ring" cx="${cx}" cy="52" r="30.5"/>
      <text class="num" x="${cx}" y="100" text-anchor="middle">${i + 1}</text>
    </g>`;
    }).join('');
  const pick = g => {
    const i = +g.dataset.i;
    svg.querySelectorAll('.portrait').forEach(x => x.classList.remove('picked-ok', 'picked-no'));
    g.classList.add(i === target ? 'picked-ok' : 'picked-no');
    out.textContent = i === target
      ? 'Correct: portrait 5. You compared it with the others and spotted the extra shape. That is what a matched filter does.'
      : 'Not that one. Compare each face with the typical face and look for a faint, moustache-shaped difference.';
  };
  svg.addEventListener('click', e => { const g = e.target.closest('.portrait'); if (g) pick(g); });
  svg.addEventListener('keydown', e => { const g = e.target.closest('.portrait'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g); } });
}
function toy() {
  const svg = $('toy'); if (!svg) return;
  const t = $('t-slider'), s = $('s-slider');
  const W = 640, H = 240, x0 = 20, x1 = 620, yb = 200, top = 20, lo = -4, hi = 8;
  const X = v => x0 + (v - lo) / (hi - lo) * (x1 - x0);
  const pdf = (v, m) => Math.exp(-0.5 * (v - m) ** 2) / Math.sqrt(2 * Math.PI);
  const Y = p => yb - p / 0.42 * (yb - top);
  const erf = x => { const s = Math.sign(x), a = Math.abs(x), k = 1 / (1 + 0.3275911 * a); return s * (1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-a * a)); };
  const tail = (thr, m) => 0.5 * (1 - erf((thr - m) / Math.SQRT2));
  const curve = (m, from = lo) => { let d = `M${X(from)},${yb}`; for (let v = from; v <= hi; v += 0.05) d += `L${X(v).toFixed(1)},${Y(pdf(v, m)).toFixed(1)}`; return d + `L${X(hi)},${yb}Z`; };
  const draw = () => {
    const thr = +t.value, m = +s.value;
    const hit = tail(thr, m), fa = tail(thr, 0);
    svg.innerHTML = `
      <path d="${curve(0)}" fill="#c9d6dc" opacity=".8"/>
      <path d="${curve(m)}" fill="#f0a35e" opacity=".45"/>
      <path d="${curve(0, thr)}" fill="#f0a35e" opacity=".55"/>
      <line x1="${X(thr)}" y1="${top - 6}" x2="${X(thr)}" y2="${yb}" stroke="#f3e9d3" stroke-width="2.5"/>
      <text x="${X(thr) + 6}" y="${top + 6}" font-size="11" fill="#f3e9d3">alarm above here</text>
      <line x1="${x0}" y1="${yb}" x2="${x1}" y2="${yb}" stroke="#5d6f88"/>
      <text x="${X(0)}" y="${yb + 22}" font-size="11" fill="#8d9db5" text-anchor="middle">clean ground</text>
      <text x="${X(m)}" y="${yb + 36}" font-size="11" fill="#f0a35e" text-anchor="middle">with methane</text>
      <text x="${x1 - 90}" y="${yb + 22}" font-size="11" fill="#8d9db5">score →</text>`;
    $('m-hit').textContent = `${(hit * 100).toFixed(hit > 0.995 ? 1 : 0)}%`;
    $('m-fa').textContent = fa < 0.001 ? `${(fa * 100).toFixed(2)}%` : `${(fa * 100).toFixed(1)}%`;
    $('t-out').textContent = thr.toFixed(1);
    $('s-out').textContent = m < 0.5 ? 'very weak' : m < 1.5 ? 'weak' : m < 3 ? 'moderate' : 'strong';
  };
  t.addEventListener('input', draw); s.addEventListener('input', draw); draw();
}

/* ---- Quiz ---- */
function quiz() {
  const form = $('quiz'); if (!form) return;
  const Q = [
    ['Why can a satellite detect methane at all?', ['Methane glows in the dark', 'Methane absorbs sunlight at specific infrared wavelengths', 'Methane is a different colour from air'], 1,
      'Right: the gas removes a little light at its own wavelengths, leaving dips in the spectrum.'],
    ['Why plant fake methane in real data?', ['To make the maps look better', 'Because the true strength of a real leak is unknown, so a known signal lets you check the detector', 'To train a neural network'], 1,
      'Exactly: a known signal is the only way to measure what a detector catches and misses.'],
    ['A detector catches more faint gas. Is it better?', ['Yes, always', 'Only if its false alarms stay the same or lower', 'Only if it is newer'], 1,
      'Yes: sensitivity bought with more false alarms is not an improvement. That was the key finding here.'],
  ];
  form.innerHTML = Q.map(([q, opts], i) => `<fieldset><legend><span class="qn">Question ${i + 1}</span>${q}</legend>${opts.map((o, k) => `<label><input type="radio" name="q${i}" value="${k}"><span>${o}</span></label>`).join('')}<p class="feedback" id="fb${i}" aria-live="polite"></p></fieldset>`).join('');
  const score = document.createElement('p'); score.className = 'quiz-score'; score.setAttribute('aria-live', 'polite'); form.after(score);
  const got = new Map();
  form.addEventListener('change', e => {
    const i = +e.target.name.slice(1), [, , ans, why] = Q[i], fb = $(`fb${i}`);
    const ok = +e.target.value === ans;
    e.target.closest('fieldset').querySelectorAll('label').forEach((l, k) => { l.classList.toggle('right', ok && k === ans); l.classList.toggle('wrong', !ok && k === +e.target.value); });
    fb.className = `feedback ${ok ? 'ok' : 'no'}`;
    fb.textContent = ok ? `Correct. ${(w => w[0].toUpperCase() + w.slice(1))(why.replace(/^(Right|Exactly|Yes): /, ''))}` : 'Not quite. Have another look at the steps above.';
    got.set(i, ok);
    if (got.size === Q.length) { const n = [...got.values()].filter(Boolean).length; score.textContent = `${n} of ${Q.length} correct${n === Q.length ? '. Nicely done.' : '. You can change an answer at any time.'}`; }
  });
}

function glossary() {
  const dl = $('glossary'); if (!dl) return;
  dl.innerHTML = Object.entries(GLOSSARY).sort(([a], [b]) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    .map(([k, v]) => `<dt>${k[0].toUpperCase() + k.slice(1)}</dt><dd>${v}</dd>`).join('');
}

spectrum(); faces(); toy(); quiz(); glossary();
