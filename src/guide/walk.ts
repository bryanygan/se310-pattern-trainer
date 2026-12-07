import './walk.css';
import { h } from '../ui/dom';
import { loadThemeChoice, resolveTheme, saveThemeChoice, toggledChoice, type ThemeChoice } from '../ui/theme';
import { CANVAS, CLASSES, EDGES, GUIDE_PATTERNS, type GuideEdge, type GuidePattern } from './data';
import { answerText, classHeight, memberText, rolesByClass, routeEdge, type Box } from './model';
import { diagramSvg, esc, measuredBoxes, type Look, type View } from './render';
import { FOUND_ORDER, PARTS, STEPS, edgeKey, type WalkStep } from './walkthrough';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const NAMES = Object.fromEntries(CLASSES.map((c) => [c.id, c.name]));
const ROLES = rolesByClass(GUIDE_PATTERNS);
const BY_ID = Object.fromEntries(GUIDE_PATTERNS.map((p) => [p.id, p])) as Record<string, GuidePattern>;
const UI_FONT = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 900px)');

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

/* ---------- text: `code` and **bold** ---------- */
function rich(text: string): HTMLElement {
  const span = document.createElement('span');
  span.innerHTML = esc(text).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  return span;
}
const list = (tag: 'ul' | 'ol', items: string[]) => h(tag, {}, items.map((t) => h('li', {}, rich(t))));

/* ---------- the story ---------- */
const story = $<HTMLDivElement>('story');
const foundAt = (i: number) => STEPS.slice(0, i + 1).filter((s) => s.pattern).map((s) => s.pattern!);

function answerBlock(p: GuidePattern): HTMLElement {
  return h('div.write', {}, h('h3', {}, `Write it down · ${p.pts} pts`), h('pre', {}, answerText(p, NAMES)));
}

function section(cls: string, title: string, items?: string[]): HTMLElement | null {
  return items?.length ? h(`section.${cls}` as 'section', {}, h('h3', {}, title), list('ul', items)) : null;
}

const articles = STEPS.map((s, i) => {
  const table = s.table && h('div.scroll', {}, h('table', {},
    h('thead', {}, h('tr', {}, s.table.head.map((c) => h('th', {}, c)))),
    h('tbody', {}, s.table.rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, rich(c))))))));
  const key = s.answerKey && h('div', {},
    FOUND_ORDER.map((id) => answerBlock(BY_ID[id])),
    h('p.total', {}, `13 patterns · ${GUIDE_PATTERNS.reduce((n, p) => n + p.pts, 0)} points`),
    h('p.links', {}, h('a.btn', { href: './guide.html#blueprint' }, 'Quiz yourself on this blueprint'), ' ', h('a.btn', { href: './index.html' }, 'Practice on a new diagram')));
  return h('article.step', { id: `s-${s.id}`, 'data-i': String(i) },
    h('p.part', {}, s.part),
    h('h2', {}, h('span.num', {}, String(i + 1)), ' ', s.title),
    h('p.lead', {}, rich(s.intro)),
    s.plan ? h('section.plan', {}, h('h3', {}, 'Your passes'), list('ol', s.plan)) : null,
    section('see', 'What you notice', s.see),
    table,
    s.after ? h('p', {}, rich(s.after)) : null,
    section('infer', 'What that tells you', s.infer),
    section('rule', 'Rule out the look-alikes', s.ruleOut),
    section('watch', 'Watch out', s.watch),
    s.pattern ? answerBlock(BY_ID[s.pattern]) : null,
    key || null);
});
story.replaceChildren(...articles);

const parts = $<HTMLElement>('parts');
parts.replaceChildren(...PARTS.map((p) => {
  const first = STEPS.find((s) => s.part === p)!;
  return h('a', { href: `#s-${first.id}` }, p);
}));

/* ---------- the diagram for one step ---------- */
let boxes: Record<string, Box> = measuredBoxes(UI_FONT);
const svg = $<HTMLElement>('uml') as unknown as SVGSVGElement;
const view = $<HTMLDivElement>('view');
const stage = $<HTMLElement>('stage');

const matchesEdge = (keys: string[] | undefined, e: GuideEdge) => !!keys && edgeKey(e.from, e.to, e.kind).some((k) => keys.includes(k));
const tagFor = (tags: Record<string, string> | undefined, e: GuideEdge) => {
  if (!tags) return undefined;
  const [plain, kinded] = edgeKey(e.from, e.to, e.kind);
  return tags[kinded] ?? tags[plain];
};

function stepView(s: WalkStep): View {
  const show = new Set(s.show ?? []), context = new Set(s.context ?? []);
  const look = s.show ? (id: string): Look => (show.has(id) ? 'on' : context.has(id) ? 'plain' : 'dim') : undefined;
  const pills = (id: string): string[] => {
    if (s.tags?.[id]) return [s.tags[id]];
    if (s.tagAll) {
      const names = [...new Set((ROLES[id] ?? []).map((r) => BY_ID[r.pattern].name))];
      return names.length ? [names.join(' · ')] : [];
    }
    if (s.pattern) return (ROLES[id] ?? []).filter((r) => r.pattern === s.pattern).map((r) => r.role);
    return [];
  };
  return {
    look,
    edgeOn: s.edges ? (e) => matchesEdge(s.edges, e) : undefined,
    edgePill: (e) => tagFor(s.edgeTags, e),
    mark: (id, m) => !!s.marks?.[id]?.some((sub) => memberText(m).includes(sub)),
    pills,
  };
}

interface Rect { x: number; y: number; w: number; h: number }
const WHOLE: Rect = { x: -10, y: -30, w: CANVAS.w + 20, h: CANVAS.h + 40 };

function frameFor(s: WalkStep): Rect {
  if (s.frame === 'all' || state.whole) return WHOLE;
  const ids = s.frame ?? [...(s.show ?? []), ...(s.context ?? [])];
  if (!ids.length) return WHOLE;
  const v = stepView(s);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const id of ids) {
    const b = boxes[id], c = CLASSES.find((k) => k.id === id)!;
    const n = v.pills?.(id).length ?? 0;
    add(b.x, b.y - (n ? 12 + (n - 1) * 18 : 0));
    add(b.x + b.w, b.y + classHeight(c));
  }
  for (const e of EDGES) {
    if (ids.includes(e.from) && ids.includes(e.to)) for (const [px, py] of routeEdge(e, boxes)) add(px, py);
  }
  const pad = 30;
  let r: Rect = { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
  // never zoom in past roughly 1:1 on a small step, or one class would fill the whole stage
  const minW = 520, minH = 340;
  if (r.w < minW) r = { ...r, x: r.x - (minW - r.w) / 2, w: minW };
  if (r.h < minH) r = { ...r, y: r.y - (minH - r.h) / 2, h: minH };
  return r;
}

const state = { active: -1, whole: false, big: false, vb: { ...WHOLE } as Rect, anim: 0 };

function setViewBox(r: Rect) {
  state.vb = r;
  svg.setAttribute('viewBox', `${r.x} ${r.y} ${r.w} ${r.h}`);
  if (state.big) {
    svg.style.width = `${r.w}px`;
    svg.style.height = `${r.h}px`;
  } else {
    svg.style.width = svg.style.height = '';
  }
}

function moveCamera(to: Rect) {
  cancelAnimationFrame(state.anim);
  if (reduceMotion || state.big) { setViewBox(to); return; }
  const from = { ...state.vb }, t0 = performance.now(), dur = 450;
  const ease = (t: number) => 1 - (1 - t) ** 3;
  const tick = (now: number) => {
    const t = Math.min(1, (now - t0) / dur), k = ease(t);
    setViewBox({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, w: from.w + (to.w - from.w) * k, h: from.h + (to.h - from.h) * k });
    if (t < 1) state.anim = requestAnimationFrame(tick);
  };
  state.anim = requestAnimationFrame(tick);
}

/* ---------- scoreboard ---------- */
const score = $<HTMLDivElement>('score');
function drawScore(i: number) {
  const found = new Set(foundAt(i));
  const pts = GUIDE_PATTERNS.filter((p) => found.has(p.id)).reduce((n, p) => n + p.pts, 0);
  score.replaceChildren(
    h('p.tally', {}, h('b', {}, `${found.size} of 13 found`), ` · ${pts} / 260 pts`),
    h('ol.found', { 'aria-label': 'Patterns found so far' }, FOUND_ORDER.map((id) =>
      h(`li${found.has(id) ? '.got' : ''}` as 'li', { title: found.has(id) ? 'Found' : 'Not yet' }, BY_ID[id].name))));
}

/* ---------- activating a step ---------- */
const where = $<HTMLParagraphElement>('where');
function activate(i: number, force = false) {
  if (i === state.active && !force) return;
  state.active = i;
  const s = STEPS[i];
  articles.forEach((a, k) => a.classList.toggle('active', k === i));
  svg.innerHTML = diagramSvg(boxes, stepView(s), UI_FONT);
  moveCamera(frameFor(s));
  where.replaceChildren(h('span.n', {}, `${i + 1} / ${STEPS.length}`), ' ', s.title);
  ($('prev') as HTMLButtonElement).disabled = i === 0;
  ($('next') as HTMLButtonElement).disabled = i === STEPS.length - 1;
  drawScore(i);
}

/** Bottom of everything pinned to the top of the screen: the header, plus the diagram on phones. */
function pinnedBottom(): number {
  const header = document.querySelector<HTMLElement>('.toolbar')!.offsetHeight;
  return narrow.matches ? header + stage.offsetHeight : header;
}
/** The step whose top has passed a reading line: a third of the way down the space left for reading. */
function triggerY(): number {
  const top = pinnedBottom();
  return top + (innerHeight - top) * (narrow.matches ? 0.3 : 0.25);
}
function onScroll() {
  const line = triggerY();
  let i = 0;
  articles.forEach((a, k) => { if (a.getBoundingClientRect().top <= line) i = k; });
  activate(i);
}
let ticking = false;
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); } }, { passive: true });
addEventListener('resize', () => { syncOffsets(); onScroll(); });

/** Scroll so a step starts just below whatever is pinned to the top of the screen. */
function goTo(i: number, instant = false) {
  const k = Math.max(0, Math.min(STEPS.length - 1, i)), a = articles[k];
  const top = a.getBoundingClientRect().top + scrollY - pinnedBottom() - 12;
  // a long smooth scroll on a phone can take seconds, so only glide between nearby steps
  const near = Math.abs(top - scrollY) < innerHeight * 2.5;
  scrollTo({ top, behavior: instant || reduceMotion || !near ? 'instant' : 'smooth' });
  activate(k);
}
$('prev').addEventListener('click', () => goTo(state.active - 1));
$('next').addEventListener('click', () => goTo(state.active + 1));
parts.addEventListener('click', (e) => {
  const a = (e.target as Element).closest('a');
  if (!a) return;
  e.preventDefault();
  goTo(articles.findIndex((x) => `#${x.id}` === a.getAttribute('href')));
  history.replaceState(null, '', a.getAttribute('href'));
});

const wholeBtn = $<HTMLButtonElement>('whole');
wholeBtn.addEventListener('click', () => {
  state.whole = !state.whole;
  wholeBtn.setAttribute('aria-pressed', String(state.whole));
  moveCamera(frameFor(STEPS[state.active]));
});
const bigBtn = $<HTMLButtonElement>('big');
function setBig(on: boolean) {
  state.big = on;
  stage.classList.toggle('big', on);
  document.body.classList.toggle('locked', on);
  bigBtn.setAttribute('aria-pressed', String(on));
  bigBtn.textContent = on ? 'Close' : 'Enlarge';
  cancelAnimationFrame(state.anim);
  setViewBox(frameFor(STEPS[state.active]));
  if (on) view.scrollTo(0, 0);
}
bigBtn.addEventListener('click', () => setBig(!state.big));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.big) setBig(false); });

/** Phones: the stage sits under the header, and steps must scroll clear of both. */
function syncOffsets() {
  const header = document.querySelector<HTMLElement>('.toolbar')!.offsetHeight;
  document.documentElement.style.setProperty('--header-h', `${header}px`);
}

syncOffsets();
setViewBox(WHOLE);
const fromHash = articles.findIndex((a) => `#${a.id}` === location.hash);
if (fromHash > 0) requestAnimationFrame(() => goTo(fromHash, true));
activate(0, true);
onScroll();
