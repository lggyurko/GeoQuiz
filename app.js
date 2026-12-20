(() => {
'use strict';
const { countries: ALL, similarFlags } = window.GEO_DATA;
const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
const CATS = [
  { id: 'c2cap',  t: 'Country → capital', d: 'Name the capital' },
  { id: 'cap2c',  t: 'Capital → country', d: 'Which country has this capital?' },
  { id: 'c2flag', t: 'Country → flag',    d: 'Pick the right flag' },
  { id: 'flag2c', t: 'Flag → country',    d: 'Whose flag is this?' },
  { id: 'mix',    t: 'All types mixed',   d: 'Every question type in one round' },
];
const SINGLE = ['c2cap', 'cap2c', 'c2flag', 'flag2c'];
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
const render = (...nodes) => { app.replaceChildren(...nodes); window.scrollTo(0, 0); };
const pool = () => settings.scope === 'Global' ? ALL : ALL.filter(c => c.r === settings.scope);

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
  const flagMode = cat === 'c2flag' || cat === 'flag2c';
  const opts = shuffle([country, ...distractors(country, pool(), flagMode)]);
  return { cat, country, opts };
}
function makeRound(cat) {
  const picks = shuffle(pool()).slice(0, Math.min(settings.len, pool().length));
  return picks.map((c, i) => makeQuestion(cat === 'mix' ? SINGLE[Math.floor(Math.random() * 4)] : cat, c));
}

// ---------- screens ----------
function menu() {
  const chip = (label, pressed, fn) => h('button', { class: 'chip', 'aria-pressed': String(pressed), onclick: fn }, label);
  const set = (k, v) => { settings[k] = v; store.set('geo.settings', settings); menu(); };
  const n = pool().length;
  const catBtns = CATS.map(cat => {
    const b = store.get(bestKey(cat.id), null);
    return h('button', { class: 'cat', onclick: () => start(cat.id) },
      h('div', {}, h('b', {}, cat.t), h('small', {}, cat.d)),
      b ? h('span', { class: 'best' }, `Best ${b.s}/${b.n}`) : null);
  });
  render(
    h('h1', {}, 'Geo Quiz'),
    h('p', { class: 'sub' }, 'Countries, capitals and flags. Works offline.'),
    h('h2', {}, `Region · ${n} countries`),
    h('div', { class: 'chips' }, ['Global', ...CONTINENTS].map(s => chip(s === 'Global' ? 'Global mix' : s, settings.scope === s, () => set('scope', s)))),
    h('h2', {}, 'Choices'),
    h('div', { class: 'chips' },
      chip('Easy: random', !settings.hard, () => set('hard', false)),
      chip('Hard: look-alikes', settings.hard, () => set('hard', true))),
    h('h2', {}, 'Questions per round'),
    h('div', { class: 'chips' }, [10, 20, 40].map(l => chip(String(l), settings.len === l, () => set('len', l)))),
    h('h2', {}, 'Start a round'),
    h('div', { class: 'cats' }, catBtns));
}

function start(cat) {
  const round = makeRound(cat);
  quiz({ cat, round, i: 0, score: 0, missed: [] });
}

function label(q) {
  return { c2cap: 'Capital of', cap2c: 'Which country has this capital?', c2flag: 'Which flag belongs to', flag2c: 'Which country has this flag?' }[q.cat];
}
const capText = c => c.cap[0];

function quiz(st) {
  const q = st.round[st.i];
  const c = q.country;
  const flagOpts = q.cat === 'c2flag';
  const optText = o => ({ c2cap: capText(o), cap2c: o.n, flag2c: o.n }[q.cat]);
  let answered = false;

  const head = q.cat === 'c2cap' || q.cat === 'c2flag' ? h('div', { class: 'big' }, c.n)
    : q.cat === 'cap2c' ? h('div', { class: 'big' }, capText(c))
    : flagImg(c, 'Flag to identify');
  const fb = h('div', { class: 'fb' });
  const buttons = q.opts.map((o, idx) => {
    const b = flagOpts
      ? h('button', { class: 'opt fl', 'aria-label': `Flag option ${idx + 1}` }, flagImg(o))
      : h('button', { class: 'opt' }, optText(o));
    b.addEventListener('click', () => {
      if (answered) return; answered = true;
      const right = o.c === c.c;
      if (right) st.score++; else st.missed.push(c);
      buttons.forEach((bb, j) => {
        bb.disabled = true;
        if (q.opts[j].c === c.c) bb.classList.add('ok');
        else if (j === idx) bb.classList.add('bad'); else bb.classList.add('dim');
      });
      const caps = c.cap.length > 1 ? `${c.n} has three capitals: ${c.cap.join(', ')}.` : `${c.n} · capital ${c.cap[0]}`;
      fb.replaceChildren(
        h('div', { class: 'msg ' + (right ? 'ok' : 'bad') }, right ? 'Correct' : `Not quite: ${q.cat === 'c2cap' ? capText(c) : c.n}`),
        h('div', { class: 'note' }, caps));
      const last = st.i === st.round.length - 1;
      const next = h('button', { class: 'go', onclick: () => last ? results(st) : (st.i++, quiz(st)) }, last ? 'See results' : 'Next question');
      fb.append(next); next.focus({ preventScroll: true });
    });
    return b;
  });

  render(
    h('div', { class: 'top' }, h('button', { class: 'back', onclick: menu }, '‹ Menu'), h('span', {}, `${st.i + 1} / ${st.round.length} · ${st.score} correct`)),
    h('div', { class: 'bar' }, h('i', { style: `width:${(st.i / st.round.length) * 100}%` })),
    h('div', { class: 'q' }, h('div', { class: 'lbl' }, label(q)), head),
    h('div', { class: 'opts' + (flagOpts ? ' flags' : '') }, buttons),
    fb);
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
