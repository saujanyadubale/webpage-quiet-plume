// Shared spectrum drawings for the Explore page: the measured shortwave-infrared
// spectrum (with water-vapour gaps marked) and the methane "fingerprint", the share
// of light that still gets through an added plume. Pure functions returning SVG markup.

export const LO = 950, HI = 2520;

export function niceStep(x) {
  const p = 10 ** Math.floor(Math.log10(x)), f = x / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}

function line(wl, values, trans, X, Y, z0 = LO, z1 = Infinity) {
  let out = '', pen = false;
  for (let b = 0; b < wl.length; b++) {
    const v = values[b] == null ? NaN : values[b] * (trans ? trans[b] : 1);
    if (b && wl[b] - wl[b - 1] > 20) pen = false;
    if (!Number.isFinite(v) || wl[b] < z0 || wl[b] > z1) { pen = false; continue; }
    out += `${pen ? 'L' : 'M'}${X(wl[b]).toFixed(1)},${Y(v).toFixed(1)} `; pen = true;
  }
  return out;
}

// Full measured spectrum. trans (optional) draws the spectrum after an added absorption.
export function spectrumSVG(wl, values, trans = null) {
  const Wd = 720, Hd = 300, ml = 62, mr = 18, mt = 22, mb = 44, pw = Wd - ml - mr, ph = Hd - mt - mb;
  const fin = values.filter((v, b) => v != null && Number.isFinite(v) && wl[b] >= LO);
  const vmax = Math.max(...fin) * 1.08, step = niceStep(vmax / 4), ymax = Math.ceil(vmax / step) * step;
  const X = w => ml + (w - LO) / (HI - LO) * pw, Y = v => mt + ph - v / ymax * ph;
  let s = `<rect x="${X(2122)}" y="${mt}" width="${X(2488) - X(2122)}" height="${ph}" class="win"/>`;
  for (let b = 1; b < wl.length; b++) if (wl[b - 1] > LO && wl[b] - wl[b - 1] > 20) {
    const xa = X(wl[b - 1]), xb = X(wl[b]);
    s += `<rect x="${xa}" y="${mt}" width="${xb - xa}" height="${ph}" class="gap"/><text x="${(xa + xb) / 2}" y="${mt + 14}" class="gap-t" text-anchor="middle">water vapour</text><text x="${(xa + xb) / 2}" y="${mt + 27}" class="gap-t" text-anchor="middle">no data</text>`;
  }
  for (let v = 0; v <= ymax + 1e-9; v += step) s += `<line x1="${ml}" x2="${ml + pw}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${ml - 8}" y="${Y(v) + 4}" text-anchor="end" class="tk">${+v.toFixed(2)}</text>`;
  for (let w = 1000; w <= 2500; w += 250) s += `<line x1="${X(w)}" x2="${X(w)}" y1="${mt + ph}" y2="${mt + ph + 5}" class="ax"/><text x="${X(w)}" y="${mt + ph + 20}" text-anchor="middle" class="tk">${w}</text>`;
  s += `<line x1="${ml}" x2="${ml + pw}" y1="${mt + ph}" y2="${mt + ph}" class="ax"/>`;
  s += `<path d="${line(wl, values, null, X, Y)}" class="meas"/>`;
  if (trans) s += `<path d="${line(wl, values, trans, X, Y)}" class="inj"/>`;
  s += `<text x="${(X(2122) + X(2488)) / 2}" y="${mt - 7}" text-anchor="middle" class="win-t">methane window</text>`;
  s += `<text x="${ml + pw / 2}" y="${Hd - 6}" text-anchor="middle" class="al">Wavelength (nm)</text><text transform="translate(14 ${mt + ph / 2}) rotate(-90)" text-anchor="middle" class="al">Radiance (µW cm⁻² sr⁻¹ nm⁻¹)</text>`;
  return s;
}

// Share of light that still gets through the added methane, 2100–2500 nm.
export function fingerprintSVG(wl, trans, dose) {
  const Wd = 360, Hd = 300, ml = 52, mr = 14, mt = 22, mb = 44, pw = Wd - ml - mr, ph = Hd - mt - mb, z0 = 2100, z1 = 2500;
  const idx = []; for (let b = 0; b < wl.length; b++) if (wl[b] >= z0 && wl[b] <= z1) idx.push(b);
  const low = Math.min(...idx.map(b => 100 * trans[b]));
  const span = Math.max(2, 100 - low), step = niceStep(span / 4), ymin = Math.max(0, 100 - Math.ceil(span * 1.15 / step) * step);
  const X = w => ml + (w - z0) / (z1 - z0) * pw, Y = v => mt + ph - (v - ymin) / (100 - ymin) * ph;
  let s = '';
  for (let v = 100; v >= ymin - 1e-9; v -= step) s += `<line x1="${ml}" x2="${ml + pw}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${ml - 7}" y="${Y(v) + 4}" text-anchor="end" class="tk">${+v.toFixed(1)}%</text>`;
  for (let w = 2100; w <= 2500; w += 100) s += `<line x1="${X(w)}" x2="${X(w)}" y1="${mt + ph}" y2="${mt + ph + 5}" class="ax"/><text x="${X(w)}" y="${mt + ph + 20}" text-anchor="middle" class="tk">${w}</text>`;
  s += `<line x1="${ml}" x2="${ml + pw}" y1="${mt + ph}" y2="${mt + ph}" class="ax"/>`;
  let path = ''; idx.forEach((b, k) => { path += `${k ? 'L' : 'M'}${X(wl[b]).toFixed(1)},${Y(100 * trans[b]).toFixed(1)} `; });
  if (dose > 0) s += `<path d="M${X(wl[idx[0]])},${Y(100)} ${path.replace(/^M/, 'L')}L${X(wl[idx.at(-1)])},${Y(100)}Z" class="lost"/>`;
  s += `<path d="${path}" class="inj"/>`;
  s += `<text x="${ml + pw / 2}" y="${Hd - 6}" text-anchor="middle" class="al">Wavelength (nm)</text><text x="${ml}" y="${mt - 8}" class="zt">Light that gets through the plume</text>`;
  if (!dose) s += `<text x="${ml + pw / 2}" y="${Y(100) + 20}" text-anchor="middle" class="tk">add methane to see its fingerprint</text>`;
  return s;
}

// Map a Leaflet click to a cell of a scene's Web Mercator overlay grid.
const R = 6378137, merc = (lat, lon) => [R * lon * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
export function overlayCell(bounds, grid, latlng) {
  const [x0, y0] = merc(bounds[0][0], bounds[0][1]), [x1, y1] = merc(bounds[1][0], bounds[1][1]), [mx, my] = merc(latlng.lat, latlng.lng);
  const [gh, gw] = grid, gx = Math.floor((mx - x0) / (x1 - x0) * gw), gy = Math.floor((y1 - my) / (y1 - y0) * gh);
  return gx < 0 || gy < 0 || gx >= gw || gy >= gh ? -1 : gy * gw + gx;
}
