/** Pure geometry and answer helpers for the study guide (no DOM, so they are unit-tested). */
import type { GuideClass, GuideEdge, GuidePattern, Pt } from './data';

export interface Box { x: number; y: number; w: number; h: number }

const PAD = 8, STEREO = 14, NAME = 16, DIVIDER = 6, LINE = 14, BOTTOM = 6;

/** Stereotype line (interfaces and abstract classes), name, divider, one line per member. */
export function classHeight(c: GuideClass): number {
  if (c.kind === 'note') return 12 + LINE * c.members.length;
  return PAD + (c.kind === 'class' ? 0 : STEREO) + NAME + DIVIDER + LINE * c.members.length + BOTTOM;
}

/** Strip the `_` (static) and `~` (abstract) markers. */
export const memberText = (m: string): string => m.replace(/^[_~]+/, '');
export const isStatic = (m: string): boolean => m.startsWith('_');
export const isAbstract = (m: string): boolean => /^_?~/.test(m);

export function boxesFor(classes: readonly GuideClass[], widths: Record<string, number> = {}): Record<string, Box> {
  const out: Record<string, Box> = {};
  for (const c of classes) out[c.id] = { x: c.x, y: c.y, w: Math.max(c.w, widths[c.id] ?? 0), h: classHeight(c) };
  return out;
}

/** Points of an edge from `from` to `to` (arrowhead at the last point, diamond at the first). */
export function routeEdge(e: GuideEdge, boxes: Record<string, Box>): Pt[] {
  if (typeof e.route !== 'string') return [...e.route];
  const A = boxes[e.from], B = boxes[e.to];
  if (!A || !B) throw new Error(`edge ${e.from} → ${e.to} names a missing class`);
  if (e.route === 'tree') {
    const cx = A.x + A.w / 2, px = B.x + B.w / 2, py = B.y + B.h, mid = (py + A.y) / 2;
    return Math.abs(cx - px) < 1 ? [[cx, A.y], [cx, py]] : [[cx, A.y], [cx, mid], [px, mid], [px, py]];
  }
  const top = Math.max(A.y, B.y), bottom = Math.min(A.y + A.h, B.y + B.h);
  const y = bottom > top ? (top + bottom) / 2 : (A.y + A.h / 2 + B.y + B.h / 2) / 2;
  return A.x + A.w <= B.x ? [[A.x + A.w, y], [B.x, y]] : [[A.x, y], [B.x + B.w, y]];
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** True when the point lies on the box outline (within `tol` px). */
export function onOutline(p: Pt, b: Box, tol = 1): boolean {
  const [x, y] = p;
  const inX = x >= b.x - tol && x <= b.x + b.w + tol, inY = y >= b.y - tol && y <= b.y + b.h + tol;
  const onV = Math.abs(x - b.x) <= tol || Math.abs(x - (b.x + b.w)) <= tol;
  const onH = Math.abs(y - b.y) <= tol || Math.abs(y - (b.y + b.h)) <= tol;
  return (onV && inY) || (onH && inX);
}

export interface ClassRole { pattern: string; role: string }

/** classId → the roles it plays, with singular role names for one class. */
export function rolesByClass(patterns: readonly GuidePattern[]): Record<string, ClassRole[]> {
  const out: Record<string, ClassRole[]> = {};
  for (const p of patterns) {
    for (const r of p.roles) {
      for (const id of r.classes ?? []) {
        (out[id] ??= []).push({ pattern: p.id, role: r.singular && (r.classes?.length ?? 0) > 1 ? r.singular : r.role });
      }
    }
  }
  return out;
}

/** The answer as the student should type it into the exam's text box. */
export function answerText(p: GuidePattern, names: Record<string, string>): string {
  const rows = p.roles.filter((r) => !r.ifShown).map((r) => `- ${r.role}: ${r.classes ? r.classes.map((id) => names[id]).join(', ') : r.text}`);
  return `${p.name} Pattern\n${rows.join('\n')}`;
}
