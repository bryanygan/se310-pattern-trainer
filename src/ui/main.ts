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
import { h } from './dom';
import { resultsPanel } from './results';
import { openSetup } from './setup';
import { loadSavedOptions, saveAttempt, saveOptions } from './storage';
import { instanceColors, studyPanel } from './study';
import { tagPanel, tagSummary } from './tagPanel';
import { Viewport } from './viewport';
import { loadThemeChoice, resolveTheme, saveThemeChoice, toggledChoice, type ThemeChoice } from './theme';

interface State {
  opts: GenOptions;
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
  tags: [], mode: 'quiz', revealed: false, busy: false,
};

/* ---------- layout ---------- */

const themeBtn = h('button', { type: 'button', 'aria-label': 'Toggle dark mode' }, '');
const seedChip = h('button.chip', { type: 'button', title: 'Copy a link to this exact diagram' });
const modeQuiz = h('button', { type: 'button', 'data-mode': 'quiz' }, 'Quiz');
const modeStudy = h('button', { type: 'button', 'data-mode': 'study' }, 'Study');
const progressBtn = h('button', { type: 'button', title: 'See how your tags so far are doing, without ending the quiz' }, 'Check progress');
const checkBtn = h('button.primary', { type: 'button' }, 'Check answers');
const zoomLabel = h('span.zoom', {}, '100%');
const toolbar = h('header.toolbar', {},
  h('div.brand', {}, h('span.logo', { 'aria-hidden': 'true' }, '◇'), h('div', {}, h('b', {}, 'SE310 Pattern Trainer'), h('small', {}, 'find every pattern · name every role'))),
  h('div.tools', {},
    h('button', { type: 'button', onclick: () => newDiagram() }, 'New diagram'),
    h('button', { type: 'button', onclick: () => setup() }, 'Setup…'),
    h('div.seg.mode', {}, modeQuiz, modeStudy),
    progressBtn,
    checkBtn,
    h('span.sep', {}),
    h('button.icon', { type: 'button', title: 'Zoom out', 'aria-label': 'Zoom out', onclick: () => { viewport.zoomBy(1 / 1.25); syncZoom(); } }, '−'),
    zoomLabel,
    h('button.icon', { type: 'button', title: 'Zoom in', 'aria-label': 'Zoom in', onclick: () => { viewport.zoomBy(1.25); syncZoom(); } }, '+'),
    h('button', { type: 'button', title: 'Fit diagram (F)', onclick: () => { viewport.fit(); syncZoom(); } }, 'Fit'),
    inArtifact ? null : h('button', { type: 'button', onclick: () => downloadSvg() }, 'Save SVG'),
    h('button', { type: 'button', onclick: () => openCheatSheet(currentTheme()) }, 'Cheat sheet'),
    themeBtn,
    seedChip));
const main = h('main.workspace', {});
const side = h('aside.side', {});
const status = h('div.status', { role: 'status' });
app.append(toolbar, main, status);
main.append(side);
const viewport = new Viewport(main);
main.insertBefore(viewport.el, side);
const hint = h('div.hint', { 'aria-hidden': 'true' }, 'Scroll or drag to pan · Pinch or Ctrl+scroll to zoom · F to fit');
viewport.el.appendChild(hint);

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
  draw(true);
};
viewport.onViewChange = () => syncZoom();
document.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).closest('input,select,textarea,.modal,.sheet')) return;
  if (e.key === 'f' || e.key === 'F') { viewport.fit(); syncZoom(); }
  if (e.key === 'Escape' && state.selected) { state.selected = undefined; draw(true); }
});

/* ---------- actions ---------- */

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
    Object.assign(state, { diagram, layout, tags: [], mode: 'quiz', selected: undefined, result: undefined, progress: undefined, revealed: false, focus: undefined });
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

function setMode(m: 'quiz' | 'study') {
  if (!state.diagram) return;
  if (m === 'study' && !state.result) state.revealed = true;
  state.mode = m;
  state.focus = undefined;
  draw(true);
}

function check() {
  const d = state.diagram;
  if (!d || state.result) return;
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
  draw(true);
}

/** Quick, non-final feedback on the tags so far (nothing is locked, revealed or saved). */
function quickCheck() {
  const d = state.diagram;
  if (!d || state.result) return;
  state.progress = checkProgress(d.answerKey, state.tags);
  state.mode = 'quiz';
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
  viewport.showRect(x0, y0 + margin - 30, x1 - x0, y1 - y0 + 30);
  syncZoom();
}

function overlay(): Overlay {
  const d = state.diagram!;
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
  checkBtn.toggleAttribute('disabled', !state.diagram || !!state.result);
  progressBtn.toggleAttribute('disabled', !state.diagram || !!state.result || state.mode === 'study');
  checkBtn.textContent = state.result ? `Score: ${state.result.percent}%` : 'Check answers';
  const o = state.opts;
  seedChip.textContent = `seed ${o.seed}`;
  if (state.diagram && state.layout) {
    viewport.setContent(renderDiagram(state.diagram, state.layout, overlay()), keepView);
  }
  syncZoom();
  drawSide();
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
      h('div', {}, h('small', {}, 'Patterns'), h('b', {}, state.mode === 'study' || state.result ? String(d.answerKey.instances.length) : '?'))));
    if (state.result) parts.push(resultsPanel(d, state.result, colors, (id) => focusInstance(id)));
    if (state.progress && !state.result && state.mode === 'quiz') parts.push(progressPanel(state.progress));
    if (state.mode === 'study') {
      if (state.revealed && !state.result) parts.push(h('p.note-revealed', {}, 'Answer key revealed — this attempt won’t count toward your stats.'));
      parts.push(studyPanel(d, colors, state.focus, (id) => (id ? focusInstance(id) : (state.focus = undefined, draw(true)))));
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
    }
  }
  side.replaceChildren(...parts.filter((x): x is HTMLElement => !!x));
}

void generate();
