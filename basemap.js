// Explore, parts 1 and 2: each corrected EMIT crop on an ordinary street or
// satellite map, with the cells removed by NASA's quality mask in their real place.
// Clicking the map shows the spectrum EMIT measured nearest to that spot.
// Overlays were resampled onto a Web Mercator grid (nearest neighbour) from the
// official-GLT UTM maps; see assets/geometry/*.overlay.json for bounds and checks.
import { fetchJSON, fetchArray, loadImage } from './data-loader.js';
import { spectrumSVG, overlayCell } from './spectrum-chart.js';

const $ = id => document.getElementById(id);
const base = 'assets/geometry/';
const fmt = n => n.toLocaleString('en-GB');
const pct = x => `${Math.round(x * 100)}%`;
const STEP = 8; // benchmark spectra are stored on an eight-pixel grid

if (typeof L === 'undefined') {
  $('base-map').innerHTML = '<p class="map-offline">The map library could not load. Reload the page to try again.</p>';
  throw new Error('Leaflet unavailable');
}

const layersBase = {
  satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community' }),
  street: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }),
};
const map = L.map('base-map', { zoomSnap: 0.25, scrollWheelZoom: false, attributionControl: true });
let basemap = layersBase.satellite.addTo(map);
L.control.scale({ imperial: false }).addTo(map);
map.on('focus', () => map.scrollWheelZoom.enable());
map.on('blur', () => map.scrollWheelZoom.disable());

let scenes = [], scene = null, imageLayer = null, maskLayer = null, outline = null, info = null;
let lookup = null, spectra = null, oidx = null, usable = null, marker = null, token = 0;
let alertLayer = null, alertMasks = {}, alertDots = null;

// Null-scene alerts at the frozen thresholds, drawn through the overlay grid onto the map.
async function loadAlerts(sc) {
  const out = {};
  for (const [name, path] of Object.entries(sc.alerts || {})) {
    const img = await loadImage('assets/weak-signal/' + path);
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const a = x.getImageData(0, 0, img.width, img.height).data, m = new Uint8Array(img.width * img.height);
    let n = 0; for (let i = 0; i < m.length; i++) if (a[i * 4 + 3] > 0) { m[i] = 1; n++; }
    out[name] = { mask: m, width: img.width, count: n };
  }
  return out;
}

function drawAlerts() {
  const pick = document.querySelector('input[name=bm-alerts]:checked')?.value;
  if (alertLayer) { map.removeLayer(alertLayer); alertLayer = null; }
  if (alertDots) { map.removeLayer(alertDots); alertDots = null; }
  const a = pick && alertMasks[pick];
  if (!a) { $('bm-alert-note').textContent = ''; return; }
  const [gh, gw] = info.grid, w = lookup.native_index[0].length, cv = document.createElement('canvas');
  cv.width = gw; cv.height = gh; const cx = cv.getContext('2d'), im = cx.createImageData(gw, gh), px = im.data;
  for (let k = 0; k < gh * gw; k++) {
    const cell = oidx[k]; if (cell < 0) continue;
    const n = lookup.native_index[Math.floor(cell / w)][cell % w];
    if (n < 0 || !a.mask[Math.floor(n / 128) * a.width + n % 128]) continue;
    px[k * 4] = 255; px[k * 4 + 1] = 61; px[k * 4 + 2] = 154; px[k * 4 + 3] = 255;
  }
  cx.putImageData(im, 0, 0);
  alertLayer = L.imageOverlay(cv.toDataURL(), info.bounds, { className: 'qp-pixelated', interactive: false }).addTo(map);
  // single 60 m pixels are hard to see at scene scale, so each alarm also gets a ring
  const ring = [], seen = new Set(), idx = lookup.native_index;
  for (let y = 0; y < idx.length; y++) for (let x = 0; x < w; x++) {
    const n = idx[y][x];
    if (n < 0 || seen.has(n) || !a.mask[Math.floor(n / 128) * a.width + n % 128]) continue;
    seen.add(n);
    ring.push(L.circleMarker([lookup.latitude_deg[y][x], lookup.longitude_deg[y][x]], { radius: 4, color: '#ff3d9a', weight: 1.5, fillColor: '#ff3d9a', fillOpacity: .35, interactive: false }));
  }
  alertDots = L.layerGroup(ring).addTo(map);
  outline && map.hasLayer(outline) && outline._path && outline.bringToFront();
  $('bm-alert-note').textContent = a.count ? `${a.count.toLocaleString('en-GB')} false alarms in this crop at the frozen threshold. This scene had no methane added, so every pink pixel is a false alarm.` : 'No false alarms in this crop at the frozen threshold.';
}

function setVisible(layer, on) {
  if (!layer) return;
  if (on && !map.hasLayer(layer)) layer.addTo(map);
  if (!on && map.hasLayer(layer)) map.removeLayer(layer);
}

function applyToggles() {
  setVisible(imageLayer, $('bm-image').checked);
  setVisible(maskLayer, $('bm-mask').checked);
  setVisible(outline, $('bm-outline').checked);
  const o = +$('bm-opacity').value / 100;
  imageLayer?.setOpacity(o);
  maskLayer?.setOpacity(Math.min(0.85, 0.25 + o * 0.6));
  $('bm-opacity-out').textContent = `${Math.round(o * 100)}%`;
  if (outline && map.hasLayer(outline) && outline._path) outline.bringToFront();
}

// Show the stored spectrum nearest to native pixel (row, col) of the crop.
function inspect(row, col, latlng, clickedUsable = true) {
  const rr = Math.min(spectra.valid.length - 1, Math.round(row / STEP)), cc = Math.min(spectra.valid[0].length - 1, Math.round(col / STEP));
  const nw = scene.native_window;
  if (!marker) marker = L.circleMarker(latlng, { radius: 6, color: '#102e3d', weight: 2, fillColor: '#ffd23f', fillOpacity: 1, interactive: false }).addTo(map);
  else marker.setLatLng(latlng);
  $('ex-where').textContent = `${latlng.lat.toFixed(4)}°, ${latlng.lng.toFixed(4)}° · native line ${nw[0] + row}, sample ${nw[1] + col}`;
  if (!spectra.valid[rr][cc]) {
    $('ex-spectrum').innerHTML = '';
    $('ex-note').textContent = 'The nearest stored spectrum here is flagged as invalid by the quality mask. Click another spot.';
    return;
  }
  $('ex-spectrum').innerHTML = spectrumSVG(spectra.wavelength_nm, spectra.radiance[rr][cc]);
  $('ex-note').textContent = (clickedUsable ? '' : 'The spot you clicked is masked, so the nearest usable stored spectrum is shown. ') +
    `Stored spectra sit on an every-${STEP}th-pixel grid; this one is from native line ${nw[0] + rr * STEP}, sample ${nw[1] + cc * STEP}.`;
}

function defaultPixel() {
  // the valid stored spectrum closest to the crop centre
  const H = spectra.valid.length, W = spectra.valid[0].length; let best = null, bd = Infinity;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (spectra.valid[r][c]) {
    const d = (r - H / 2) ** 2 + (c - W / 2) ** 2; if (d < bd) { bd = d; best = [r * STEP, c * STEP]; }
  }
  return best;
}

function latlngOfNative(n) {
  const idx = lookup.native_index;
  for (let y = 0; y < idx.length; y++) { const x = idx[y].indexOf(n); if (x >= 0) return L.latLng(lookup.latitude_deg[y][x], lookup.longitude_deg[y][x]); }
  return null;
}

async function load(index) {
  const mine = ++token;
  scene = scenes[index];
  $('ex-note').textContent = 'Loading this scene…'; $('ex-spectrum').innerHTML = ''; $('ex-where').textContent = '';
  const [inf, look, spec] = await Promise.all([
    fetchJSON(base + scene.id + '.overlay.json'), fetchJSON(base + scene.id + '.lookup.json.gz'), fetchJSON('assets/weak-signal/' + scene.spectra)]);
  const idx = await fetchArray(base + scene.id + '.overlay-index.bin.gz', Int32Array, inf.grid[0] * inf.grid[1] * 4);
  const img = await loadImage(base + scene.id + '.map.png');
  const alerts = await loadAlerts(scene);
  if (mine !== token) return;
  alertMasks = alerts; // a newer scene was chosen meanwhile
  info = inf; lookup = look; spectra = spec; oidx = idx;
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0); usable = cx.getImageData(0, 0, img.width, img.height).data;
  [imageLayer, maskLayer, outline].forEach(l => l && map.removeLayer(l));
  imageLayer = L.imageOverlay(base + scene.id + '.overlay.png', info.bounds, { className: 'qp-pixelated', alt: 'EMIT image of the scene' });
  maskLayer = L.imageOverlay(base + scene.id + '.qamask.png', info.bounds, { className: 'qp-pixelated', alt: 'Cells excluded by the quality mask' });
  outline = L.polygon(info.footprint, { color: '#ffffff', weight: 2, fill: false, dashArray: '6 5', interactive: false });
  map.fitBounds(info.bounds, { padding: [24, 24] }); // give the map a view before layers are drawn
  applyToggles();
  drawAlerts();
  const excluded = info.quality_excluded_cells, ok = info.usable_cells, total = info.crop_cells;
  $('bm-stats').innerHTML =
    `<strong>${scene.country}</strong> · ${scene.surface.replace('_', ' ')} · ${scene.role} scene. ` +
    `${pct(ok / total)} of the ${fmt(total)} cells in this crop are usable; ` +
    `${pct(excluded / total)} (${fmt(excluded)} cells) were removed by NASA quality flags.` +
    (ok / total < 0.5 ? ' Most of this crop is masked, so treat its results with extra caution.' : '');
  const [r, c] = defaultPixel() || [128, 64], ll = latlngOfNative(r * 128 + c);
  if (ll) inspect(r, c, ll); else $('ex-note').textContent = 'Click inside the dashed outline to see a spectrum.';
}

map.on('click', e => {
  if (!info) return;
  const k = overlayCell(info.bounds, info.grid, e.latlng), cell = k < 0 ? -1 : oidx[k];
  if (cell < 0) { $('ex-note').textContent = 'That spot is outside this crop. Click inside the dashed outline.'; return; }
  const w = lookup.native_index[0].length, y = Math.floor(cell / w), x = cell % w, n = lookup.native_index[y][x];
  inspect(Math.floor(n / 128), n % 128, e.latlng, usable[(y * w + x) * 4 + 3] > 0);
});

function zoomRegion() { if (info) map.setView(info.centre, 7); }
function zoomScene() { if (info) map.fitBounds(info.bounds, { padding: [24, 24] }); }
function setBasemap(kind) { map.removeLayer(basemap); basemap = layersBase[kind].addTo(map); basemap.bringToBack(); }

async function start() {
  scenes = await fetchJSON('assets/weak-signal/scenes.json');
  const select = $('geo-scene');
  select.innerHTML = scenes.map((s, i) => `<option value="${i}">${s.country} · ${s.surface.replace('_', ' ')} · ${s.role}</option>`).join('');
  select.addEventListener('change', () => load(+select.value).catch(showError));
  ['bm-image', 'bm-mask', 'bm-outline', 'bm-opacity'].forEach(id => $(id).addEventListener('input', applyToggles));
  document.querySelectorAll('input[name=bm-alerts]').forEach(r => r.addEventListener('change', drawAlerts));
  document.querySelectorAll('input[name=bm-base]').forEach(r => r.addEventListener('change', () => setBasemap(r.value)));
  $('bm-zoom-region').addEventListener('click', zoomRegion);
  $('bm-zoom-scene').addEventListener('click', zoomScene);
  await load(0);
}

function showError(e) { $('bm-stats').textContent = e.message; }

start().catch(showError);
