import './guide.css';
import { h } from '../ui/dom';
import { loadThemeChoice, resolveTheme, saveThemeChoice, toggledChoice, type ThemeChoice } from '../ui/theme';
import { CANVAS, CLASSES, GUIDE_PATTERNS, LOOKALIKES, NOTE_PATTERN, type GuidePattern } from './data';
import { answerText, boxesFor, rolesByClass, type Box } from './model';
import { diagramSvg, measuredBoxes } from './render';

type Mode = 'pattern' | 'all' | 'quiz';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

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

/* ---------- diagram ---------- */
let boxes: Record<string, Box> = boxesFor(CLASSES);
const inPattern = (id: string, p: string) => (ROLES[id] ?? []).some((r) => r.pattern === p) || NOTE_PATTERN[id] === p;
function pillsFor(id: string): string[] {
  const roles = ROLES[id] ?? [];
  if (state.mode === 'pattern') return inPattern(id, state.active) ? roles.filter((r) => r.pattern === state.active).map((r) => r.role) : [];
  if (state.mode === 'all') return roles.length === 0 ? ['no pattern role'] : roles.length === 1 ? [roles[0].role] : roles.map((r) => `${BY_ID[r.pattern].name}: ${r.role}`);
  return state.revealed.has(id) ? roles.map((r) => `${BY_ID[r.pattern].name}: ${r.role}`) : [];
}

const svg = $<HTMLElement>('uml') as unknown as SVGSVGElement;
const sheet = $<HTMLDivElement>('sheet');
function drawDiagram() {
  svg.setAttribute('viewBox', `0 -20 ${CANVAS.w} ${CANVAS.h + 20}`);
  svg.style.width = `${CANVAS.w * state.zoom}px`;
  svg.style.height = `${(CANVAS.h + 20) * state.zoom}px`;
  const view = state.mode === 'pattern' ? { look: (id: string) => (inPattern(id, state.active) ? 'on' as const : 'dim' as const) } : {};
  svg.innerHTML = diagramSvg(boxes, { ...view, pills: pillsFor, selected: state.selected }, UI_FONT);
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
boxes = measuredBoxes(UI_FONT);
update();
