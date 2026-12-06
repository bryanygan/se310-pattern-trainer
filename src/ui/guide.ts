/**
 * "How to spot the patterns": a long-form teaching page for the final.
 *
 * Opens full-screen like the cheat sheet. The words live in src/guide/content.ts; this file lays them out and
 * draws the UML figures with the same renderer the quiz uses (canonical pattern diagrams, the real trap
 * generators, and a small notation sample). Figures are drawn lazily as they scroll into view.
 */
import { PATTERNS, type Diagram, type PatternName, type TrapKind } from '../model/answer';
import { DiagramBuilder } from '../model/diagram';
import { CATALOG, canonicalDiagram } from '../patterns/catalog';
import { layoutDiagram } from '../layout/elk';
import { renderDiagram, type Theme } from '../render/svg';
import { TRAPS } from '../traps/traps';
import { Rng } from '../generator/rng';
import type { Size, TrapLevel } from '../generator/options';
import {
  ANATOMY, CHECKLIST, FIELD_GUIDE, GIVEAWAYS, LADDER, LADDER_INTRO, LADDER_NO_HOLDER, NOISE, NOTE_CLUES, PAIRS, RELATIONS,
  ROLE_TIPS, SCAN_METHOD, SELF_TEST, TRAP_GUIDE, type GlyphKind, type PatternGuide,
} from '../guide/content';
import { h } from './dom';
import { instanceColors } from './study';

export interface Drill { pool: PatternName[]; size: Size; traps: TrapLevel; label: string }

export interface GuideOptions {
  theme?: Theme;
  /** section id (e.g. "traps") or a pattern name to jump to */
  section?: string;
  /** start a practice diagram; the guide closes itself first */
  onDrill?: (d: Drill) => void;
  onClose?: () => void;
}

const CATEGORIES = ['Creational', 'Structural', 'Behavioral'] as const;

export const patternAnchor = (p: string) => `g-p-${p.replace(/\s+/g, '-').toLowerCase()}`;

/** `code` spans in content strings become <code>. */
function rich(s: string): (Node | string)[] {
  return s.split(/(`[^`]+`)/).filter(Boolean).map((part) => (part.startsWith('`') && part.endsWith('`') ? h('code', {}, part.slice(1, -1)) : part));
}

/* ---------- figures ---------- */

const SVG_NS = 'http://www.w3.org/2000/svg';
function svgEl(tag: string, attrs: Record<string, string | number>): SVGElement {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** A tiny relationship glyph (left box ─── right box) in the course's notation, drawn in currentColor. */
function glyph(kind: GlyphKind): SVGSVGElement {
  const s = svgEl('svg', { viewBox: '0 0 96 24', width: 96, height: 24, class: 'g-glyph', 'aria-hidden': 'true' }) as SVGSVGElement;
  const stroke = { stroke: 'currentColor', 'stroke-width': 1.5, fill: 'none' };
  const dashed = kind === 'realization' || kind === 'dependency';
  // whole/source on the left, part/target on the right (arrow heads at the right, diamonds at the left)
  const x0 = kind === 'aggregation' || kind === 'composition' ? 18 : 4;
  const x1 = kind === 'generalization' || kind === 'realization' ? 80 : 92;
  s.appendChild(svgEl('line', { x1: x0, y1: 12, x2: x1, y2: 12, ...stroke, ...(dashed ? { 'stroke-dasharray': '5 3' } : {}) }));
  if (kind === 'generalization' || kind === 'realization') {
    s.appendChild(svgEl('path', { d: 'M80,5 L93,12 L80,19 Z', ...stroke, fill: 'var(--panel)' }));
  } else if (kind === 'aggregation' || kind === 'composition') {
    s.appendChild(svgEl('path', { d: 'M3,12 L10,7 L18,12 L10,17 Z', ...stroke, fill: kind === 'composition' ? 'currentColor' : 'var(--panel)' }));
  } else {
    s.appendChild(svgEl('path', { d: 'M84,6 L93,12 L84,18', ...stroke }));
  }
  return s;
}

interface FigureJob { el: HTMLElement; make: () => Promise<SVGSVGElement>; done: boolean }

/** The class-box anatomy sample: abstract class, interface, Singleton, a note and a lollipop. */
function anatomyDiagram(): Diagram {
  const b = new DiagramBuilder();
  const bev = b.addClass('Beverage', 'abstract', ['#description: String'], ['+getDescription(): String', 'abstract +cost(): double']);
  const esp = b.addClass('Espresso', 'class', [], ['+cost(): double']);
  b.relate('generalization', esp, bev);
  const obs = b.addClass('Observer', 'interface', [], ['+update(temp: double): void']);
  const disp = b.addClass('PhoneDisplay', 'class', ['-subject: WeatherData'], ['+update(temp: double): void']);
  b.relate('realization', disp, obs);
  const log = b.addClass('AuditLogger', 'class', ['static -instance: AuditLogger', '-logPath: String'], ['-AuditLogger()', 'static +getInstance(): AuditLogger', '+log(message: String): void']);
  b.relate('selfAssociation', log, log);
  b.note('if (instance == null) {\n  instance = new AuditLogger()\n}\nreturn instance', log);
  const order = b.addClass('Order', 'class', ['static -serialVersionUID: long', '-items: List<Item>'], ['+total(): double']);
  const item = b.addClass('Item', 'class', ['-price: double'], ['+getPrice(): double']);
  b.relate('aggregation', order, item, { fromMult: '1', toMult: '0..*' });
  b.lollipop('Serializable', [order]);
  return b.toDiagram();
}

/** One real trap from the generator (coffee-shop names), outlined the way Study mode shows traps. */
function trapDiagram(kind: TrapKind): Diagram {
  const b = new DiagramBuilder();
  const { trap } = TRAPS[kind].build(b, 'coffee', new Rng(`guide-${kind}`));
  return b.toDiagram({ domain: 'coffee', answerKey: { instances: [], traps: [trap] } });
}

const canonCache = new Map<PatternName, Diagram>();
function canon(p: PatternName): Diagram {
  let d = canonCache.get(p);
  if (!d) { d = canonicalDiagram(p); canonCache.set(p, d); }
  return d;
}

async function draw(d: Diagram, theme: Theme, mode: 'roles' | 'traps' | 'plain'): Promise<SVGSVGElement> {
  const l = await layoutDiagram(d);
  const svg = renderDiagram(d, l, mode === 'plain' ? { theme } : {
    theme,
    study: { instanceColors: instanceColors(d, theme), showRoleNotes: mode === 'roles', showTraps: mode === 'traps' },
  });
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.classList.add('canon');
  return svg;
}

/** Show a figure at its natural size in a scrollable full-screen view (small diagrams are hard to read on phones). */
function enlarge(from: HTMLElement): void {
  const src = from.querySelector('svg');
  if (!src) return;
  const svg = src.cloneNode(true) as SVGSVGElement;
  const [, , w, hgt] = (svg.getAttribute('viewBox') ?? '0 0 800 600').split(/\s+/).map(Number);
  // natural size, but no wider than about two screens so a phone opens on a readable overview
  const width = Math.min(w, Math.max(window.innerWidth * 2.2, 640));
  svg.setAttribute('width', String(Math.round(width)));
  svg.setAttribute('height', String(Math.round((hgt * width) / w)));
  svg.classList.remove('canon');
  const close = () => { view.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const view = h('div.g-zoom', { role: 'dialog', 'aria-label': 'Enlarged diagram' },
    h('div.g-zoom-bar', {}, h('span', {}, 'Scroll to look around'), h('button', { type: 'button', onclick: close }, 'Close')),
    h('div.g-zoom-body', {}, svg));
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(view);
}

/* ---------- page ---------- */

export function openGuide(o: GuideOptions = {}): HTMLElement {
  const theme = o.theme ?? 'light';
  const jobs: FigureJob[] = [];

  const figure = (make: () => Promise<SVGSVGElement>, caption?: string, cls = ''): HTMLElement => {
    const body = h('div.canon-wrap.g-fig-body', {
      role: 'button', tabindex: 0, title: 'Enlarge', 'aria-label': 'Enlarge diagram',
      onclick: () => enlarge(body), onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enlarge(body); } },
    }, h('p.muted', {}, 'Drawing…'));
    const el = h('figure', { class: `g-fig ${cls}`.trim() }, body, caption ? h('figcaption', {}, ...rich(caption)) : null);
    jobs.push({ el: body, make, done: false });
    return el;
  };

  const patternLink = (p: string) => (PATTERNS as readonly string[]).includes(p)
    ? h('a.g-plink', { href: `#${patternAnchor(p)}`, 'data-jump': patternAnchor(p) }, p)
    : h('b', {}, p);

  const drillBtn = (d: Drill, text: string) => o.onDrill
    ? h('button.g-drill', { type: 'button', title: `Generate a practice diagram: ${d.label}`, onclick: () => { close(); o.onDrill!(d); } }, text)
    : null;

  const section = (id: string, title: string, lead: string | null, ...kids: (Node | null)[]) =>
    h('section.g-section', { id: `g-${id}`, 'data-section': id },
      h('h2.g-h2', {}, title), lead ? h('p.g-lead', {}, ...rich(lead)) : null, ...kids);

  /* --- start here --- */
  const start = section('start', 'Start here',
    'On the final you get one big UML class diagram and have to find every design pattern hidden in it and name the role of each class. This guide teaches you to recognise patterns by their structure — who inherits from what, who holds what, and what the notes say — because the class names won’t tell you.',
    h('div.g-callout', {},
      h('b', {}, 'The one idea to remember. '),
      'Names lie, shapes don’t. Real pattern classes have domain names (TaxCalculator, MenuItem, SmartRemote), and the traps are named like patterns (ThermostatFacade, GarageStrategy). Decide from the arrows, the multiplicities, the method signatures and the notes.'),
    h('div.g-cats', {}, CATEGORIES.map((cat) => h('div.g-cat', {},
      h('h3', {}, cat),
      h('p.muted', {}, cat === 'Creational' ? 'How objects get made.' : cat === 'Structural' ? 'How classes are wrapped and combined.' : 'How objects share work and talk.'),
      h('ul', {}, PATTERNS.filter((p) => CATALOG[p].category === cat).map((p) => h('li', {}, patternLink(p))))))),
    h('p', {}, 'Suggested route: read “Reading the UML” and “The scan method” once, keep “Giveaways” and the “Decision ladder” open while you practise, then use the field guide for any pattern you miss. Finish with the self-test.'));

  /* --- reading the UML --- */
  const notation = section('notation', 'Reading the UML',
    'Patterns are made of a handful of relationships. Know exactly what each arrow means and which end is which — the diamond sits on the OWNER, the triangle on the PARENT.',
    h('div.g-rows.g-rel', {}, RELATIONS.map((r) => h('div.g-row', {},
      h('div.g-rel-head', {}, glyph(r.glyph), h('b', {}, r.name)),
      h('div', {}, h('p', {}, h('span.g-k', {}, 'Drawn: '), ...rich(r.drawn)), h('p', {}, h('span.g-k', {}, 'Reads: '), ...rich(r.reads))),
      h('div.g-why', {}, ...rich(r.patterns))))),
    h('h3.g-h3', {}, 'Inside a class box'),
    h('div.g-rows.g-anat', {}, ANATOMY.map((a) => h('div.g-row', {},
      h('div', {}, a.see.startsWith('*') ? h('em', {}, a.see.replace(/\*/g, '')) : h('span', {}, ...rich(a.see))),
      h('div', {}, h('b', {}, a.means)),
      h('div.g-why', {}, ...rich(a.why))))),
    figure(async () => draw(anatomyDiagram(), theme, 'plain'),
      'Spot them: italic `Beverage` and `cost()` are abstract; `Observer` is an interface (dashed triangle); `AuditLogger` has underlined (static) `instance` and `getInstance()`, a private constructor and a self-association — a Singleton; `Order` holds 0..* Items and implements Serializable (lollipop) — ordinary modelling, not a pattern.'));

  /* --- scan method --- */
  const method = section('method', 'The scan method',
    'A repeatable order of attack for a 50–70 class diagram. Work in passes, not top-to-bottom: each pass looks for one kind of evidence.',
    h('ol.g-steps', {}, SCAN_METHOD.map((s) => h('li', {},
      h('b', {}, s.title), h('p', {}, ...rich(s.body)),
      s.bullets ? h('ul', {}, s.bullets.map((x) => h('li', {}, ...rich(x)))) : null))));

  /* --- giveaways --- */
  const giveaways = section('giveaways', 'Giveaways: signatures and notes',
    'These are the fastest points on the exam. When you see the signal, jump to the pattern, then confirm with the second column before you commit.',
    h('div.g-rows.g-give', {},
      h('div.g-row.g-row-head', {}, h('div', {}, 'You see'), h('div', {}, 'Think'), h('div', {}, 'Confirm by checking')),
      GIVEAWAYS.map((g) => h('div.g-row', { class: g.pattern === 'Trap' || g.pattern === 'Not a pattern' ? 'g-warnrow' : '' },
        h('div', {}, ...rich(g.signal)),
        h('div', {}, patternLink(g.pattern)),
        h('div.g-why', {}, ...rich(g.confirm))))),
    h('h3.g-h3', {}, 'What the notes say'),
    h('p', {}, 'Notes are the clearest clues in the diagram. These are the shapes they take (names change per diagram):'),
    h('div.g-notes', {}, NOTE_CLUES.map((n) => h('div.g-notecard', {},
      h('pre.g-note', {}, n.note),
      h('div', {}, patternLink(n.pattern), h('small', {}, ` — ${n.role}`))))));

  /* --- decision ladder --- */
  const ladder = section('ladder', 'The decision ladder',
    LADDER_INTRO,
    h('ol.g-ladder', {}, LADDER.map((r, i) => h('li', {},
      h('span.g-rung', {}, String(i + 1)),
      h('div', {}, h('p.g-q', {}, ...rich(r.q)), h('p', {}, h('span.g-yes', {}, 'Yes → '), ...rich(r.yes), ' ', r.pattern ? patternLink(r.pattern) : null))))),
    h('h3.g-h3', {}, 'Nobody holds the hinge?'),
    h('ul.g-list', {}, LADDER_NO_HOLDER.map((x) => h('li', {}, ...rich(x)))),
    h('div.g-callout', {}, h('b', {}, 'Don’t forget the hinge-less patterns. '),
      'Facade (one class fanning out to 3+ classes) and Singleton (one box with static instance + getInstance) have no hierarchy, so the ladder never reaches them. Sweep for them separately.'));

  /* --- look-alike pairs --- */
  const pairs = section('pairs', 'Look-alikes: telling pairs apart',
    'Most exam mistakes are a right shape with the wrong name. Each pair below shares a silhouette; the last line is the single question that separates them.',
    ...PAIRS.map((p) => h('article.g-pair', {},
      h('header', {}, h('h3', {}, patternLink(p.a), ' vs ', patternLink(p.b)),
        drillBtn({ pool: [p.a, p.b], size: 'small', traps: 'none', label: `${p.a} vs ${p.b}` }, 'Drill this pair')),
      h('p.muted', {}, h('b', {}, 'Same: '), ...rich(p.same)),
      h('div.g-two', {},
        h('div.g-side', {}, h('h4', {}, p.a), h('p', {}, ...rich(p.aTell))),
        h('div.g-side', {}, h('h4', {}, p.b), h('p', {}, ...rich(p.bTell)))),
      p.draw ? h('div.g-two', {},
        figure(async () => draw(canon(p.a), theme, 'roles'), undefined, 'g-fig-small'),
        figure(async () => draw(canon(p.b), theme, 'roles'), undefined, 'g-fig-small')) : null,
      h('p.g-test', {}, h('b', {}, 'The test: '), ...rich(p.test)))));

  /* --- field guide --- */
  const guideFor = (g: PatternGuide) => {
    const e = CATALOG[g.pattern];
    return h('article.g-pattern', { id: patternAnchor(g.pattern) },
      h('header', {},
        h('div', {}, h('h3', {}, g.pattern), h('span.tag', {}, e.category)),
        drillBtn({ pool: [g.pattern, ...g.confusers], size: 'medium', traps: 'some', label: `${g.pattern} + look-alikes` }, 'Drill it')),
      h('p.intent', {}, ...rich(g.oneLiner)),
      h('div.g-callout.g-five', {}, h('b', {}, 'Spot it in 5 seconds. '), ...rich(g.fiveSecond)),
      figure(async () => draw(canon(g.pattern), theme, 'roles'), `Textbook form with each class’s role labelled. In the exam the names will be domain names. Course example: ${e.example}`),
      h('div.g-two', {},
        h('div', {}, h('h4', {}, 'What you’ll actually see'), h('ul.g-list', {}, g.tells.map((t) => h('li', {}, ...rich(t))))),
        h('div', {}, h('h4', {}, 'Confirm it — all must be true'), h('ul.g-checks', {}, g.checklist.map((t) => h('li', {}, ...rich(t)))))),
      h('h4', {}, 'Tag the roles'),
      h('div.g-rows.g-roles', {}, g.roles.map((r) => h('div.g-row', {}, h('div', {}, h('span.g-role', {}, r.role)), h('div', {}, ...rich(r.find))))),
      h('h4', {}, 'Forms it takes'),
      h('ul.g-list', {}, g.variants.map((v) => h('li', {}, h('b', {}, `${v.name}: `), ...rich(v.looks)))),
      h('h4.g-warnh', {}, 'Don’t be fooled'),
      h('ul.g-list.g-warnlist', {}, g.notIt.map((t) => h('li', {}, ...rich(t)))),
      h('p.muted.g-why-line', {}, h('b', {}, 'Encapsulates: '), e.encapsulates, ' ', h('b', {}, 'Loose coupling: '), e.looseCoupling));
  };
  const field = section('patterns', 'Pattern field guide',
    'All fourteen patterns, each with the exact structure the trainer (and the course) treats as correct. Use “Drill it” to generate a practice diagram mixing the pattern with the ones it is most often confused with.',
    ...CATEGORIES.flatMap((cat) => [
      h('h3.cat', {}, cat),
      ...FIELD_GUIDE.filter((g) => CATALOG[g.pattern].category === cat).map(guideFor),
    ]));

  /* --- traps & noise --- */
  const traps = section('traps', 'Traps',
    'Taken from the course’s “Common Design Pattern Mistakes”. Each one copies a pattern’s name or silhouette but breaks one of its rules. Tagging a trap costs points, so learn the one test that exposes each.',
    h('div.g-actions', {}, drillBtn({ pool: [...PATTERNS], size: 'medium', traps: 'many', label: 'trap hunt (3–4 traps)' }, 'Drill traps: generate a diagram with 3–4 traps')),
    ...TRAP_GUIDE.map((t) => h('article.g-trap', {},
      h('header', {}, h('h3', {}, t.name), h('small', {}, 'looks like ', patternLink(t.looksLike))),
      h('div.g-two', {},
        h('div', {},
          h('p', {}, h('span.g-k', {}, 'You see: '), ...rich(t.see)),
          h('p', {}, h('span.g-k', {}, 'Why it’s tempting: '), ...rich(t.tempting)),
          h('p.g-test', {}, h('b', {}, 'The test: '), ...rich(t.test)),
          h('p', {}, h('span.g-k', {}, 'The real pattern needs: '), ...rich(t.real))),
        figure(async () => draw(trapDiagram(t.kind), theme, 'traps'), 'A generated example (red dashed outline = the trap).', 'g-fig-small')))),
    h('h3.g-h3', {}, 'Background noise: never a pattern'),
    h('p', {}, 'Exam diagrams wrap the patterns in an ordinary system, the way the course’s StudentRepo diagrams do. Leave these untagged:'),
    h('div.g-rows.g-noise', {}, NOISE.map((n) => h('div.g-row', {}, h('div', {}, ...rich(n.what)), h('div.g-why', {}, ...rich(n.why))))));

  /* --- roles & grading --- */
  const roles = section('roles', 'Tagging roles and getting full marks', null,
    h('ol.g-steps', {}, ROLE_TIPS.map((s) => h('li', {}, h('b', {}, s.title), h('p', {}, ...rich(s.body))))));

  /* --- self-test --- */
  const selfTest = section('selftest', 'Self-test',
    'Read the description, decide (pattern, trap, or nothing), then reveal. If you miss one, follow the link to its field-guide entry.',
    h('ol.g-quiz', {}, SELF_TEST.map((s) => h('li', {},
      h('p', {}, ...rich(s.q)),
      h('details', {},
        h('summary', {}, 'Show answer'),
        h('p', {}, h('b', {}, 'Answer: '), patternLink(s.answer), ' — ', ...rich(s.why)))))));

  /* --- checklist --- */
  const checklist = section('checklist', 'Exam-day checklist', 'The whole method on one screen.',
    h('ol.g-checklist', {}, CHECKLIST.map((c) => h('li', {}, ...rich(c)))));

  const sections: [string, string][] = [
    ['start', 'Start here'], ['notation', 'Reading the UML'], ['method', 'The scan method'], ['giveaways', 'Giveaways'],
    ['ladder', 'Decision ladder'], ['pairs', 'Look-alikes'], ['patterns', 'Field guide'], ['traps', 'Traps & noise'],
    ['roles', 'Tagging roles'], ['selftest', 'Self-test'], ['checklist', 'Checklist'],
  ];
  const navLinks = new Map<string, HTMLAnchorElement>();
  const nav = h('nav.g-nav', { 'aria-label': 'Guide contents' },
    h('div.g-nav-sections', {}, sections.map(([id, label]) => {
      const a = h('a', { href: `#g-${id}`, 'data-jump': `g-${id}` }, label);
      navLinks.set(id, a);
      return a;
    })),
    h('div.g-nav-patterns', {}, CATEGORIES.map((cat) => h('div', {}, h('b', {}, cat),
      PATTERNS.filter((p) => CATALOG[p].category === cat).map((p) => h('a', { href: `#${patternAnchor(p)}`, 'data-jump': patternAnchor(p) }, p))))));

  const body = h('div.sheet-body.g-body', {}, h('div.g-page', {}, start, notation, method, giveaways, ladder, pairs, field, traps, roles, selfTest, checklist));
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    io?.disconnect();
    spy?.disconnect();
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    o.onClose?.();
  };
  const overlay = h('div.sheet.guide', { role: 'dialog', 'aria-label': 'How to spot the patterns' },
    h('div.sheet-head', {},
      h('div', {}, h('h2', {}, 'How to spot the patterns'), h('small.muted', {}, 'A field guide for the SE310 final')),
      h('button', { type: 'button', onclick: close }, 'Close')),
    h('div.sheet-main', {}, nav, body));

  // in-page links scroll the guide's own scroller (and never touch the page URL)
  overlay.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('a[data-jump]') as HTMLAnchorElement | null;
    if (!a) return;
    e.preventDefault();
    jump(a.dataset.jump!);
  });
  // Figures above the target are drawn lazily and grow as they finish, which would push the target away from
  // the top. Keep re-aligning to it until the reader scrolls on their own.
  let pin: string | null = null;
  const align = (id: string) => overlay.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView({ block: 'start' });
  const jump = (id: string) => {
    pin = id;
    align(id);
  };
  const unpin = () => { pin = null; };
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) body.addEventListener(ev, unpin, { passive: true });

  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);

  /* lazy figures */
  const render = async (j: FigureJob) => {
    if (j.done) return;
    j.done = true;
    try {
      j.el.replaceChildren(await j.make());
    } catch (err) {
      j.el.replaceChildren(h('p.muted', {}, `Couldn’t draw this figure: ${(err as Error).message}`));
    }
    if (pin) align(pin);
  };
  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const j = jobs.find((x) => x.el === en.target);
        if (j) { io!.unobserve(en.target); void render(j); }
      }
    }, { root: body, rootMargin: '600px 0px' })
    : null;
  if (io) for (const j of jobs) io.observe(j.el);
  else void (async () => { for (const j of jobs) await render(j); })();

  /* highlight the section being read in the contents */
  const spy = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const id = (en.target as HTMLElement).dataset.section!;
        for (const [k, a] of navLinks) a.classList.toggle('on', k === id);
        const on = navLinks.get(id);
        // keep the active link visible in the phone strip
        if (on && nav.scrollWidth > nav.clientWidth) on.scrollIntoView({ block: 'nearest', inline: 'center' });
      }
    }, { root: body, rootMargin: '-10% 0px -80% 0px' })
    : null;
  if (spy) for (const s of overlay.querySelectorAll('.g-section')) spy.observe(s);

  if (o.section) {
    const id = (PATTERNS as readonly string[]).includes(o.section) ? patternAnchor(o.section) : `g-${o.section}`;
    requestAnimationFrame(() => jump(id));
  }
  return overlay;
}
