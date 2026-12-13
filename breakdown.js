// Research page: false alarms per test scene, from the post-hoc breakdown of the frozen results.
const NICE = { water_edge: 'water edge', mineral_rich: 'mineral-rich' };
const svg = document.getElementById('fa-breakdown');
if (svg) {
  const [data, scenes] = await Promise.all(['posthoc_false_alarm_breakdown.json', 'scenes.json'].map(f => fetch('assets/weak-signal/' + f).then(r => r.json())));
  const country = Object.fromEntries(scenes.map(s => [s.id, s.country.replace('United States of America', 'United States')]));
  const rows = data.scenes.filter(s => s.phase === 'test')
    .map(s => ({ ...s, mf: 1e4 * s.alerts_MF / s.pixels, sel: 1e4 * s.alerts_selected / s.pixels }))
    .sort((a, b) => b.sel - a.sel || b.mf - a.mf);
  const W = 720, ml = 196, mr = 84, mt = 30, rowH = 40, ph = rows.length * rowH, H = mt + ph + 44;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const max = Math.ceil(Math.max(...rows.map(r => Math.max(r.mf, r.sel))) / 5) * 5, X = v => ml + v / max * (W - ml - mr);
  let s = '';
  for (let v = 0; v <= max; v += 5) s += `<line x1="${X(v)}" x2="${X(v)}" y1="${mt - 6}" y2="${mt + ph}" class="gl"/><text x="${X(v)}" y="${mt + ph + 18}" text-anchor="middle" class="tk">${v}</text>`;
  rows.forEach((r, i) => {
    const y = mt + i * rowH;
    const name = `${country[r.scene_id] || r.geographic_group} · ${NICE[r.surface] || r.surface}`;
    s += `<text x="${ml - 12}" y="${y + 20}" text-anchor="end" class="al">${name}</text>`;
    s += `<rect x="${ml}" y="${y + 6}" width="${Math.max(0, X(r.mf) - ml)}" height="11" rx="2" class="bar-mf"/>`;
    s += `<rect x="${ml}" y="${y + 19}" width="${Math.max(0, X(r.sel) - ml)}" height="11" rx="2" class="bar-sel"/>`;
    if (!r.alerts_MF && !r.alerts_selected) s += `<text x="${X(1) + 8}" y="${y + 22}" class="tk">no false alarms</text>`;
    else s += `<text x="${X(Math.max(r.mf, r.sel)) + 6}" y="${y + 22}" class="tk">${r.alerts_MF} → ${r.alerts_selected}</text>`;
  });
  s += `<line x1="${X(1)}" x2="${X(1)}" y1="${mt - 10}" y2="${mt + ph}" class="budget"/><text x="${X(1) + 4}" y="${mt - 14}" class="win-t">budget</text>`;
  s += `<text x="${ml + (W - ml - mr) / 2}" y="${H - 4}" text-anchor="middle" class="al">False alarms per 10,000 clean pixels</text>`;
  s += `<g transform="translate(${W - 300} ${mt - 22})"><rect width="12" height="9" rx="2" class="bar-mf"/><text x="18" y="9" class="tk">Standard matched filter</text><rect x="168" width="12" height="9" rx="2" class="bar-sel"/><text x="186" y="9" class="tk">Selected method</text></g>`;
  svg.innerHTML = s;
}
