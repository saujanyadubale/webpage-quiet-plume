// Shared page helpers: reading progress, plain-language glossary pop-ups,
// a guided "next page" path and a back-to-top button. No data or results change here.

const TOUR = [
  ['index.html', 'Home', 'The result in one sentence'],
  ['start-here.html', 'Start here', 'How sunlight reveals a gas leak'],
  ['mechanism.html', 'Why signals get lost', 'How a cleaning step erases faint gas'],
  ['benchmark.html', 'The benchmark', 'How the fair test was built'],
  ['method.html', 'Methods tested', 'Four ideas, one chosen before the final test'],
  ['research.html', 'Results and next steps', 'What worked, what failed, what is next'],
  ['maps.html', 'Explore and try it', 'Every scene on the map, then plant a leak yourself'],
  ['scenes.html', 'Scene explorer', 'Terrain, false alarms and real spectra'],
  ['methods-data.html', 'Methods and data', 'Sources and how to reproduce everything'],
  ['about.html', 'About', 'Who made this and why'],
];

export const GLOSSARY = {
  'matched filter': 'A detector that looks for one known pattern (here, methane’s absorption fingerprint) after learning what normal ground looks like in the same image.',
  'MAG1C': 'A matched-filter variant published by Foote et al. (2020). It scales for ground brightness, cleans its background in rounds and can push weak values to zero (“sparsity”).',
  'sparsity': 'The assumption that almost no pixel contains methane. It makes maps cleaner, but can also erase faint real signals.',
  'D50': 'The added methane strength at which a detector catches half of the planted signals. Lower is better.',
  'D90': 'The added strength at which a detector catches 90% of the planted signals.',
  'null alert': 'An alarm on a scene where no methane was added. In this study it counts as a false alarm.',
  'false alarm': 'The detector says “methane” where there is none, often because the ground itself looks a little like gas.',
  'threshold': 'The score above which the detector raises an alarm. Lower it and you catch more gas, but also more false alarms.',
  'covariance': 'A table of how different wavelengths rise and fall together across the image. It tells the filter which variations are just normal ground.',
  'spectrum': 'Brightness plotted against wavelength. Gases leave small dips at the wavelengths they absorb.',
  'radiance': 'The amount of light the satellite actually measured, before any processing.',
  'EMIT': 'NASA’s imaging spectrometer on the International Space Station. Each 60 m pixel records a full spectrum from visible to shortwave infrared.',
  'table units': 'The strength scale of the methane absorption library used here. It has not yet been converted to real concentrations (ppm·m).',
  'injection': 'Adding a known, controlled methane-like dip into real satellite data to test whether the detector finds it.',
  'quality mask': 'NASA’s flags for pixels that should not be trusted, such as clouds, their buffer zone and faulty detector readings.',
  'calibration': 'Here: choosing each detector’s alarm threshold on separate scenes, before any test result is seen.',
  'geographic group': 'Scenes from the same region. Test scenes come from groups never used to tune the detector.',
};

const $ = (s, el = document) => el.querySelector(s);
const page = (location.pathname.split('/').pop() || 'index.html');

function progressBar() {
  const bar = document.createElement('div');
  bar.className = 'read-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.prepend(bar);
  const update = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`;
  };
  addEventListener('scroll', update, { passive: true });
  update();
}

function glossaryTerms() {
  const main = $('main');
  if (!main || main.dataset.noGlossary !== undefined) return;
  const done = new Set();
  const keys = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`\\b(${keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})s?\\b`, 'i');
  const skip = 'a,button,h1,h2,h3,code,pre,svg,canvas,label,select,option,summary,dt,.term,.no-terms,script,style,figcaption,.limits,table,.hero-meta,.hero .eyebrow';
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (!n.parentElement || n.parentElement.closest(skip) || !n.nodeValue.trim())
      ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const m = node.nodeValue.match(pattern);
    if (!m) continue;
    const key = keys.find(k => k.toLowerCase() === m[1].toLowerCase());
    if (!key || done.has(key)) continue;
    done.add(key);
    const before = node.nodeValue.slice(0, m.index);
    const after = node.nodeValue.slice(m.index + m[0].length);
    const term = document.createElement('button');
    term.type = 'button';
    term.className = 'term';
    term.textContent = m[0];
    term.dataset.def = GLOSSARY[key];
    term.setAttribute('aria-label', `${m[0]}: ${GLOSSARY[key]}`);
    node.replaceWith(document.createTextNode(before), term, document.createTextNode(after));
  }
  const tip = document.createElement('div');
  tip.className = 'term-tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.append(tip);
  let current = null;
  const show = el => {
    current = el;
    tip.textContent = el.dataset.def;
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    const w = Math.min(320, innerWidth - 24);
    tip.style.width = `${w}px`;
    tip.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2))}px`;
    const below = r.bottom + 10 + tip.offsetHeight < innerHeight;
    tip.style.top = `${(below ? r.bottom + 10 : r.top - tip.offsetHeight - 10) + scrollY}px`;
  };
  const hide = () => { tip.hidden = true; current = null; };
  main.addEventListener('mouseover', e => { const t = e.target.closest('.term'); if (t) show(t); });
  main.addEventListener('mouseout', e => { if (e.target.closest('.term')) hide(); });
  main.addEventListener('focusin', e => { const t = e.target.closest('.term'); if (t) show(t); });
  main.addEventListener('focusout', e => { if (e.target.closest('.term')) hide(); });
  main.addEventListener('click', e => {
    const t = e.target.closest('.term');
    if (t) { e.preventDefault(); current === t ? hide() : show(t); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  addEventListener('scroll', () => current && show(current), { passive: true });
}

function tourPager() {
  const i = TOUR.findIndex(([f]) => f === page);
  const main = $('main');
  if (i < 0 || !main) return;
  const prev = TOUR[i - 1], next = TOUR[i + 1];
  const nav = document.createElement('nav');
  nav.className = 'tour';
  nav.setAttribute('aria-label', 'Guided tour');
  nav.innerHTML = `
    <p class="tour-step">Guided tour · page ${i + 1} of ${TOUR.length}</p>
    <div class="tour-dots" aria-hidden="true">${TOUR.map((_, k) => `<span class="${k === i ? 'on' : k < i ? 'seen' : ''}"></span>`).join('')}</div>
    <div class="tour-links">
      ${prev ? `<a class="tour-card prev" href="${prev[0]}"><small>← Previous</small><strong>${prev[1]}</strong><span>${prev[2]}</span></a>` : '<span></span>'}
      ${next ? `<a class="tour-card next" href="${next[0]}"><small>Next →</small><strong>${next[1]}</strong><span>${next[2]}</span></a>` : ''}
    </div>`;
  main.append(nav);
}

function backToTop() {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'to-top';
  b.setAttribute('aria-label', 'Back to top');
  b.textContent = '↑';
  b.hidden = true;
  b.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  document.body.append(b);
  addEventListener('scroll', () => { b.hidden = scrollY < 900; }, { passive: true });
}

function revealOnScroll() {
  const items = document.querySelectorAll('.reveal');
  if (!items.length || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach(el => el.classList.add('shown'));
    return;
  }
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('shown'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  items.forEach(el => io.observe(el));
}

progressBar();
glossaryTerms();
tourPager();
backToTop();
revealOnScroll();
