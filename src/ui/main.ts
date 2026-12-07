import './styles.css';
import { DOMAIN_LABELS } from '../domains/domains';
import { parseOptions, randomSeed, sanitizeOptions, serializeOptions, type GenOptions } from '../generator/options';
import { GenerationError, generateLaidOut } from '../generator/weave';
import type { Layout } from '../layout/elk';
import type { Diagram, PatternName } from '../model/answer';
import { CLUES } from '../patterns/catalog';
import { checkProgress, grade, tagKey, type GradeResult, type ProgressResult, type UserTag } from '../quiz/grade';
import { renderDiagram, svgToString, type Overlay, type Theme } from '../render/svg';
import { openCheatSheet } from './cheatsheet';
import { openGuide, type Drill } from './guide';
import { h } from './dom';
import { resultsPanel } from './results';
import { openSetup } from './setup';
import { loadSavedOptions, loadVariant, saveAttempt, saveOptions, saveVariant, type Variant } from './storage';
import { judgeSpot, spotScore, type SpotGuess, type SpotScore } from '../quiz/spot';
import { spotPicker, spotResults, spotSummary } from './spotPanel';
import { instanceColors, studyPanel } from './study';
import { tagPanel, tagSummary } from './tagPanel';
import { Viewport } from './viewport';
import { loadThemeChoice, resolveTheme, saveThemeChoice, toggledChoice, type ThemeChoice } from './theme';

interface State {
  opts: GenOptions;
  /** roles = tag every class with pattern + role; patterns = just name the patterns */
  variant: Variant;
  /** patterns-only quiz: guesses so far, and the final score once checked */
  guesses: SpotGuess[];
  spot?: SpotScore;
  diagram?: Diagram;
  layout?: Layout;
  tags: UserTag[];
  mode: 'quiz' | 'study';
  selected?: string;
  result?: GradeResult;
  /** last quick progress check; cleared whenever the tags change */
  progress?: ProgressResult;
  revealed: boolean;
  focus?: string;
  busy: boolean;
  error?: string;
}

/* ---------- theme ---------- */
const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
let themeChoice: ThemeChoice = loadThemeChoice();
const currentTheme = (): Theme => resolveTheme(themeChoice, !!darkQuery?.matches);
function applyTheme() {
  const t = currentTheme();
  document.documentElement.dataset.theme = t;
  themeBtn.textContent = t === 'dark' ? '☀ Light' : '☾ Dark';
  themeBtn.title = t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
}

const app = document.getElementById('app')!;
/** Inside a claude.ai Artifact, downloads and query strings do not work, so those features are hidden. */
const inArtifact = app.dataset.host === 'artifact';
const q = location.search.slice(1);
const saved = loadSavedOptions();
const state: State = {
  opts: q ? parseOptions(q) : sanitizeOptions({ ...saved, seed: randomSeed() }),
  variant: loadVariant(), guesses: [],
  tags: [], mode: 'quiz', revealed: false, busy: false,
};

/* ---------- layout ---------- */

const themeBtn = h('button', { type: 'button', 'aria-label': 'Toggle dark mode' }, '');
const seedChip = h('button.chip', { type: 'button', title: 'Copy a link to this exact diagram' });
const variantRoles = h('button', { type: 'button', title: 'Tag every class with its pattern and role' }, 'Roles');
const variantPatterns = h('button', { type: 'button', title: 'Just find the patterns: click a class, name its pattern' }, 'Patterns only');
const subtitle = h('small', {}, '');
const modeQuiz = h('button', { type: 'button', 'data-mode': 'quiz' }, 'Quiz');
const modeStudy = h('button', { type: 'button', 'data-mode': 'study' }, 'Study');
const progressBtn = h('button', { type: 'button', title: 'See how your tags so far are doing, without ending the quiz' }, 'Check progress');
const checkBtn = h('button.primary', { type: 'button' }, 'Check answers');
const zoomLabel = h('span.zoom', {}, '100%');
const zoomOut = () => { viewport.zoomBy(1 / 1.25); syncZoom(); };
const zoomIn = () => { viewport.zoomBy(1.25); syncZoom(); };
const fitView = () => { viewport.fit(); syncZoom(); };
/** Phones: the less-used actions live in a drop-down menu. On wider screens they sit inline in the toolbar. */
const menuBtn = h('button.menu-btn', { type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': 'More actions' }, '☰ Menu');
const more = h('div.more', {},
  h('button.lead', { type: 'button', onclick: () => newDiagram() }, 'New diagram'),
  h('button.lead', { type: 'button', onclick: () => setup() }, 'Setup…'),
  inArtifact ? null : h('button', { type: 'button', onclick: () => downloadSvg() }, 'Save SVG'),
  h('button', { type: 'button', title: 'How to spot the patterns: a field guide for the final', onclick: () => showGuide() }, 'Spotting guide'),
  h('button', { type: 'button', onclick: () => openCheatSheet(currentTheme(), (p) => showGuide(p)) }, 'Cheat sheet'),
  // the study guide is its own page (dist/guide.html), which an Artifact build doesn't include
  inArtifact ? null : h('a.btn-link', { href: './guide.html' }, 'Study guide'),
  inArtifact ? null : h('a.btn-link', { href: './walkthrough.html' }, 'Walkthrough'),
  themeBtn,
  seedChip);
const toolbar = h('header.toolbar', {},
  h('div.brand', {}, h('span.logo', { 'aria-hidden': 'true' }, '◇'), h('div', {}, h('b', {}, 'SE310 Pattern Trainer'), subtitle)),
  menuBtn,
  h('div.tools', {},
    h('div.seg.variant', { role: 'tablist', 'aria-label': 'Quiz type' }, variantRoles, variantPatterns),
    h('div.seg.mode', {}, modeQuiz, modeStudy),
    progressBtn,
    checkBtn,
    h('span.sep.desk-zoom', {}),
    h('button.icon.desk-zoom', { type: 'button', title: 'Zoom out', 'aria-label': 'Zoom out', onclick: zoomOut }, '−'),
    h('span.desk-zoom', {}, zoomLabel),
    h('button.icon.desk-zoom', { type: 'button', title: 'Zoom in', 'aria-label': 'Zoom in', onclick: zoomIn }, '+'),
    h('button.desk-zoom', { type: 'button', title: 'Fit diagram (F)', onclick: fitView }, 'Fit'),
    more));
const main = h('main.workspace', {});
/** Phones: the panel under the diagram can be folded away to give the diagram the whole screen. */
const sideToggle = h('button.side-toggle', { type: 'button', 'aria-expanded': 'true' }, '');
const side = h('div.side-body', {});
const sideWrap = h('aside.side', {}, sideToggle, side);
const status = h('div.status', { role: 'status' });
app.append(toolbar, main, status);
main.append(sideWrap);
const viewport = new Viewport(main);
main.insertBefore(viewport.el, sideWrap);
const hint = h('div.hint', { 'aria-hidden': 'true' },
  h('span.hint-desk', {}, 'Scroll or drag to pan · Pinch or Ctrl+scroll to zoom · F to fit'),
  h('span.hint-touch', {}, 'Drag to pan · Pinch to zoom · Tap a class to tag it'));
viewport.el.appendChild(hint);
// stop the viewport from capturing the pointer (it would swallow the button's click as a pan/tap)
viewport.el.appendChild(h('div.zoom-float', { onpointerdown: (e: Event) => e.stopPropagation() },
  h('button.icon', { type: 'button', title: 'Zoom out', 'aria-label': 'Zoom out', onclick: zoomOut }, '−'),
  h('button.icon', { type: 'button', title: 'Zoom in', 'aria-label': 'Zoom in', onclick: zoomIn }, '+'),
  h('button', { type: 'button', title: 'Fit diagram', onclick: fitView }, 'Fit')));

function setMenu(open: boolean) {
  toolbar.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
}
menuBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenu(!toolbar.classList.contains('menu-open')); });
// picking a menu item, or tapping anywhere else, closes the menu
more.addEventListener('click', () => setMenu(false));
document.addEventListener('pointerdown', (e) => {
  if (toolbar.classList.contains('menu-open') && !(e.target as Element).closest?.('.more, .menu-btn')) setMenu(false);
});

// short phone screens start with the panel folded so the diagram gets the room; tapping a class reopens it
let sideOpen = !window.matchMedia?.('(max-width: 900px) and (max-height: 700px)').matches;
function setSide(open: boolean) {
  sideOpen = open;
  sideWrap.classList.toggle('collapsed', !open);
  sideToggle.setAttribute('aria-expanded', String(open));
  sideToggle.textContent = open ? '▾ Hide panel' : '▴ Show panel';
  requestAnimationFrame(() => syncZoom());
}
sideToggle.addEventListener('click', () => setSide(!sideOpen));
setSide(sideOpen);

variantRoles.addEventListener('click', () => setVariant('roles'));
variantPatterns.addEventListener('click', () => setVariant('patterns'));
modeQuiz.addEventListener('click', () => setMode('quiz'));
modeStudy.addEventListener('click', () => setMode('study'));
checkBtn.addEventListener('click', () => check());
themeBtn.addEventListener('click', () => {
  themeChoice = toggledChoice(themeChoice, !!darkQuery?.matches);
  saveThemeChoice(themeChoice);
  applyTheme();
  draw(true);
});
// while the user hasn't picked a theme, follow the OS setting live
darkQuery?.addEventListener?.('change', () => { if (themeChoice === 'system') { applyTheme(); draw(true); } });
applyTheme();
progressBtn.addEventListener('click', () => quickCheck());
seedChip.addEventListener('click', async () => {
  // in an Artifact the URL can't carry options, so share the seed (Setup → Seed regenerates the same diagram)
  const text = inArtifact ? state.opts.seed : location.href;
  try {
    await navigator.clipboard.writeText(text);
    flash(inArtifact ? `Seed "${text}" copied. Paste it in Setup to get this diagram again.` : 'Link copied');
  } catch {
    flash(text);
  }
});
viewport.onClassClick = (id) => {
  state.selected = id ?? undefined;
  // on a phone the tagging form is in the panel under the diagram: make sure it is open and scrolled into view
  if (id) setSide(true);
  draw(true);
  if (id) side.scrollTop = 0;
};
viewport.onViewChange = () => syncZoom();
document.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).closest('input,select,textarea,.modal,.sheet')) return;
  if (e.key === 'f' || e.key === 'F') fitView();
  if (e.key === 'Escape' && toolbar.classList.contains('menu-open')) { setMenu(false); return; }
  if (e.key === 'Escape' && state.selected) { state.selected = undefined; draw(true); }
});

/* ---------- actions ---------- */

/** Open the spotting guide, optionally at a section id or a pattern; `#guide` / `#guide-traps` links open it on load. */
function showGuide(section?: string) {
  setMenu(false);
  if (!inArtifact) {
    try { history.replaceState(null, '', `${location.search}#guide${section && !section.includes(' ') ? `-${section}` : ''}`); } catch { /* sandboxed */ }
  }
  openGuide({
    theme: currentTheme(), section, onDrill: (d) => drill(d),
    onClose: () => {
      if (!inArtifact) { try { history.replaceState(null, '', location.search || location.pathname); } catch { /* sandboxed */ } }
    },
  });
}

/** A practice diagram focused on what the guide was teaching (it replaces the current diagram). */
function drill(d: Drill) {
  state.opts = { ...state.opts, pool: d.pool, size: d.size, traps: d.traps, seed: randomSeed() };
  void generate().then(() => flash(`Drill: ${d.label}. Setup… brings back all patterns.`));
}

function flash(msg: string) {
  status.textContent = msg;
  status.classList.add('show');
  setTimeout(() => status.classList.remove('show'), 2200);
}

function syncZoom() {
  zoomLabel.textContent = `${viewport.zoomPercent}%`;
}

async function generate() {
  state.busy = true;
  state.error = undefined;
  drawSide();
  viewport.el.classList.add('busy');
  // let the spinner paint before ELK runs
  await new Promise((r) => setTimeout(r, 30));
  try {
    const { diagram, layout } = await generateLaidOut(state.opts);
    Object.assign(state, { diagram, layout, tags: [], guesses: [], spot: undefined, mode: 'quiz', selected: undefined, result: undefined, progress: undefined, revealed: false, focus: undefined });
    if (!inArtifact) {
      try { history.replaceState(null, '', `?${serializeOptions(state.opts)}`); } catch { /* sandboxed */ }
    }
    saveOptions(state.opts);
  } catch (err) {
    state.error = err instanceof GenerationError ? err.message : `Something went wrong: ${(err as Error).message}`;
  } finally {
    state.busy = false;
    viewport.el.classList.remove('busy');
  }
  draw(false);
}

function newDiagram() {
  state.opts = { ...state.opts, seed: randomSeed() };
  void generate();
}

async function setup() {
  const next = await openSetup(state.opts);
  if (next) {
    state.opts = next;
    void generate();
  }
}

/** Switch quiz type. Same diagram, fresh attempt (an answer key already seen stays "revealed"). */
function setVariant(v: Variant) {
  if (v === state.variant) return;
  state.variant = v;
  saveVariant(v);
  Object.assign(state, { tags: [], guesses: [], spot: undefined, result: undefined, progress: undefined, selected: undefined, focus: undefined, mode: 'quiz' });
  draw(true);
}

const done = () => !!(state.result || state.spot);

function guess(classId: string, pattern: PatternName) {
  const d = state.diagram;
  if (!d || done()) return;
  const g = judgeSpot(d.answerKey, state.guesses, classId, pattern);
  state.guesses = [...state.guesses, g];
  draw(true);
  flash(g.instanceId ? `✓ Found a ${pattern}` : g.repeat ? `That ${pattern} is already found` : `✗ Not a ${pattern}`);
}

function setMode(m: 'quiz' | 'study') {
  if (!state.diagram) return;
  if (m === 'study' && !state.result) state.revealed = true;
  state.mode = m;
  state.focus = undefined;
  if (m === 'study') setSide(true);
  draw(true);
}

function check() {
  const d = state.diagram;
  if (!d || done()) return;
  if (state.variant === 'patterns') {
    const s = spotScore(d.answerKey, state.guesses);
    state.spot = s;
    if (!state.revealed) {
      const perPattern: Partial<Record<PatternName, { found: number; total: number }>> = {};
      for (const inst of d.answerKey.instances) {
        const e = (perPattern[inst.pattern] ??= { found: 0, total: 0 });
        e.total++;
        if (s.foundIds.includes(inst.id)) e.found++;
      }
      saveAttempt({ seed: state.opts.seed, options: state.opts, percent: s.percent, perPattern, at: new Date().toISOString() });
    }
    state.mode = 'study';
    state.selected = undefined;
    setSide(true);
    draw(true);
    return;
  }
  const r = grade(d.answerKey, state.tags, CLUES);
  state.result = r;
  if (!state.revealed) {
    const perPattern: Partial<Record<PatternName, { found: number; total: number }>> = {};
    for (const inst of d.answerKey.instances) {
      const e = (perPattern[inst.pattern] ??= { found: 0, total: 0 });
      e.total++;
      if (r.matched.some((m) => m.instanceId === inst.id)) e.found++;
    }
    saveAttempt({ seed: state.opts.seed, options: state.opts, percent: r.percent, perPattern, at: new Date().toISOString() });
  }
  state.mode = 'study';
  state.selected = undefined;
  setSide(true);
  draw(true);
}

/** Quick, non-final feedback on the tags so far (nothing is locked, revealed or saved). */
function quickCheck() {
  const d = state.diagram;
  if (!d || state.result) return;
  state.progress = checkProgress(d.answerKey, state.tags);
  state.mode = 'quiz';
  setSide(true);
  draw(true);
  flash(`${state.progress.patternsFound} of ${state.progress.patternsTotal} patterns found · ${state.progress.rolesRight}/${state.progress.rolesTagged} tagged roles right`);
}

function progressPanel(p: ProgressResult): HTMLElement {
  return h('div.panel.progress', {},
    h('div.panel-head', {}, h('h3', {}, 'Progress check'), h('button.link', { type: 'button', onclick: () => { state.progress = undefined; draw(true); } }, 'Hide')),
    h('div.progress-stats', {},
      h('div', {}, h('b', {}, `${p.patternsFound} / ${p.patternsTotal}`), h('small', {}, 'patterns found')),
      h('div', {}, h('b', {}, `${p.rolesRight} / ${p.rolesTagged}`), h('small', {}, 'tagged roles right'))),
    p.groups.length
      ? h('ul.progress-groups', {}, p.groups.map((g) => h('li', { class: g.isPattern ? 'ok' : 'bad' },
        h('span.mark', {}, g.isPattern ? '✓' : '✗'),
        h('span', {}, h('b', {}, `${g.pattern} #${g.instance}`), g.isPattern ? ` — real ${g.pattern}, ${g.rolesRight}/${g.rolesTagged} roles right` : ` — not a ${g.pattern} here`))))
      : h('p.muted', {}, 'Tag some classes first.'),
    h('p.muted', {}, 'Badges on the diagram now show ✓ or ✗. Nothing is locked or saved. Keep tagging and check again; marks clear when you change a tag.'));
}

function downloadSvg() {
  if (!state.diagram || !state.layout) return;
  const svg = renderDiagram(state.diagram, state.layout, overlay());
  const blob = new Blob([svgToString(svg)], { type: 'image/svg+xml' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `uml-${state.opts.seed}${state.mode === 'study' ? '-answers' : ''}.svg` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- rendering ---------- */

/** Pan the viewport onto every class of one pattern instance. */
function focusInstance(id: string | undefined) {
  state.mode = 'study';
  state.focus = id;
  draw(true);
  const d = state.diagram, l = state.layout;
  const inst = id && d?.answerKey.instances.find((i) => i.id === id);
  if (!inst || !l) return;
  const boxes = Object.keys(inst.roles).map((c) => l.boxes[c]).filter(Boolean);
  const x0 = Math.min(...boxes.map((b) => b.x)), y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w)), y1 = Math.max(...boxes.map((b) => b.y + b.h));
  const margin = 60; // the SVG viewBox starts 60px above the layout (room for role notes)
  viewport.showRect(x0, y0 + margin - 45, x1 - x0, y1 - y0 + 45);
  syncZoom();
}

function overlay(): Overlay {
  const d = state.diagram!;
  const colors = instanceColors(d, currentTheme());
  if (state.variant === 'patterns') {
    if (state.mode === 'study') {
      return { theme: currentTheme(), study: { instanceColors: colors, showRoleNotes: false, showPatternLabels: true, showTraps: true, focusInstance: state.focus } };
    }
    const userTags: Overlay['userTags'] = {};
    for (const g of state.guesses) {
      if (g.instanceId || g.repeat) continue;
      (userTags[g.classId] ??= []).push({ pattern: g.pattern, instance: 0, role: '', status: 'wrong' });
    }
    const found = state.guesses.map((g) => g.instanceId).filter((x): x is string => !!x);
    return { theme: currentTheme(), study: { instanceColors: colors, showRoleNotes: false, showPatternLabels: true, showTraps: false, instances: found }, userTags, selected: state.selected };
  }
  if (state.mode === 'study') {
    return { theme: currentTheme(), study: { instanceColors: instanceColors(d, currentTheme()), showRoleNotes: true, showTraps: true, focusInstance: state.focus } };
  }
  const userTags: Overlay['userTags'] = {};
  for (const t of state.tags) (userTags[t.classId] ??= []).push({ ...t, status: state.progress?.tagStatus[tagKey(t)] });
  return { theme: currentTheme(), userTags, selected: state.selected };
}

function draw(keepView: boolean) {
  modeQuiz.classList.toggle('on', state.mode === 'quiz');
  modeStudy.classList.toggle('on', state.mode === 'study');
  const patterns = state.variant === 'patterns';
  variantRoles.classList.toggle('on', !patterns);
  variantPatterns.classList.toggle('on', patterns);
  variantRoles.setAttribute('aria-selected', String(!patterns));
  variantPatterns.setAttribute('aria-selected', String(patterns));
  subtitle.textContent = patterns ? 'find every pattern' : 'find every pattern · name every role';
  checkBtn.toggleAttribute('disabled', !state.diagram || done());
  progressBtn.hidden = patterns; // patterns-only gives instant feedback on every guess
  progressBtn.toggleAttribute('disabled', !state.diagram || done() || state.mode === 'study');
  const score = state.result?.percent ?? state.spot?.percent;
  checkBtn.textContent = score !== undefined ? `Score: ${score}%` : 'Check answers';
  const o = state.opts;
  seedChip.textContent = `seed ${o.seed}`;
  if (state.diagram && state.layout) {
    viewport.setContent(renderDiagram(state.diagram, state.layout, overlay()), keepView);
  }
  syncZoom();
  drawSide();
}

function guidePromo(): HTMLElement {
  return h('div.panel.guide-promo', {},
    h('b', {}, 'New to this, or stuck?'),
    h('p.muted', {}, 'The guide teaches how to read the diagram, a step-by-step scan, the tells for all 14 patterns, and how to spot traps.'),
    h('button', { type: 'button', onclick: () => showGuide() }, 'Open the spotting guide'));
}

function drawSide() {
  const d = state.diagram;
  const parts: (HTMLElement | null)[] = [];
  if (state.busy) parts.push(h('div.panel', {}, h('div.spinner', {}), h('p.muted', {}, 'Generating and laying out the diagram…')));
  if (state.error) parts.push(h('div.panel.error', {}, h('p', {}, state.error), h('button.primary', { type: 'button', onclick: () => newDiagram() }, 'Try a new seed')));
  if (d && !state.busy) {
    const colors = instanceColors(d, currentTheme());
    parts.push(h('div.panel.meta', {},
      h('div', {}, h('small', {}, 'Domain'), h('b', {}, DOMAIN_LABELS[d.domain])),
      h('div', {}, h('small', {}, 'Classes'), h('b', {}, String(d.classes.length))),
      h('div', {}, h('small', {}, 'Patterns'), h('b', {}, state.mode === 'study' || done() ? String(d.answerKey.instances.length) : '?'))));
    if (state.variant === 'patterns') {
      if (state.spot) parts.push(spotResults(d, state.spot, state.guesses, colors, (id) => focusInstance(id), (p) => showGuide(p)));
      if (state.mode === 'study') {
        if (state.revealed && !state.spot) parts.push(h('p.note-revealed', {}, 'Answer key revealed — this attempt won’t count toward your stats.'));
        parts.push(studyPanel(d, colors, state.focus, (id) => (id ? focusInstance(id) : (state.focus = undefined, draw(true))), { showRoles: false, onGuide: (p) => showGuide(p) }));
      } else {
        if (state.selected) {
          const id = state.selected;
          parts.push(spotPicker({ diagram: d, classId: id, guesses: state.guesses, locked: done(), onGuess: (p) => guess(id, p), onClose: () => { state.selected = undefined; draw(true); } }));
        }
        parts.push(spotSummary(d, state.guesses, colors));
        if (!state.guesses.length) parts.push(guidePromo());
      }
      side.replaceChildren(...parts.filter((x): x is HTMLElement => !!x));
      return;
    }
    if (state.result) parts.push(resultsPanel(d, state.result, colors, (id) => focusInstance(id), (p) => showGuide(p)));
    if (state.progress && !state.result && state.mode === 'quiz') parts.push(progressPanel(state.progress));
    if (state.mode === 'study') {
      if (state.revealed && !state.result) parts.push(h('p.note-revealed', {}, 'Answer key revealed — this attempt won’t count toward your stats.'));
      parts.push(studyPanel(d, colors, state.focus, (id) => (id ? focusInstance(id) : (state.focus = undefined, draw(true))), { onGuide: (p) => showGuide(p) }));
    } else {
      if (state.selected) {
        parts.push(tagPanel({
          diagram: d, classId: state.selected, tags: state.tags, locked: !!state.result,
          onAdd: (t) => {
            state.progress = undefined;
            if (!state.tags.some((x) => x.classId === t.classId && x.pattern === t.pattern && x.instance === t.instance)) state.tags.push(t);
            else state.tags = state.tags.map((x) => (x.classId === t.classId && x.pattern === t.pattern && x.instance === t.instance ? t : x));
            draw(true);
          },
          onRemove: (t) => { state.tags = state.tags.filter((x) => x !== t); state.progress = undefined; draw(true); },
          onClose: () => { state.selected = undefined; draw(true); },
        }));
      }
      parts.push(tagSummary(d, state.tags, (id) => { state.selected = id; draw(true); }));
      if (!state.tags.length && !state.result) parts.push(guidePromo());
    }
  }
  side.replaceChildren(...parts.filter((x): x is HTMLElement => !!x));
}

void generate();
if (location.hash.startsWith('#guide')) showGuide(location.hash.slice('#guide-'.length) || undefined);
