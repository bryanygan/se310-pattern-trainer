import './guide.css';
import { h } from '../ui/dom';
import { loadThemeChoice, resolveTheme, saveThemeChoice, toggledChoice, type ThemeChoice } from '../ui/theme';
import { CANVAS, CLASSES, EDGES, GUIDE_PATTERNS, LOOKALIKES, NOTE_PATTERN, type GuidePattern, type Pt } from './data';
import { answerText, boxesFor, classHeight, isAbstract, isStatic, memberText, rolesByClass, routeEdge, type Box } from './model';

type Mode = 'pattern' | 'all' | 'quiz';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

const NAMES = Object.fromEntries(CLASSES.map((c) => [c.id, c.name]));
const ROLES = rolesByClass(GUIDE_PATTERNS);
const BY_ID = Object.fromEntries(GUIDE_PATTERNS.map((p) => [p.id, p])) as Record<string, GuidePattern>;
const UI_FONT = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';

const state = { mode: 'pattern' as Mode, active: 'builder', selected: undefined as string | undefined, zoom: innerWidth < 700 ? 0.8 : 1, revealed: new Set<string>() };

/* ---------- theme (shared with the trainer) ---------- */
const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
let themeChoice: ThemeChoice = loadThemeChoice();
const themeBtn = $<HTMLButtonElement>('theme');
function applyTheme() {
  const t = resolveTheme(themeChoice, !!darkQuery?.matches);
  document.documentElement.dataset.theme = t;
  themeBtn.textContent = t === 'dark' ? '☀ Light' : '☾ Dark';
}
themeBtn.addEventListener('click', () => { themeChoice = toggledChoice(themeChoice, !!darkQuery?.matches); saveThemeChoice(themeChoice); applyTheme(); });
darkQuery?.addEventListener?.('change', () => { if (themeChoice === 'system') applyTheme(); });
applyTheme();

/* ---------- text measuring: widen a box when its text needs more room ---------- */
const ctx = document.createElement('canvas').getContext('2d');
const textWidth = (s: string, font: string) => { if (!ctx) return s.length * 7; ctx.font = font; return ctx.measureText(s).width; };
let boxes: Record<string, Box> = boxesFor(CLASSES);
function measure() {
  const widths: Record<string, number> = {};
  for (const c of CLASSES) {
    if (c.kind === 'note') continue;
    widths[c.id] = Math.ceil(Math.max(textWidth(c.name, `700 13px ${UI_FONT}`), ...c.members.map((m) => textWidth(memberText(m), `12px ${UI_FONT}`))) + 18);
  }
  boxes = boxesFor(CLASSES, widths);
}

/* ---------- diagram ---------- */
const inPattern = (id: string, p: string) => (ROLES[id] ?? []).some((r) => r.pattern === p) || NOTE_PATTERN[id] === p;
const angle = (a: Pt, b: Pt) => Math.atan2(b[1] - a[1], b[0] - a[0]);

function head(p: Pt, t: number, open: boolean): string {
  const len = open ? 10 : 12, half = open ? 5 : 7;
  const bx = p[0] - len * Math.cos(t), by = p[1] - len * Math.sin(t), nx = -Math.sin(t) * half, ny = Math.cos(t) * half;
  const pts = `${bx + nx},${by + ny} ${p[0]},${p[1]} ${bx - nx},${by - ny}`;
  return open ? `<polyline class="vee" points="${pts}"/>` : `<polygon class="head" points="${pts}"/>`;
}
function diamond(p: Pt, t: number): string {
  const s = 9, w = 5, cos = Math.cos(t), sin = Math.sin(t);
  const m = [p[0] + s * cos, p[1] + s * sin], e = [p[0] + 2 * s * cos, p[1] + 2 * s * sin];
  return `<polygon class="head" points="${p[0]},${p[1]} ${m[0] - sin * w},${m[1] + cos * w} ${e[0]},${e[1]} ${m[0] + sin * w},${m[1] - cos * w}"/>`;
}

function edgesSvg(): string {
  let out = '';
  for (const e of EDGES) {
    const pts = routeEdge(e, boxes), n = pts.length;
    const on = state.mode === 'pattern' && inPattern(e.from, state.active) && inPattern(e.to, state.active);
    const cls = ['edge', on ? 'on' : '', state.mode === 'pattern' && !on ? 'dim' : '', ['real', 'dep', 'link'].includes(e.kind) ? 'dash' : ''].join(' ');
    const t = angle(pts[n - 2], pts[n - 1]);
    let g = `<g class="${cls}"><path d="M${pts.map((p) => p.join(',')).join(' L')}"/>`;
    if (e.kind === 'inh' || e.kind === 'real') g += head(pts[n - 1], t, false);
    else if (e.kind !== 'link') g += head(pts[n - 1], t, true);
    if (e.kind === 'agg') g += diamond(pts[0], angle(pts[0], pts[1]));
    if (e.label) {
      let best = 0, len = 0;
      for (let i = 0; i < n - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (l > len) { len = l; best = i; } }
      const [a, b] = [pts[best], pts[best + 1]], vertical = a[0] === b[0];
      g += `<text x="${(a[0] + b[0]) / 2 + (vertical ? 6 : 0)}" y="${(a[1] + b[1]) / 2 - (vertical ? 0 : 6)}" text-anchor="${vertical ? 'start' : 'middle'}">${esc(e.label)}</text>`;
    }
    if (e.mult) {
      const p = pts[n - 1], dx = Math.cos(t), dy = Math.sin(t);
      g += `<text x="${p[0] - dx * 16 + (Math.abs(dy) > 0.5 ? 8 : 0)}" y="${p[1] - dy * 16 - (Math.abs(dx) > 0.5 ? 6 : 0)}" text-anchor="middle">${esc(e.mult)}</text>`;
    }
    out += `${g}</g>`;
  }
  return out;
}

function pillsFor(id: string): string[] {
  const roles = ROLES[id] ?? [];
  if (state.mode === 'pattern') return inPattern(id, state.active) ? roles.filter((r) => r.pattern === state.active).map((r) => r.role) : [];
  if (state.mode === 'all') return roles.length === 0 ? ['no pattern role'] : roles.length === 1 ? [roles[0].role] : roles.map((r) => `${BY_ID[r.pattern].name}: ${r.role}`);
  return state.revealed.has(id) ? roles.map((r) => `${BY_ID[r.pattern].name}: ${r.role}`) : [];
}

function classesSvg(): string {
  let out = '';
  for (const c of CLASSES) {
    const b = boxes[c.id], ht = classHeight(c);
    if (c.kind === 'note') {
      const dim = state.mode === 'pattern' && NOTE_PATTERN[c.id] !== state.active;
      out += `<g class="note${dim ? ' dim' : ''}"><path d="M${b.x},${b.y} h${b.w - 12} l12,12 v${ht - 12} h-${b.w} z"/>` +
        c.members.map((m, i) => `<text x="${b.x + 8}" y="${b.y + 18 + i * 14}" xml:space="preserve">${esc(m)}</text>`).join('') + '</g>';
      continue;
    }
    const on = state.mode === 'pattern' && inPattern(c.id, state.active);
    const cls = ['cls', on ? 'on' : '', state.mode === 'pattern' && !on ? 'dim' : '', state.selected === c.id ? 'sel' : ''].join(' ');
    let g = `<g class="${cls}" data-id="${c.id}" tabindex="0" role="button" aria-label="${esc(c.name)}"><rect class="box" x="${b.x}" y="${b.y}" width="${b.w}" height="${ht}"/>`;
    let y = b.y + 8;
    if (c.kind !== 'class') { g += `<text class="st" x="${b.x + b.w / 2}" y="${y + 9}" text-anchor="middle">${c.kind === 'interface' ? '«interface»' : '«abstract»'}</text>`; y += 14; }
    g += `<text class="nm${c.kind === 'abstract' ? ' ab' : ''}" x="${b.x + b.w / 2}" y="${y + 12}" text-anchor="middle">${esc(c.name)}</text>`;
    y += 16;
    g += `<line x1="${b.x}" x2="${b.x + b.w}" y1="${y + 3}" y2="${y + 3}"/>`;
    y += 6;
    for (const m of c.members) {
      g += `<text x="${b.x + 8}" y="${y + 11}"${isAbstract(m) ? ' class="ab"' : ''}${isStatic(m) ? ' text-decoration="underline"' : ''}>${esc(memberText(m))}</text>`;
      y += 14;
    }
    pillsFor(c.id).forEach((label, i) => {
      const w = textWidth(label, `700 11px ${UI_FONT}`) + 16, py = b.y - 9 - i * 18;
      g += `<g class="pill"><rect x="${b.x + 6}" y="${py}" width="${w}" height="17" rx="3"/><text x="${b.x + 12}" y="${py + 12.5}">${esc(label)}</text></g>`;
    });
    out += `${g}</g>`;
  }
  return out;
}

const svg = $<HTMLElement>('uml') as unknown as SVGSVGElement;
const sheet = $<HTMLDivElement>('sheet');
function drawDiagram() {
  svg.setAttribute('viewBox', `0 -20 ${CANVAS.w} ${CANVAS.h + 20}`);
  svg.style.width = `${CANVAS.w * state.zoom}px`;
  svg.style.height = `${(CANVAS.h + 20) * state.zoom}px`;
  svg.innerHTML = edgesSvg() + classesSvg();
}

/* ---------- answer panel ---------- */
const panel = $<HTMLDivElement>('panel');
function drawPanel() {
  const sel = state.selected;
  if (sel && (state.mode !== 'pattern' || !inPattern(sel, state.active))) {
    const roles = ROLES[sel] ?? [];
    panel.replaceChildren(
      h('div', {}, h('h3', {}, NAMES[sel]),
        roles.length
          ? [h('p', {}, `Plays ${roles.length} role${roles.length > 1 ? 's' : ''}:`), h('ul', {}, roles.map((r) => h('li', {}, h('b', {}, BY_ID[r.pattern].name), `: ${r.role}`)))]
          : h('p', {}, "Not part of any pattern. It's a helper class, like the ones the exam will scatter around to slow you down.")),
      h('div', {}, roles.map((r) => h('button.jumpto', { type: 'button', onclick: () => focusPattern(r.pattern) }, `Show ${BY_ID[r.pattern].name}`)),
        h('p.small', {}, 'In quiz mode, keep clicking classes. Each one you reveal keeps its labels on the blueprint.')));
    return;
  }
  const p = BY_ID[state.active], text = answerText(p, NAMES);
  const ok = h('span.copied', {}, '');
  const pre = h('pre', {}, text);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); ok.textContent = 'Copied'; } catch {
      const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s?.removeAllRanges(); s?.addRange(r);
      ok.textContent = 'Selected; press Ctrl+C';
    }
  };
  panel.replaceChildren(
    h('div', {}, h('h3', {}, `${p.name} · ${p.pts} pts`), h('p.small', {}, 'Type it like this:'), pre, h('button', { type: 'button', onclick: copy }, 'Copy answer'), ok),
    h('div', {}, h('h3', {}, 'What gives it away'), h('ul', {}, p.spot.map((s) => h('li', {}, s))), h('p.small', {}, h('b', {}, 'Not it if: '), p.not)));
}

/* ---------- controls ---------- */
const chips = $<HTMLDivElement>('chips');
function drawControls() {
  chips.replaceChildren(...GUIDE_PATTERNS.map((p) =>
    h('button', { type: 'button', 'aria-pressed': String(state.mode === 'pattern' && state.active === p.id), onclick: () => focusPattern(p.id) }, p.name, ' ', h('small', {}, String(p.pts)))));
  for (const [id, m] of [['mPat', 'pattern'], ['mAll', 'all'], ['mQuiz', 'quiz']] as const) $(id).setAttribute('aria-pressed', String(state.mode === m));
}
function update() { drawControls(); drawDiagram(); drawPanel(); }

function setMode(m: Mode) {
  state.mode = m;
  if (m === 'quiz') { state.revealed.clear(); state.selected = undefined; }
  update();
}
function focusPattern(id: string) {
  Object.assign(state, { mode: 'pattern', active: id, selected: undefined });
  update();
  const members = CLASSES.filter((c) => inPattern(c.id, id)).map((c) => boxes[c.id]);
  sheet.scrollTo({ left: Math.max(0, (Math.min(...members.map((b) => b.x)) - 40) * state.zoom), top: Math.max(0, (Math.min(...members.map((b) => b.y)) - 60) * state.zoom) });
}
function selectClass(id: string) {
  state.selected = id;
  if (state.mode === 'quiz') state.revealed.add(id);
  drawDiagram();
  drawPanel();
}
const setZoom = (z: number) => { state.zoom = Math.min(1.6, Math.max(0.35, z)); drawDiagram(); };

$('mPat').addEventListener('click', () => setMode('pattern'));
$('mAll').addEventListener('click', () => setMode('all'));
$('mQuiz').addEventListener('click', () => setMode('quiz'));
$('zIn').addEventListener('click', () => setZoom(state.zoom + 0.15));
$('zOut').addEventListener('click', () => setZoom(state.zoom - 0.15));
$('z100').addEventListener('click', () => setZoom(1));
$('zFit').addEventListener('click', () => setZoom((sheet.clientWidth - 4) / CANVAS.w));
svg.addEventListener('click', (e) => { const g = (e.target as Element).closest<SVGGElement>('.cls'); if (g?.dataset.id) selectClass(g.dataset.id); });
svg.addEventListener('keydown', (e) => {
  const g = (e.target as Element).closest<SVGGElement>('.cls');
  if (g?.dataset.id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectClass(g.dataset.id); }
});
// drag the empty canvas to scroll (mouse only; touch already scrolls natively)
let drag: { x: number; y: number; left: number; top: number } | undefined;
sheet.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || (e.target as Element).closest('.cls')) return;
  drag = { x: e.clientX, y: e.clientY, left: sheet.scrollLeft, top: sheet.scrollTop };
});
addEventListener('pointermove', (e) => { if (drag) { sheet.scrollLeft = drag.left - (e.clientX - drag.x); sheet.scrollTop = drag.top - (e.clientY - drag.y); } });
addEventListener('pointerup', () => { drag = undefined; });

/* ---------- reference sections ---------- */
const roleCell = (r: GuidePattern['roles'][number]) =>
  r.classes ? r.classes.flatMap((id, i) => [i ? ', ' : '', h('code', {}, NAMES[id])]) : [h('em', {}, r.text ?? '')];

$('cards').replaceChildren(...GUIDE_PATTERNS.map((p) => h('article.card', { id: `p-${p.id}` },
  h('header', {}, h('h3', {}, p.name), h('span.pts', {}, `${p.pts} pts`)),
  h('p.def', {}, p.def),
  h('table', {}, h('tbody', {}, p.roles.map((r) => h('tr', {}, h('th', {}, r.role, r.ifShown ? h('span.small', {}, ' (if shown)') : null), h('td', {}, roleCell(r)))))),
  h('h4', {}, 'Spot it in the UML'), h('ul', {}, p.spot.map((s) => h('li', {}, s))),
  h('h4', {}, 'Not it if…'), h('p', {}, p.not),
  h('h4', {}, 'Look-alike'), h('p', {}, p.confuse),
  h('button', { type: 'button', onclick: () => { $('blueprint').scrollIntoView(); focusPattern(p.id); } }, 'Show on the blueprint'))));

$('cheatRows').replaceChildren(...GUIDE_PATTERNS.map((p) => h('tr', {},
  h('td', { 'data-l': 'Pattern' }, h('b', {}, p.name)), h('td.n', { 'data-l': 'Pts' }, String(p.pts)),
  h('td', { 'data-l': 'Roles' }, p.roles.filter((r) => !r.ifShown).map((r) => r.role).join(', ')),
  h('td', { 'data-l': 'Spot it by' }, p.spot[0]))));

$('lookRows').replaceChildren(...LOOKALIKES.map((l) => h('tr', {},
  h('td', { 'data-l': 'You see' }, l.see), h('td', { 'data-l': "It's" }, h('b', {}, l.is)), h('td', { 'data-l': 'Because' }, l.because))));

$('hats').replaceChildren(...CLASSES.filter((c) => (ROLES[c.id]?.length ?? 0) > 1).map((c) => h('tr', {},
  h('td', { 'data-l': 'Class' }, h('code', {}, c.name)),
  h('td', { 'data-l': 'Roles' }, ROLES[c.id].map((r) => `${BY_ID[r.pattern].name}: ${r.role}`).join(' · ')))));

/* ---------- exam-day tracker (this browser only) ---------- */
const TRACK_KEY = 'se310-guide-found';
let found: Record<string, boolean> = {};
try { found = JSON.parse(localStorage.getItem(TRACK_KEY) ?? '{}') as Record<string, boolean>; } catch { /* storage blocked */ }
const byPoints = [...GUIDE_PATTERNS].sort((a, b) => b.pts - a.pts);
function drawTracker() {
  $('track').replaceChildren(...byPoints.map((p) => h('label', {},
    h('input', { type: 'checkbox', id: `t-${p.id}`, 'data-t': p.id, checked: !!found[p.id] }), ` ${p.name}`, h('span.p', {}, `${p.pts} pts`))));
  const pts = GUIDE_PATTERNS.reduce((s, p) => s + (found[p.id] ? p.pts : 0), 0);
  $('total').textContent = `${pts} / 260 pts · ${GUIDE_PATTERNS.filter((p) => found[p.id]).length} of 13`;
}
const saveFound = () => { try { localStorage.setItem(TRACK_KEY, JSON.stringify(found)); } catch { /* storage blocked */ } };
$('track').addEventListener('change', (e) => {
  const box = e.target as HTMLInputElement;
  if (!box.dataset.t) return;
  found[box.dataset.t] = box.checked;
  saveFound();
  drawTracker();
});
$('reset').addEventListener('click', () => { found = {}; saveFound(); drawTracker(); });

drawTracker();
measure();
update();
