/**
 * SVG drawing of the smart-home blueprint, shared by the study guide (guide.html) and the walkthrough
 * (walkthrough.html). Each page decides what is highlighted, labelled and marked through a `View`.
 */
import { CLASSES, EDGES, type GuideEdge, type Pt } from './data';
import { boxesFor, classHeight, isAbstract, isStatic, memberText, routeEdge, type Box } from './model';

export const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

/** on = outlined in the accent colour, dim = faded, plain = drawn normally */
export type Look = 'on' | 'plain' | 'dim';

export interface View {
  /** how each class (or note) is drawn; omitted = everything plain */
  look?: (id: string) => Look;
  /** override which edges are lit; by default an edge is lit when both its ends are 'on' */
  edgeOn?: (e: GuideEdge) => boolean;
  /** labels stacked above a class */
  pills?: (id: string) => string[];
  /** a label drawn on an edge */
  edgePill?: (e: GuideEdge) => string | undefined;
  /** members drawn with a highlight behind them */
  mark?: (id: string, member: string) => boolean;
  selected?: string;
}

let ctx: CanvasRenderingContext2D | null | undefined;
export function textWidth(s: string, font: string): number {
  if (ctx === undefined) {
    try { ctx = document.createElement('canvas').getContext('2d'); } catch { ctx = null; }
  }
  if (!ctx) return s.length * 7;
  ctx.font = font;
  return ctx.measureText(s).width;
}

/** Class boxes widened to fit their text in the page's UI font. */
export function measuredBoxes(font: string): Record<string, Box> {
  const widths: Record<string, number> = {};
  for (const c of CLASSES) {
    if (c.kind === 'note') continue;
    widths[c.id] = Math.ceil(Math.max(textWidth(c.name, `700 13px ${font}`), ...c.members.map((m) => textWidth(memberText(m), `12px ${font}`))) + 18);
  }
  return boxesFor(CLASSES, widths);
}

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

/** The longest segment of a route: where its label goes. */
function longest(pts: Pt[]): [Pt, Pt] {
  let best = 0, len = -1;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (l > len) { len = l; best = i; }
  }
  return [pts[best], pts[best + 1]];
}

function pill(x: number, y: number, label: string, font: string, cls = 'pill'): string {
  const w = textWidth(label, `700 11px ${font}`) + 16;
  return `<g class="${cls}"><rect x="${x}" y="${y}" width="${w}" height="17" rx="3"/><text x="${x + 8}" y="${y + 12.5}">${esc(label)}</text></g>`;
}

function edgesSvg(boxes: Record<string, Box>, v: View, font: string): [string, string] {
  const look = v.look ?? (() => 'plain' as Look);
  let out = '';
  let pills = '';
  for (const e of EDGES) {
    const pts = routeEdge(e, boxes), n = pts.length;
    const a = look(e.from), b = look(e.to);
    const on = v.edgeOn ? v.edgeOn(e) : a === 'on' && b === 'on';
    const dim = !on && (v.edgeOn ? !!v.look : a === 'dim' || b === 'dim');
    const cls = ['edge', on ? 'on' : '', dim ? 'dim' : '', ['real', 'dep', 'link'].includes(e.kind) ? 'dash' : ''].join(' ');
    const t = angle(pts[n - 2], pts[n - 1]);
    let g = `<g class="${cls}"><path d="M${pts.map((p) => p.join(',')).join(' L')}"/>`;
    if (e.kind === 'inh' || e.kind === 'real') g += head(pts[n - 1], t, false);
    else if (e.kind !== 'link') g += head(pts[n - 1], t, true);
    if (e.kind === 'agg') g += diamond(pts[0], angle(pts[0], pts[1]));
    const [p, q] = longest(pts), vertical = p[0] === q[0];
    if (e.label) {
      g += `<text x="${(p[0] + q[0]) / 2 + (vertical ? 6 : 0)}" y="${(p[1] + q[1]) / 2 - (vertical ? 0 : 6)}" text-anchor="${vertical ? 'start' : 'middle'}">${esc(e.label)}</text>`;
    }
    if (e.mult) {
      const end = pts[n - 1], dx = Math.cos(t), dy = Math.sin(t);
      g += `<text x="${end[0] - dx * 16 + (Math.abs(dy) > 0.5 ? 8 : 0)}" y="${end[1] - dy * 16 - (Math.abs(dx) > 0.5 ? 6 : 0)}" text-anchor="middle">${esc(e.mult)}</text>`;
    }
    out += `${g}</g>`;
    const label = v.edgePill?.(e);
    if (label) {
      const w = textWidth(label, `700 11px ${font}`) + 16;
      const x = (p[0] + q[0]) / 2 - (vertical ? -8 : w / 2), y = (p[1] + q[1]) / 2 + (vertical ? -8 : 6);
      pills += pill(x, y, label, font, 'pill edge-pill');
    }
  }
  return [out, pills];
}

function classesSvg(boxes: Record<string, Box>, v: View, font: string): string {
  let out = '';
  for (const c of CLASSES) {
    const b = boxes[c.id], ht = classHeight(c), look = v.look?.(c.id) ?? 'plain';
    if (c.kind === 'note') {
      out += `<g class="note${look === 'dim' ? ' dim' : ''}${look === 'on' ? ' on' : ''}"><path d="M${b.x},${b.y} h${b.w - 12} l12,12 v${ht - 12} h-${b.w} z"/>` +
        c.members.map((m, i) => `<text x="${b.x + 8}" y="${b.y + 18 + i * 14}" xml:space="preserve">${esc(m)}</text>`).join('') + '</g>';
      continue;
    }
    const cls = ['cls', look === 'on' ? 'on' : '', look === 'dim' ? 'dim' : '', v.selected === c.id ? 'sel' : ''].join(' ');
    let g = `<g class="${cls}" data-id="${c.id}" tabindex="0" role="button" aria-label="${esc(c.name)}"><rect class="box" x="${b.x}" y="${b.y}" width="${b.w}" height="${ht}"/>`;
    let y = b.y + 8;
    if (c.kind !== 'class') { g += `<text class="st" x="${b.x + b.w / 2}" y="${y + 9}" text-anchor="middle">${c.kind === 'interface' ? '«interface»' : '«abstract»'}</text>`; y += 14; }
    g += `<text class="nm${c.kind === 'abstract' ? ' ab' : ''}" x="${b.x + b.w / 2}" y="${y + 12}" text-anchor="middle">${esc(c.name)}</text>`;
    y += 16;
    g += `<line x1="${b.x}" x2="${b.x + b.w}" y1="${y + 3}" y2="${y + 3}"/>`;
    y += 6;
    for (const m of c.members) {
      if (v.mark?.(c.id, m)) g += `<rect class="mark" x="${b.x + 3}" y="${y}" width="${b.w - 6}" height="14" rx="2"/>`;
      g += `<text x="${b.x + 8}" y="${y + 11}"${isAbstract(m) ? ' class="ab"' : ''}${isStatic(m) ? ' text-decoration="underline"' : ''}>${esc(memberText(m))}</text>`;
      y += 14;
    }
    (v.pills?.(c.id) ?? []).forEach((label, i) => { g += pill(b.x + 6, b.y - 9 - i * 18, label, font); });
    out += `${g}</g>`;
  }
  return out;
}

/** The diagram's contents (the caller sets the viewBox and size). */
export function diagramSvg(boxes: Record<string, Box>, view: View, font: string): string {
  // edge labels go last so a class box never hides one
  const [edges, edgePills] = edgesSvg(boxes, view, font);
  return edges + classesSvg(boxes, view, font) + edgePills;
}
