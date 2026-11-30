import type { Diagram, PatternName } from '../model/answer';
import { memberToString, type ClassNode, type Member, type Relation } from '../model/uml';
import type { Box, Layout, Point } from '../layout/elk';
import { FONT, FONT_FAMILY, LINE_H, LOLLIPOP_R, NOTE_LINE_H, PAD_X, classBoxSize, textWidth } from '../layout/measure';
import { el } from './markers';

export interface UserTagView { pattern: PatternName | 'Not a pattern'; instance: number; role: string; /** set by a progress check */ status?: 'right' | 'wrong' }

export interface Overlay {
  userTags?: Record<string, UserTagView[]>;
  study?: {
    instanceColors: Record<string, string>;
    showRoleNotes: boolean;
    showTraps: boolean;
    focusInstance?: string;
    /** one label per instance naming just its pattern (the patterns-only quiz) */
    showPatternLabels?: boolean;
    /** only outline/label these instances (default: all) */
    instances?: string[];
  };
  /** class id currently selected in the tag panel */
  selected?: string;
  /** colour theme; default light (the StarUML look) */
  theme?: Theme;
}

export type Theme = 'light' | 'dark';

export interface UmlPalette {
  canvas: string; box: string; ink: string; text: string; shadow: string;
  roleNote: string; trap: string; outlineFill: number;
}

/** light = the course's StarUML look; dark = low-glare charcoal with soft grey ink (not pure white on black). */
export const PALETTES: Record<Theme, UmlPalette> = {
  light: { canvas: '#fff', box: '#fff', ink: '#000', text: '#000', shadow: '#c8c8c8', roleNote: '#fffbe6', trap: '#e00', outlineFill: 0.1 },
  dark: { canvas: '#16191e', box: '#22262d', ink: '#aab4c0', text: '#e3e8ee', shadow: '#0b0d10', roleNote: '#33301f', trap: '#ff7b72', outlineFill: 0.16 },
};

/** Palette for the render in progress (rendering is synchronous, so a module slot is safe). */
let P: UmlPalette = PALETTES.light;
const DASH = '6 4';
const NOTE_DASH = '4 3';

type Doc = Document;

function text(doc: Doc, x: number, y: number, s: string, font: keyof typeof FONT, extra: Record<string, string | number> = {}): SVGElement {
  const t = el(doc, 'text', { x, y, 'font-family': FONT_FAMILY, 'font-size': FONT[font].size, fill: P.text, ...extra });
  if (FONT[font].bold) t.setAttribute('font-weight', 'bold');
  t.textContent = s;
  return t;
}

function pathD(pts: Point[]): string {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

const isAbstractMember = (c: ClassNode, m: Member) => m.isAbstract || (c.kind === 'interface' && m.isMethod && !m.isStatic);

function drawClass(doc: Doc, c: ClassNode, b: Box): SVGGElement {
  const g = el(doc, 'g', { 'data-class-id': c.id, class: 'cls' }) as SVGGElement;
  const size = classBoxSize(c);
  g.appendChild(el(doc, 'rect', { x: b.x + 4, y: b.y + 4, width: b.w, height: b.h, fill: P.shadow }));
  g.appendChild(el(doc, 'rect', { x: b.x, y: b.y, width: b.w, height: b.h, fill: P.box, stroke: P.ink, 'stroke-width': 1, class: 'cls-box' }));
  const cx = b.x + b.w / 2;
  let y = b.y + 6;
  if (c.kind === 'interface') {
    y += LINE_H;
    g.appendChild(text(doc, cx, y - 4, '«interface»', 'stereo', { 'text-anchor': 'middle' }));
  }
  y += LINE_H;
  const nameAttrs: Record<string, string> = { 'text-anchor': 'middle' };
  if (c.kind === 'abstract') nameAttrs['font-style'] = 'italic';
  g.appendChild(text(doc, cx, y - 3, c.name, 'name', nameAttrs));
  const line = (yy: number) => g.appendChild(el(doc, 'line', { x1: b.x, y1: yy, x2: b.x + b.w, y2: yy, stroke: P.ink, 'stroke-width': 1 }));
  const attrTop = b.y + size.nameH;
  const methTop = attrTop + size.attrH;
  line(attrTop);
  line(methTop);
  const members = (list: Member[], top: number) => {
    list.forEach((m, i) => {
      const extra: Record<string, string> = {};
      if (isAbstractMember(c, m)) extra['font-style'] = 'italic';
      const baseline = top + (i + 1) * LINE_H - 2;
      const label = memberToString(m);
      const t = text(doc, b.x + PAD_X, baseline, label, 'member', extra);
      if (m.isStatic) t.setAttribute('data-static', 'true');
      g.appendChild(t);
      if (m.isStatic) {
        g.appendChild(el(doc, 'line', { x1: b.x + PAD_X, y1: baseline + 2, x2: b.x + PAD_X + textWidth(label, 'member') / 1.03, y2: baseline + 2, stroke: P.text, 'stroke-width': 0.8, class: 'underline' }));
      }
    });
  };
  members(c.attributes, attrTop);
  members(c.methods, methTop);
  return g;
}

function drawNote(doc: Doc, id: string, body: string, b: Box): SVGGElement {
  const g = el(doc, 'g', { 'data-note-id': id, class: 'note' }) as SVGGElement;
  const f = 10;
  g.appendChild(el(doc, 'path', {
    d: `M${b.x},${b.y} H${b.x + b.w - f} L${b.x + b.w},${b.y + f} V${b.y + b.h} H${b.x} Z M${b.x + b.w - f},${b.y} V${b.y + f} H${b.x + b.w}`,
    fill: P.box, stroke: P.ink, 'stroke-width': 1,
  }));
  body.split('\n').forEach((ln, i) => {
    const indent = ln.match(/^ */)![0].length;
    g.appendChild(text(doc, b.x + PAD_X + indent * 3.5, b.y + 6 + (i + 1) * NOTE_LINE_H - 3, ln.trimStart(), 'note', { 'xml:space': 'preserve' }));
  });
  return g;
}

type Head = 'triangle' | 'diamond-open' | 'diamond-filled' | 'arrow' | null;

/** Which head goes on which end, per UML (spec section 6). */
export function headsFor(kind: Relation['kind']): { start: Head; end: Head; dashed: boolean } {
  switch (kind) {
    case 'generalization': return { start: null, end: 'triangle', dashed: false };
    case 'realization': return { start: null, end: 'triangle', dashed: true };
    case 'aggregation': return { start: 'diamond-open', end: null, dashed: false };
    case 'composition': return { start: 'diamond-filled', end: null, dashed: false };
    case 'dependency': return { start: null, end: 'arrow', dashed: true };
    case 'selfAssociation': return { start: null, end: 'arrow', dashed: false };
    case 'association': return { start: null, end: null, dashed: false };
  }
}

const HEAD_LEN: Record<Exclude<Head, null>, number> = { triangle: 14, 'diamond-open': 18, 'diamond-filled': 18, arrow: 0 };

/**
 * Draw a head at `tip`, pointing in direction `dir` (unit vector pointing INTO the tip).
 * Returns the point where the line should stop (the head's base) so lines never show inside hollow heads.
 */
function drawHead(doc: Doc, g: SVGElement, head: Exclude<Head, null>, tip: Point, dir: Point): Point {
  const px = -dir.y, py = dir.x;
  const at = (back: number, side: number) => `${(tip.x - dir.x * back + px * side).toFixed(1)},${(tip.y - dir.y * back + py * side).toFixed(1)}`;
  if (head === 'triangle') {
    g.appendChild(el(doc, 'path', { d: `M${at(0, 0)} L${at(14, 7)} L${at(14, -7)} Z`, fill: P.box, stroke: P.ink, 'stroke-width': 1, class: 'head', 'data-head': head }));
  } else if (head === 'arrow') {
    g.appendChild(el(doc, 'path', { d: `M${at(0, 0)} L${at(10, 5)} M${at(0, 0)} L${at(10, -5)}`, fill: 'none', stroke: P.ink, 'stroke-width': 1, class: 'head', 'data-head': head }));
  } else {
    g.appendChild(el(doc, 'path', { d: `M${at(0, 0)} L${at(9, 5)} L${at(18, 0)} L${at(9, -5)} Z`, fill: head === 'diamond-filled' ? P.ink : P.box, stroke: P.ink, 'stroke-width': 1, class: 'head', 'data-head': head }));
  }
  const back = HEAD_LEN[head];
  return { x: tip.x - dir.x * back, y: tip.y - dir.y * back };
}

function unit(a: Point, b: Point): Point {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
}

/** Point `dist` along the polyline from its start (or end when fromEnd). */
function along(pts: Point[], dist: number, fromEnd: boolean): { p: Point; dir: Point } {
  const ps = fromEnd ? [...pts].reverse() : pts;
  const a = ps[0], b = ps[1] ?? ps[0];
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const t = Math.min(1, dist / len);
  return { p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, dir: { x: (b.x - a.x) / len, y: (b.y - a.y) / len } };
}

function midpoint(pts: Point[]): Point {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let half = total / 2;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (half <= seg) {
      const t = seg ? half / seg : 0;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
    }
    half -= seg;
  }
  return pts[0];
}

function drawRelation(doc: Doc, r: Relation, pts: Point[], parent: SVGElement): void {
  const g = el(doc, 'g', { class: 'rel', 'data-rel-kind': r.kind });
  const { start, end, dashed } = headsFor(r.kind);
  const line = pts.map((p) => ({ ...p }));
  if (line.length >= 2) {
    if (end) line[line.length - 1] = drawHead(doc, g, end, pts[pts.length - 1], unit(pts[pts.length - 2], pts[pts.length - 1]));
    if (start) line[0] = drawHead(doc, g, start, pts[0], unit(pts[1], pts[0]));
  }
  const attrs: Record<string, string | number> = { d: pathD(line), fill: 'none', stroke: P.ink, 'stroke-width': 1, 'data-rel-id': r.id };
  if (dashed) attrs['stroke-dasharray'] = DASH;
  g.insertBefore(el(doc, 'path', attrs), g.firstChild);
  const mult = (m: string | undefined, fromEnd: boolean) => {
    if (!m) return;
    const { p, dir } = along(pts, 22, fromEnd);
    const nx = -dir.y, ny = dir.x;
    g.appendChild(text(doc, p.x + nx * 8 + (nx >= 0 ? 2 : -2), p.y + ny * 8 + 4, m, 'label', { 'text-anchor': nx >= 0 ? 'start' : 'end' }));
  };
  mult(r.fromMult, false);
  mult(r.toMult, true);
  if (r.label) {
    const m = midpoint(pts);
    g.appendChild(text(doc, m.x + 4, m.y - 4, r.label, 'label', { 'font-style': 'italic' }));
  }
  parent.appendChild(g);
}

function outlineBox(b: Box, pad: number): Record<string, number> {
  return { x: b.x - pad, y: b.y - pad, width: b.w + 2 * pad + 4, height: b.h + 2 * pad + 4, rx: 8 };
}

export function renderDiagram(d: Diagram, l: Layout, overlay: Overlay = {}, doc: Doc = document): SVGSVGElement {
  P = PALETTES[overlay.theme ?? 'light'];
  const margin = 60; // room for badges/role notes above the top row
  const svg = el(doc, 'svg', {
    xmlns: 'http://www.w3.org/2000/svg', width: Math.ceil(l.width), height: Math.ceil(l.height + margin),
    viewBox: `0 ${-margin} ${Math.ceil(l.width)} ${Math.ceil(l.height + margin)}`, 'font-family': FONT_FAMILY,
  }) as SVGSVGElement;
  svg.appendChild(el(doc, 'rect', { x: 0, y: -margin, width: l.width, height: l.height + margin, fill: P.canvas, class: 'bg' }));

  const study = overlay.study;
  const focusRoles = study?.focusInstance ? d.answerKey.instances.find((i) => i.id === study.focusInstance)?.roles : undefined;
  const dim = (id: string) => (focusRoles && !focusRoles[id] ? 0.22 : 1);
  const shown = d.answerKey.instances.filter((i) => (!study?.instances || study.instances.includes(i.id)) && (!focusRoles || i.roles === focusRoles));

  // packages (beneath everything)
  for (const p of d.packages) {
    const b = l.boxes[p.id];
    if (!b) continue;
    const g = el(doc, 'g', { class: 'pkg' });
    const tabW = Math.max(80, textWidth(p.name, 'name') * 0.6);
    g.appendChild(el(doc, 'rect', { x: b.x, y: b.y - 14, width: tabW, height: 14, fill: P.box, stroke: P.ink }));
    g.appendChild(el(doc, 'rect', { x: b.x, y: b.y, width: b.w, height: b.h, fill: P.box, stroke: P.ink }));
    g.appendChild(text(doc, b.x + b.w / 2, b.y + 20, p.name, 'name', { 'text-anchor': 'middle' }));
    svg.appendChild(g);
  }

  // study outlines beneath classes
  if (study) {
    const layer = el(doc, 'g', { class: 'study-outlines' });
    const depth = new Map<string, number>();
    for (const inst of shown) {
      const color = study.instanceColors[inst.id] ?? '#888';
      for (const id of Object.keys(inst.roles)) {
        const b = l.boxes[id];
        if (!b) continue;
        const k = depth.get(id) ?? 0;
        depth.set(id, k + 1);
        layer.appendChild(el(doc, 'rect', { ...outlineBox(b, 6 + 6 * k), fill: color, 'fill-opacity': P.outlineFill, stroke: color, 'stroke-width': 3, class: 'instance-outline', 'data-instance': inst.id }));
      }
    }
    if (study.showTraps) {
      for (const t of d.answerKey.traps) {
        for (const id of t.classIds) {
          const b = l.boxes[id];
          if (!b) continue;
          const r = el(doc, 'rect', { ...outlineBox(b, 6), fill: P.trap, 'fill-opacity': 0.05, stroke: P.trap, 'stroke-width': 2, 'stroke-dasharray': '7 5', class: 'trap-outline' });
          const title = el(doc, 'title', {});
          title.textContent = `Trap (not a ${t.looksLike}): ${t.explanation}`;
          r.appendChild(title);
          layer.appendChild(r);
        }
      }
    }
    svg.appendChild(layer);
  }

  // edges
  const edgeLayer = el(doc, 'g', { class: 'edges' });
  for (const r of d.relations) {
    const pts = l.edges[r.id];
    if (!pts) continue;
    const before = edgeLayer.childNodes.length;
    drawRelation(doc, r, pts, edgeLayer);
    const g = edgeLayer.childNodes[before] as SVGElement;
    const o = Math.min(dim(r.from), dim(r.to));
    if (o < 1) g.setAttribute('opacity', String(o));
  }
  for (const n of d.notes) {
    const pts = l.edges[`note:${n.id}`];
    if (pts) edgeLayer.appendChild(el(doc, 'path', { d: pathD(pts), fill: 'none', stroke: P.ink, 'stroke-dasharray': NOTE_DASH, class: 'note-anchor', opacity: n.attachedTo ? dim(n.attachedTo) : 1 }));
  }
  for (const lp of d.lollipops) {
    for (const c of lp.realizedBy) {
      const pts = l.edges[`lol:${lp.id}:${c}`];
      if (pts) edgeLayer.appendChild(el(doc, 'path', { d: pathD(pts), fill: 'none', stroke: P.ink, class: 'lollipop-edge', opacity: dim(c) }));
    }
  }

  // nodes (edges are appended after them: each class's drop shadow sticks out 4px right/down and
  // would otherwise hide arrowhead tips that touch a bottom or right border)
  for (const lp of d.lollipops) {
    const b = l.boxes[lp.id];
    if (!b) continue;
    const g = el(doc, 'g', { class: 'lollipop' });
    g.appendChild(el(doc, 'circle', { cx: b.x + b.w / 2, cy: b.y + b.h / 2, r: LOLLIPOP_R, fill: P.box, stroke: P.ink, 'stroke-width': 1.2 }));
    g.appendChild(text(doc, b.x + b.w / 2, b.y + b.h + 16, lp.name, 'name', { 'text-anchor': 'middle' }));
    svg.appendChild(g);
  }
  for (const n of d.notes) {
    const b = l.boxes[n.id];
    if (!b) continue;
    const g = drawNote(doc, n.id, n.text, b);
    if (n.attachedTo && dim(n.attachedTo) < 1) g.setAttribute('opacity', String(dim(n.attachedTo)));
    svg.appendChild(g);
  }
  for (const c of d.classes) {
    const b = l.boxes[c.id];
    if (!b) continue;
    const g = drawClass(doc, c, b);
    if (dim(c.id) < 1) g.setAttribute('opacity', String(dim(c.id)));
    if (overlay.selected === c.id) g.querySelector('.cls-box')?.setAttribute('stroke-width', '3');
    svg.appendChild(g);
  }
  svg.appendChild(edgeLayer);

  // role notes (instructor style: a note naming the role, attached above the class)
  if (study?.showRoleNotes) {
    const layer = el(doc, 'g', { class: 'role-notes' });
    const stack = new Map<string, number>();
    for (const inst of shown) {
      const color = study.instanceColors[inst.id] ?? '#888';
      for (const [id, role] of Object.entries(inst.roles)) {
        const b = l.boxes[id];
        if (!b) continue;
        const k = stack.get(id) ?? 0;
        stack.set(id, k + 1);
        // role only: the outline colour + legend say which pattern instance it belongs to
        const label = role;
        const w = textWidth(label, 'note') + 2 * PAD_X + 8;
        const x = b.x - 2, y = b.y - 22 - k * 22;
        const g = el(doc, 'g', { class: 'role-note', 'data-instance': inst.id });
        const title = el(doc, 'title', {});
        title.textContent = `${role} in ${inst.pattern}`;
        g.appendChild(title);
        g.appendChild(el(doc, 'path', { d: `M${x},${y} H${x + w - 7} L${x + w},${y + 7} V${y + 18} H${x} Z`, fill: P.roleNote, stroke: color, 'stroke-width': 1.5 }));
        g.appendChild(text(doc, x + PAD_X, y + 13, label, 'note', { fill: P.text, 'font-weight': 'bold' }));
        layer.appendChild(g);
      }
    }
    svg.appendChild(layer);
  }

  // pattern labels: one chip per instance, above its topmost class
  if (study?.showPatternLabels) {
    const layer = el(doc, 'g', { class: 'pattern-labels' });
    const stack = new Map<string, number>();
    for (const inst of shown) {
      const anchor = Object.keys(inst.roles).filter((id) => l.boxes[id])
        .sort((a, b) => l.boxes[a].y - l.boxes[b].y || l.boxes[a].x - l.boxes[b].x)[0];
      if (!anchor) continue;
      const b = l.boxes[anchor];
      const k = stack.get(anchor) ?? 0;
      stack.set(anchor, k + 1);
      const color = study.instanceColors[inst.id] ?? '#888';
      const w = textWidth(inst.pattern, 'name') + 16;
      const x = b.x - 6, y = b.y - 40 - k * 22;
      const g = el(doc, 'g', { class: 'pattern-label', 'data-instance': inst.id });
      g.appendChild(el(doc, 'rect', { x, y, width: w, height: 19, rx: 4, fill: color }));
      g.appendChild(text(doc, x + 8, y + 14, inst.pattern, 'name', { fill: P === PALETTES.dark ? P.canvas : '#fff' }));
      layer.appendChild(g);
    }
    svg.appendChild(layer);
  }

  // user tags (quiz answers) as badges along the top edge of the class
  if (overlay.userTags) {
    const layer = el(doc, 'g', { class: 'user-tags' });
    for (const [id, tags] of Object.entries(overlay.userTags)) {
      const b = l.boxes[id];
      if (!b) continue;
      tags.forEach((t, k) => {
        const base = t.pattern === 'Not a pattern' || !t.role ? t.pattern : `${t.pattern} #${t.instance}: ${t.role}`;
        const label = t.status === 'right' ? `✓ ${base}` : t.status === 'wrong' ? `✗ ${base}` : base;
        const w = textWidth(label, 'label') + 12;
        const x = b.x, y = b.y - 18 - k * 18;
        const g = el(doc, 'g', { class: 'user-tag', ...(t.status ? { 'data-status': t.status } : {}) });
        g.appendChild(el(doc, 'rect', { x, y, width: w, height: 15, rx: 7, fill: t.status === 'right' ? '#1a7f37' : t.status === 'wrong' ? '#c62828' : tagColor(t), stroke: 'none' }));
        g.appendChild(text(doc, x + 6, y + 11, label, 'label', { fill: '#fff' }));
        layer.appendChild(g);
      });
    }
    svg.appendChild(layer);
  }
  return svg;
}

const TAG_COLORS = ['#1f6feb', '#8250df', '#bf3989', '#cf222e', '#bc4c00', '#4d7c0f', '#0e7490', '#57606a'];

export function tagColor(t: UserTagView): string {
  if (t.pattern === 'Not a pattern') return '#57606a';
  let h = 0;
  for (const ch of `${t.pattern}#${t.instance}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TAG_COLORS[h % TAG_COLORS.length];
}

/** Serialize for download/snapshots. */
export function svgToString(svg: SVGSVGElement): string {
  return new XMLSerializer().serializeToString(svg);
}
