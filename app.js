(() => {
'use strict';
const { countries: ALL, similarFlags } = window.GEO_DATA;
const { shapes: SHAPES, maps: MAPS } = window.GEO_MAPS;
const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
const GROUPS = [
  { t: 'Capitals and flags', cats: [
    { id: 'c2cap',  t: 'Country → capital', d: 'Name the capital' },
    { id: 'cap2c',  t: 'Capital → country', d: 'Which country has this capital?' },
    { id: 'c2flag', t: 'Country → flag',    d: 'Pick the right flag' },
    { id: 'flag2c', t: 'Flag → country',    d: 'Whose flag is this?' },
    { id: 'mix',    t: 'All types mixed',   d: 'Capitals and flags in one round' } ] },
  { t: 'Maps', cats: [
    { id: 'findmap',    t: 'Find on the map',   d: 'Tap the country on a map with borders' },
    { id: 'name2shape', t: 'Name → shape',      d: 'Pick the right outline' },
    { id: 'shape2name', t: 'Shape → name',      d: 'Which country is this outline?' },
    { id: 'mapmix',     t: 'Maps mixed',        d: 'All three map types in one round' } ] },
  { t: 'Revision (no scoring)', cats: [
    { id: 'rv:c2flag', t: 'Country → flag',  rv: 1 }, { id: 'rv:flag2c', t: 'Flag → country',  rv: 1 },
    { id: 'rv:c2cap',  t: 'Country → capital', rv: 1 }, { id: 'rv:cap2c', t: 'Capital → country', rv: 1 },
    { id: 'rv:map',    t: 'Map with country names', rv: 1 } ] },
];
const SINGLE = ['c2cap', 'cap2c', 'c2flag', 'flag2c'], MAPK = ['findmap', 'name2shape', 'shape2name'];
const app = document.getElementById('app');
const byCode = Object.fromEntries(ALL.map(c => [c.c, c]));

// ---------- storage (guarded: may be unavailable) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const settings = Object.assign({ scope: 'Global', hard: false, len: 10 }, store.get('geo.settings', {}));
const bestKey = cat => `geo.best.${cat}.${settings.scope}.${settings.hard ? 'h' : 'e'}.${settings.len}`;

// ---------- helpers ----------
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
const flagImg = (c, alt = '') => h('img', { src: `flags/${c.c}.svg`, alt, decoding: 'async' });
const shapeEl = (c, cls = 'shp') => { const s = h('span', { class: cls }); s.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SHAPES[c.c]}"/></svg>`; return s; };
const render = (...nodes) => { app.replaceChildren(...nodes); window.scrollTo(0, 0); };
const scopePool = () => settings.scope === 'Global' ? ALL : ALL.filter(c => c.r === settings.scope);

// Which countries can be asked for a question type, given scope and difficulty.
function askable(t) {
  const p = scopePool();
  if (t === 'findmap') {
    const have = new Set(MAPS[settings.scope].paths.map(x => x[0]));
    const min = settings.hard ? 0 : settings.scope === 'Global' ? 50000 : 10000;
    return p.filter(c => have.has(c.c) && c.a >= min);
  }
  if (t === 'name2shape' || t === 'shape2name') return p.filter(c => SHAPES[c.c] && c.a >= (settings.hard ? 1000 : 10000));
  return p;
}
const shapePool = () => scopePool().filter(c => SHAPES[c.c] && c.a >= 1000);

// ---------- question generation ----------
function distractors(correct, candidates, flagMode) {
  const ok = candidates.filter(x => x.c !== correct.c && !x.cap.some(p => correct.cap.includes(p)));
  let ordered;
  if (settings.hard) {
    const sim = flagMode ? new Set(similarFlags.filter(g => g.includes(correct.c)).flat()) : new Set();
    const near = ok.filter(x => sim.has(x.c));
    const region = ok.filter(x => !sim.has(x.c) && x.s === correct.s);
    const rest = ok.filter(x => !sim.has(x.c) && x.s !== correct.s);
    ordered = [...shuffle(near), ...shuffle(region), ...shuffle(rest)];
  } else ordered = shuffle(ok);
  return ordered.slice(0, 3);
}
function makeQuestion(cat, country) {
  if (cat === 'findmap') return { cat, country, opts: [] };
  const shapeMode = cat === 'name2shape' || cat === 'shape2name';
  const flagMode = cat === 'c2flag' || cat === 'flag2c';
  const opts = shuffle([country, ...distractors(country, shapeMode ? shapePool() : scopePool(), flagMode)]);
  return { cat, country, opts };
}
function makeRound(cat) {
  const types = cat === 'mix' ? SINGLE : cat === 'mapmix' ? MAPK : [cat];
  const pools = Object.fromEntries(types.map(t => [t, shuffle(askable(t))]));
  const used = new Set(), round = [];
  const total = new Set(types.flatMap(t => pools[t].map(c => c.c))).size;
  while (round.length < Math.min(settings.len, total)) {
    const t = types[Math.floor(Math.random() * types.length)];
    const c = pools[t].find(x => !used.has(x.c));
    if (!c) { if (types.every(tt => !pools[tt].some(x => !used.has(x.c)))) break; continue; }
    used.add(c.c); round.push(makeQuestion(t, c));
  }
  return round;
}

// ---------- menu ----------
function menu() {
  const chip = (label, pressed, fn) => h('button', { class: 'chip', 'aria-pressed': String(pressed), onclick: fn }, label);
  const set = (k, v) => { settings[k] = v; store.set('geo.settings', settings); menu(); };
  const catBtn = cat => {
    const b = cat.rv ? null : store.get(bestKey(cat.id), null);
    const d = !cat.rv ? cat.d : cat.id === 'rv:map' ? 'Every country named; tap one for its flag and capital' : `All ${scopePool().length} pairs in a list`;
    return h('button', { class: 'cat', onclick: () => cat.rv ? revise(cat.id) : start(cat.id) },
      h('div', {}, h('b', {}, cat.t), h('small', {}, d)),
      b ? h('span', { class: 'best' }, `Best ${b.s}/${b.n}`) : null);
  };
  render(
    h('h1', {}, 'Geo Quiz'),
    h('p', { class: 'sub' }, 'Countries, capitals, flags and maps. Works offline.'),
    h('h2', {}, `Region · ${scopePool().length} countries`),
    h('div', { class: 'chips' }, ['Global', ...CONTINENTS].map(s => chip(s === 'Global' ? 'Global mix' : s, settings.scope === s, () => set('scope', s)))),
    h('h2', {}, 'Difficulty'),
    h('div', { class: 'chips' },
      chip('Easy', !settings.hard, () => set('hard', false)),
      chip('Hard', settings.hard, () => set('hard', true))),
    h('p', { class: 'sub small' }, settings.hard ? 'Look-alike choices, and small countries and islands included.' : 'Random choices, and only larger countries on maps.'),
    h('h2', {}, 'Questions per round'),
    h('div', { class: 'chips' }, [10, 20, 40].map(l => chip(String(l), settings.len === l, () => set('len', l)))),
    ...GROUPS.flatMap(g => [h('h2', {}, g.t), h('div', { class: 'cats' }, g.cats.map(catBtn))]));
}

function start(cat) {
  const round = makeRound(cat);
  if (!round.length) return menu();
  quiz({ cat, round, i: 0, score: 0, missed: [] });
}

const LABEL = { c2cap: 'Capital of', cap2c: 'Which country has this capital?', c2flag: 'Which flag belongs to', flag2c: 'Which country has this flag?',
  name2shape: 'Which outline is', shape2name: 'Which country has this outline?', findmap: 'Find on the map' };
const capText = c => c.cap[0];

function header(st) {
  return [h('div', { class: 'top' }, h('button', { class: 'back', onclick: menu }, '‹ Menu'), h('span', {}, `${st.i + 1} / ${st.round.length} · ${st.score} correct`)),
    h('div', { class: 'bar' }, h('i', { style: `width:${(st.i / st.round.length) * 100}%` }))];
}
function feedback(st, q, right, fb, wrongMsg) {
  const c = q.country;
  if (right) st.score++; else st.missed.push(c);
  const note = c.cap.length > 1 ? `${c.n} has three capitals: ${c.cap.join(', ')}.` : `${c.n} · capital ${c.cap[0]}`;
  const last = st.i === st.round.length - 1;
  const next = h('button', { class: 'go', onclick: () => last ? results(st) : (st.i++, quiz(st)) }, last ? 'See results' : 'Next question');
  fb.replaceChildren(h('div', { class: 'msg ' + (right ? 'ok' : 'bad') }, right ? 'Correct' : wrongMsg), h('div', { class: 'note' }, note), next);
  next.focus({ preventScroll: true });
}

// ---------- option-based questions ----------
function quiz(st) {
  const q = st.round[st.i];
  if (q.cat === 'findmap') return findQuiz(st);
  const c = q.country;
  const imgOpts = q.cat === 'c2flag' || q.cat === 'name2shape';
  const optText = o => (q.cat === 'c2cap' ? capText(o) : o.n);
  let answered = false;

  const head = { c2cap: () => h('div', { class: 'big' }, c.n), c2flag: () => h('div', { class: 'big' }, c.n), name2shape: () => h('div', { class: 'big' }, c.n),
    cap2c: () => h('div', { class: 'big' }, capText(c)), flag2c: () => flagImg(c, 'Flag to identify'),
    shape2name: () => shapeEl(c, 'shp head') }[q.cat]();
  const fb = h('div', { class: 'fb' });
  const buttons = q.opts.map((o, idx) => {
    const b = q.cat === 'c2flag' ? h('button', { class: 'opt fl', 'aria-label': `Flag option ${idx + 1}` }, flagImg(o))
      : q.cat === 'name2shape' ? h('button', { class: 'opt fl', 'aria-label': `Outline option ${idx + 1}` }, shapeEl(o))
      : h('button', { class: 'opt' }, optText(o));
    b.addEventListener('click', () => {
      if (answered) return; answered = true;
      const right = o.c === c.c;
      buttons.forEach((bb, j) => {
        bb.disabled = true;
        if (q.opts[j].c === c.c) bb.classList.add('ok'); else if (j === idx) bb.classList.add('bad'); else bb.classList.add('dim');
      });
      feedback(st, q, right, fb, imgOpts ? 'Not quite' : `Not quite: ${q.cat === 'c2cap' ? capText(c) : c.n}`);
    });
    return b;
  });
  render(...header(st),
    h('div', { class: 'q' }, h('div', { class: 'lbl' }, LABEL[q.cat]), head),
    h('div', { class: 'opts' + (imgOpts ? ' flags' : '') }, buttons), fb);
}

// ---------- find on the map ----------
function mapWidget(key, onPick, opts = {}) {
  const m = MAPS[key], NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'map'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Map');
  svg.style.aspectRatio = `${m.w} / ${m.h}`;
  svg.innerHTML = `<path class="ctx" d="${m.ctx}"/>` + m.paths.map(p => `<path class="cty" data-c="${p[0]}" d="${p[1]}"/>`).join('') + '<g class="labels"></g><g class="marks"></g>';
  const marks = svg.querySelector('.marks');
  const labels = [];
  if (opts.labels) {
    const g = svg.querySelector('.labels');
    for (const [c, x, y] of m.labels) {
      const el = document.createElementNS(NS, 'text'); el.setAttribute('class', 'lbl'); el.setAttribute('x', x); el.setAttribute('y', y);
      el.textContent = byCode[c].n; g.append(el); labels.push({ el, x, y, t: byCode[c].n, a: byCode[c].a });
    }
    labels.sort((p, q) => q.a - p.a);
  }
  // Greedy label placement: larger countries first, skip labels that would overlap or lie outside the view.
  function layout(u) {
    const fs = 11, pad = 2 * u, placed = [];
    for (const L of labels) {
      const w = L.t.length * fs * 0.56 * u, hh = fs * 1.15 * u;
      const cx = Math.min(Math.max(L.x, vb.x + w / 2), vb.x + vb.w - w / 2);  // keep the text inside the view
      const x0 = cx - w / 2, x1 = cx + w / 2, y0 = L.y - hh / 2, y1 = L.y + hh / 2;
      let show = L.x >= vb.x && L.x <= vb.x + vb.w && L.y >= vb.y && L.y <= vb.y + vb.h;
      if (show) for (const r of placed) if (x0 < r[2] + pad && x1 > r[0] - pad && y0 < r[3] + pad && y1 > r[1] - pad) { show = false; break; }
      if (show) placed.push([x0, y0, x1, y1]);
      L.el.style.display = show ? '' : 'none';
      if (show) { L.el.setAttribute('x', cx); L.el.setAttribute('font-size', fs * u); L.el.setAttribute('stroke-width', 3 * u); }
    }
  }
  let vb = { x: 0, y: 0, w: m.w, h: m.h }, locked = false;
  const minW = m.w / 14;
  const upp = () => vb.w / (svg.getBoundingClientRect().width || m.w);
  function apply() {
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    const u = upp();
    marks.querySelectorAll('circle').forEach(c => c.setAttribute('r', 13 * u));
    if (labels.length) layout(u);
  }
  function clamp() {
    vb.w = Math.min(m.w, Math.max(minW, vb.w)); vb.h = vb.w * m.h / m.w;
    vb.x = Math.min(m.w - vb.w, Math.max(0, vb.x)); vb.y = Math.min(m.h - vb.h, Math.max(0, vb.y));
  }
  function zoomAt(f, px, py) { const nw = vb.w / f, k = nw / vb.w; vb.x = px - (px - vb.x) * k; vb.y = py - (py - vb.y) * k; vb.w = nw; clamp(); apply(); }
  const toMap = (cx, cy) => { const r = svg.getBoundingClientRect(); return [vb.x + (cx - r.left) * vb.w / r.width, vb.y + (cy - r.top) * vb.h / r.height]; };
  function tap(cx, cy) {
    if (locked) return;
    const [mx, my] = toMap(cx, cy), tol = 11 * upp();
    let best = null, bd = tol * tol;
    for (const [c, x, y] of m.tiny) { const d = (x - mx) ** 2 + (y - my) ** 2; if (d < bd) { bd = d; best = c; } }
    if (!best) { const el = document.elementFromPoint && document.elementFromPoint(cx, cy); const p = el && el.closest && el.closest('[data-c]'); if (p) best = p.getAttribute('data-c'); }
    if (best) onPick(best);
  }
  const ptrs = new Map(); let moved = 0, t0 = 0;
  svg.addEventListener('pointerdown', e => { try { svg.setPointerCapture(e.pointerId); } catch {} ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 1) { moved = 0; t0 = Date.now(); } else moved = 99; });
  svg.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId), cur = [e.clientX, e.clientY];
    if (ptrs.size === 1) {
      const r = svg.getBoundingClientRect(), dx = cur[0] - prev[0], dy = cur[1] - prev[1];
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 8) { vb.x -= dx * vb.w / r.width; vb.y -= dy * vb.h / r.height; clamp(); apply(); }
    } else if (ptrs.size === 2) {
      const other = [...ptrs.entries()].find(([id]) => id !== e.pointerId)[1];
      const d0 = Math.hypot(prev[0] - other[0], prev[1] - other[1]), d1 = Math.hypot(cur[0] - other[0], cur[1] - other[1]);
      const mid = toMap((cur[0] + other[0]) / 2, (cur[1] + other[1]) / 2);
      if (d0 > 0) zoomAt(d1 / d0, mid[0], mid[1]);
    }
    ptrs.set(e.pointerId, cur);
  });
  const up = e => { const wasTap = ptrs.size === 1 && moved <= 8 && Date.now() - t0 < 600 && e.type === 'pointerup'; ptrs.delete(e.pointerId); if (wasTap) tap(e.clientX, e.clientY); };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', e => { e.preventDefault(); const p = toMap(e.clientX, e.clientY); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, p[0], p[1]); }, { passive: false });
  const zb = (txt, label, fn) => h('button', { class: 'zb', 'aria-label': label, onclick: fn }, txt);
  const ctr = () => [vb.x + vb.w / 2, vb.y + vb.h / 2];
  const wrap = h('div', { class: 'mapwrap' }, svg, h('div', { class: 'zoom' },
    zb('+', 'Zoom in', () => zoomAt(1.6, ...ctr())), zb('−', 'Zoom out', () => zoomAt(1 / 1.6, ...ctr())),
    zb('⤢', 'Reset view', () => { vb = { x: 0, y: 0, w: m.w, h: m.h }; apply(); })));
  apply();
  if (window.ResizeObserver) new ResizeObserver(apply).observe(svg); else requestAnimationFrame(apply);
  function select(c) {
    svg.querySelectorAll('.cty.sel').forEach(e => e.classList.remove('sel'));
    const el = svg.querySelector(`.cty[data-c="${c}"]`); if (el) { svg.insertBefore(el, svg.querySelector('.labels')); el.classList.add('sel'); }
  }
  function reveal(correct, picked) {
    locked = true;
    const front = c => { const el = svg.querySelector(`.cty[data-c="${c}"]`); if (el) svg.insertBefore(el, marks); return el; };
    if (picked && picked !== correct) { const e = front(picked); if (e) e.classList.add('bad'); }
    const el = front(correct); if (el) el.classList.add('ok');
    const t = m.tiny.find(x => x[0] === correct);
    if (t) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', t[1]); c.setAttribute('cy', t[2]); c.setAttribute('class', 'ring'); marks.append(c); }
    if (t || picked !== correct) {
      let cx, cy, w = m.w / 5;
      if (t) { cx = t[1]; cy = t[2]; }
      else { try { const b = el.getBBox(); cx = b.x + b.width / 2; cy = b.y + b.height / 2; w = Math.max(w, b.width * 2.2); } catch { return apply(); } }
      vb.w = w; vb.h = w * m.h / m.w; vb.x = cx - vb.w / 2; vb.y = cy - vb.h / 2; clamp(); apply();
    } else apply();
  }
  return { el: wrap, reveal, select };
}

function findQuiz(st) {
  const q = st.round[st.i], c = q.country;
  let answered = false;
  const fb = h('div', { class: 'fb' });
  const mw = mapWidget(settings.scope, picked => {
    if (answered) return; answered = true;
    const right = picked === c.c;
    mw.reveal(c.c, picked);
    feedback(st, q, right, fb, byCode[picked] ? `Not quite: that was ${byCode[picked].n}` : 'Not quite');
  });
  render(...header(st),
    h('div', { class: 'q slim' }, h('div', { class: 'lbl' }, LABEL.findmap), h('div', { class: 'big' }, c.n)),
    mw.el, h('p', { class: 'sub small hint' }, 'Tap a country. Pinch or drag to zoom and pan.'), fb);
}

// ---------- revision (lists and labelled maps) ----------
const REV = {
  'rv:c2flag': { t: 'Country → flag',    sort: c => c.n,      l: c => c.n,               r: c => flagImg(c, `Flag of ${c.n}`) },
  'rv:flag2c': { t: 'Flag → country',    sort: c => c.n,      l: c => flagImg(c, `Flag of ${c.n}`), r: c => c.n },
  'rv:c2cap':  { t: 'Country → capital', sort: c => c.n,      l: c => c.n,               r: c => c.cap.join(', ') },
  'rv:cap2c':  { t: 'Capital → country', sort: c => c.cap[0], l: c => c.cap.join(', '),  r: c => c.n },
};
const scopeName = () => settings.scope === 'Global' ? 'Global mix' : settings.scope;
let covered = false;
function revise(id) {
  if (id === 'rv:map') return reviseMap();
  const spec = REV[id];
  const sorted = scopePool().slice().sort((a, b) => spec.sort(a).localeCompare(spec.sort(b)));
  const ul = h('ul', { class: 'rv' + (covered ? ' covered' : '') });
  const fill = rows => {
    ul.replaceChildren(...rows.map(c => {
      const li = h('li', { tabindex: '0' }, h('div', { class: 'l' }, spec.l(c)), h('div', { class: 'r' }, spec.r(c)));
      const toggle = () => { if (ul.classList.contains('covered')) li.classList.toggle('open'); };
      li.addEventListener('click', toggle);
      li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      return li;
    }));
  };
  fill(sorted);
  const chip = h('button', { class: 'chip', 'aria-pressed': String(covered) }, 'Cover answers');
  chip.addEventListener('click', () => {
    covered = !covered; chip.setAttribute('aria-pressed', String(covered));
    ul.classList.toggle('covered', covered); ul.querySelectorAll('li.open').forEach(l => l.classList.remove('open'));
  });
  const shuf = h('button', { class: 'chip', onclick: () => { fill(shuffle(sorted)); window.scrollTo(0, 0); } }, 'Shuffle');
  const az = h('button', { class: 'chip', onclick: () => { fill(sorted); window.scrollTo(0, 0); } }, 'A–Z');
  render(h('div', { class: 'rvbar' },
      h('div', { class: 'top' }, h('button', { class: 'back', onclick: menu }, '‹ Menu'), h('span', {}, `${sorted.length} pairs`)),
      h('div', { class: 'rvtitle' }, h('b', {}, `${spec.t} · ${scopeName()}`)),
      h('div', { class: 'chips rvchips' }, shuf, az, chip)),
    ul);
}
function reviseMap() {
  const info = h('div', { class: 'info' }, h('span', { class: 'sub small' }, 'Tap a country for its flag and capital. Zoom in to see more names.'));
  const mw = mapWidget(settings.scope, c => {
    const co = byCode[c]; mw.select(c);
    info.replaceChildren(flagImg(co, `Flag of ${co.n}`), h('div', {}, h('b', {}, co.n), h('span', {}, `Capital: ${co.cap.join(', ')}`)));
  }, { labels: true });
  render(h('div', { class: 'top' }, h('button', { class: 'back', onclick: menu }, '‹ Menu'), h('span', {}, `Map · ${scopeName()}`)),
    mw.el, info);
}

function results(st) {
  const n = st.round.length, key = bestKey(st.cat), prev = store.get(key, null);
  const isBest = !prev || st.score / n > prev.s / prev.n;
  if (isBest) store.set(key, { s: st.score, n });
  const pct = st.score / n;
  const msg = pct === 1 ? 'Perfect round.' : pct >= .8 ? 'Strong result.' : pct >= .5 ? 'Solid. The misses are below.' : 'Plenty to learn. Try the misses again.';
  render(
    h('h1', {}, 'Round complete'),
    h('div', { class: 'score' }, `${st.score}/${n}`),
    h('p', { class: 'sub' }, msg + (isBest && st.score > 0 ? ' New best for these settings.' : '')),
    st.missed.length ? h('h2', {}, `Missed (${st.missed.length})`) : null,
    st.missed.length ? h('ul', { class: 'miss' }, st.missed.map(c =>
      h('li', {}, flagImg(c), h('div', {}, c.n, h('span', {}, `Capital: ${c.cap.join(', ')}`))))) : null,
    h('button', { class: 'go', onclick: () => start(st.cat) }, 'Play again'),
    h('button', { class: 'go alt', onclick: menu }, 'Back to menu'));
}

menu();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
