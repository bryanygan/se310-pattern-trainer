import type { Diagram } from '../model/answer';
import type { Box, Layout, Point } from './elk';
import { PAD_X, memberLines, textWidth } from './measure';

export type GeometryIssue = { kind: 'overlap' | 'edgeThroughBox' | 'endpointOffBorder' | 'textOverflow'; ids: string[] };

const PAD = 6;
const TOL = 1.5;

function intersects(a: Box, b: Box, pad: number): boolean {
  return a.x - pad < b.x + b.w && b.x - pad < a.x + a.w && a.y - pad < b.y + b.h && b.y - pad < a.y + a.h;
}

function contains(outer: Box, inner: Box): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
}

/** Does the segment p→q pass through the interior of box b (shrunk by 1px)? Works for any segment. */
export function segmentHitsBox(p: Point, q: Point, b: Box): boolean {
  const x0 = b.x + 1, y0 = b.y + 1, x1 = b.x + b.w - 1, y1 = b.y + b.h - 1;
  if (x1 <= x0 || y1 <= y0) return false;
  // Liang–Barsky clipping
  let t0 = 0, t1 = 1;
  const dx = q.x - p.x, dy = q.y - p.y;
  const clips: [number, number][] = [[-dx, p.x - x0], [dx, x1 - p.x], [-dy, p.y - y0], [dy, y1 - p.y]];
  for (const [pp, qq] of clips) {
    if (pp === 0) { if (qq < 0) return false; continue; }
    const r = qq / pp;
    if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return t1 - t0 > 1e-6;
}

function onBorder(p: Point, b: Box): boolean {
  const inX = p.x >= b.x - TOL && p.x <= b.x + b.w + TOL;
  const inY = p.y >= b.y - TOL && p.y <= b.y + b.h + TOL;
  const nearV = Math.abs(p.x - b.x) <= TOL || Math.abs(p.x - (b.x + b.w)) <= TOL;
  const nearH = Math.abs(p.y - b.y) <= TOL || Math.abs(p.y - (b.y + b.h)) <= TOL;
  return inX && inY && (nearV || nearH);
}

interface EdgeRef { id: string; from: string; to: string; self: boolean }

function edgeRefs(d: Diagram): EdgeRef[] {
  const out: EdgeRef[] = d.relations.map((r) => ({ id: r.id, from: r.from, to: r.to, self: r.kind === 'selfAssociation' }));
  for (const n of d.notes) if (n.attachedTo) out.push({ id: `note:${n.id}`, from: n.attachedTo, to: n.id, self: false });
  for (const l of d.lollipops) for (const c of l.realizedBy) out.push({ id: `lol:${l.id}:${c}`, from: c, to: l.id, self: false });
  return out;
}

export function checkGeometry(d: Diagram, l: Layout): GeometryIssue[] {
  const issues: GeometryIssue[] = [];
  const packageIds = new Set(d.packages.map((p) => p.id));
  const solid = Object.entries(l.boxes).filter(([id]) => !packageIds.has(id));

  // overlaps between classes/notes/lollipops
  for (let i = 0; i < solid.length; i++) {
    for (let j = i + 1; j < solid.length; j++) {
      if (intersects(solid[i][1], solid[j][1], PAD)) issues.push({ kind: 'overlap', ids: [solid[i][0], solid[j][0]] });
    }
  }
  // a package may contain only its own classes
  for (const p of d.packages) {
    const pb = l.boxes[p.id];
    if (!pb) continue;
    for (const [id, b] of solid) {
      if (p.classIds.includes(id)) {
        if (!contains(pb, b)) issues.push({ kind: 'overlap', ids: [p.id, id] });
      } else if (intersects(pb, b, 0)) {
        issues.push({ kind: 'overlap', ids: [p.id, id] });
      }
    }
  }

  for (const e of edgeRefs(d)) {
    const pts = l.edges[e.id];
    if (!pts || pts.length < 2) { issues.push({ kind: 'endpointOffBorder', ids: [e.id] }); continue; }
    if (e.self) continue;
    const fb = l.boxes[e.from], tb = l.boxes[e.to];
    if (!fb || !tb || !onBorder(pts[0], fb) || !onBorder(pts[pts.length - 1], tb)) {
      issues.push({ kind: 'endpointOffBorder', ids: [e.id] });
    }
    for (const [id, b] of solid) {
      if (id === e.from || id === e.to) continue;
      for (let k = 0; k + 1 < pts.length; k++) {
        if (segmentHitsBox(pts[k], pts[k + 1], b)) { issues.push({ kind: 'edgeThroughBox', ids: [e.id, id] }); break; }
      }
    }
  }

  for (const c of d.classes) {
    const b = l.boxes[c.id];
    if (!b) continue;
    const widest = Math.max(textWidth(c.name, 'name'), ...memberLines(c).map((s) => textWidth(s, 'member')));
    if (widest + 2 * PAD_X > b.w + 0.5) issues.push({ kind: 'textOverflow', ids: [c.id] });
  }
  return issues;
}
