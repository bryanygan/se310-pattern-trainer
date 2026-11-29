import ELK from 'elkjs/lib/elk.bundled.js';
import type { ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk-api';
import type { Diagram } from '../model/answer';
import { LOLLIPOP_R, classBoxSize, noteSize, textWidth } from './measure';

export interface Point { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }

export interface Layout {
  width: number;
  height: number;
  /** keyed by class / note / lollipop / package id */
  boxes: Record<string, Box>;
  /**
   * keyed by relation id, 'note:'+noteId, or 'lol:'+lollipopId+':'+classId.
   * Points run in UML direction: first point at Relation.from, last at Relation.to
   * (note edges: class → note; lollipop edges: class → lollipop).
   */
  edges: Record<string, Point[]>;
}

const ROOT_OPTIONS: Record<string, string> = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.layered.mergeEdges': 'false',
  'elk.spacing.nodeNode': '30',
  'elk.layered.spacing.nodeNodeBetweenLayers': '44',
  'elk.spacing.edgeNode': '22',
  'elk.spacing.edgeEdge': '12',
  'elk.layered.spacing.edgeNodeBetweenLayers': '22',
  'elk.layered.spacing.edgeEdgeBetweenLayers': '12',
  'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
  'elk.json.edgeCoords': 'ROOT',
  'elk.json.shapeCoords': 'ROOT',
  'elk.padding': '[top=8,left=8,bottom=8,right=8]',
  'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
};

/** Gap between packed clusters, and the margin around the whole diagram. */
const CLUSTER_GAP = 70;
const MARGIN = 40;
/** Target width:height of the packed diagram (the course's large diagrams are roughly 1.3:1). */
const TARGET_RATIO = 1.4;

const elk = new ELK();

const genPort = (id: string) => `${id}::gen`;

export function buildElkGraph(d: Diagram): ElkNode {
  const parentIds = new Set(d.relations.filter((r) => r.kind === 'generalization' || r.kind === 'realization').map((r) => r.to));
  const inPackage = new Map<string, string>();
  for (const p of d.packages) for (const c of p.classIds) inPackage.set(c, p.id);

  const classNode = (id: string): ElkNode => {
    const c = d.classes.find((x) => x.id === id)!;
    const size = classBoxSize(c);
    const node: ElkNode = { id, width: size.w, height: size.h };
    if (parentIds.has(id)) {
      node.ports = [{ id: genPort(id), width: 1, height: 1, layoutOptions: { 'elk.port.side': 'SOUTH' } }];
      node.layoutOptions = { 'elk.portConstraints': 'FIXED_SIDE' };
    }
    return node;
  };

  const children: ElkNode[] = [];
  for (const p of d.packages) {
    children.push({
      id: p.id,
      layoutOptions: { 'elk.padding': '[top=36,left=20,bottom=20,right=20]' },
      children: p.classIds.map(classNode),
    });
  }
  for (const c of d.classes) if (!inPackage.has(c.id)) children.push(classNode(c.id));
  for (const n of d.notes) {
    const s = noteSize(n.text);
    children.push({ id: n.id, width: s.w, height: s.h });
  }
  for (const l of d.lollipops) {
    const lw = textWidth(l.name, 'name');
    children.push({
      id: l.id, width: 2 * LOLLIPOP_R, height: 2 * LOLLIPOP_R,
      labels: [{ text: l.name, width: lw, height: 16 }],
      layoutOptions: { 'elk.nodeLabels.placement': 'OUTSIDE V_BOTTOM H_CENTER', 'elk.nodeSize.constraints': '' },
    });
  }

  const edges: ElkExtendedEdge[] = [];
  for (const r of d.relations) {
    if (r.kind === 'generalization' || r.kind === 'realization') {
      edges.push({ id: r.id, sources: [genPort(r.to)], targets: [r.from] });
    } else {
      edges.push({ id: r.id, sources: [r.from], targets: [r.to] });
    }
  }
  for (const n of d.notes) if (n.attachedTo) edges.push({ id: `note:${n.id}`, sources: [n.attachedTo], targets: [n.id] });
  for (const l of d.lollipops) for (const c of l.realizedBy) edges.push({ id: `lol:${l.id}:${c}`, sources: [c], targets: [l.id] });

  return { id: 'root', layoutOptions: { ...ROOT_OPTIONS }, children, edges };
}

/** Split a diagram into its connected clusters (classes joined by any relation, note, lollipop or package). */
export function clusters(d: Diagram): Diagram[] {
  const parent = new Map<string, string>(d.classes.map((c) => [c.id, c.id]));
  const find = (x: string): string => { while (parent.get(x) !== x) x = parent.get(x)!; return x; };
  const union = (a: string, b: string) => { if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b)); };
  for (const r of d.relations) union(r.from, r.to);
  for (const l of d.lollipops) for (const c of l.realizedBy.slice(1)) union(l.realizedBy[0], c);
  for (const p of d.packages) for (const c of p.classIds.slice(1)) union(p.classIds[0], c);
  const groups = new Map<string, Set<string>>();
  for (const c of d.classes) {
    const root = find(c.id);
    if (!groups.has(root)) groups.set(root, new Set());
    groups.get(root)!.add(c.id);
  }
  return [...groups.values()].map((ids) => ({
    ...d,
    classes: d.classes.filter((c) => ids.has(c.id)),
    relations: d.relations.filter((r) => ids.has(r.from)),
    notes: d.notes.filter((n) => n.attachedTo && ids.has(n.attachedTo)),
    lollipops: d.lollipops.filter((l) => l.realizedBy.some((c) => ids.has(c))),
    packages: d.packages.filter((p) => p.classIds.some((c) => ids.has(c))),
  }));
}

interface Placed { w: number; h: number; x: number; y: number }

/**
 * Shelf packing: biggest clusters first, filling rows up to a width chosen so the whole block comes out
 * near TARGET_RATIO. Keeps unrelated clusters close together instead of strung out in one long row.
 */
export function packClusters(sizes: { w: number; h: number }[]): { placed: Placed[]; width: number; height: number } {
  const area = sizes.reduce((a, s) => a + (s.w + CLUSTER_GAP) * (s.h + CLUSTER_GAP), 0);
  const widest = Math.max(...sizes.map((s) => s.w));
  const rowWidth = Math.max(widest, Math.sqrt(area * TARGET_RATIO));
  const order = sizes.map((s, i) => ({ ...s, i })).sort((a, b) => b.h - a.h || b.w - a.w);
  const placed: Placed[] = new Array(sizes.length);
  let x = 0, y = 0, rowH = 0, width = 0;
  for (const s of order) {
    if (x > 0 && x + s.w > rowWidth) { y += rowH + CLUSTER_GAP; x = 0; rowH = 0; }
    placed[s.i] = { w: s.w, h: s.h, x, y };
    x += s.w + CLUSTER_GAP;
    rowH = Math.max(rowH, s.h);
    width = Math.max(width, x - CLUSTER_GAP);
  }
  return { placed, width, height: y + rowH };
}

async function layoutCluster(d: Diagram): Promise<Layout> {
  const out = await elk.layout(buildElkGraph(d));
  const boxes: Layout['boxes'] = {};
  const visit = (n: ElkNode) => {
    for (const c of n.children ?? []) {
      boxes[c.id] = { x: c.x ?? 0, y: c.y ?? 0, w: c.width ?? 0, h: c.height ?? 0 };
      visit(c);
    }
  };
  visit(out);
  const edges: Layout['edges'] = {};
  const reversed = new Set(d.relations.filter((r) => r.kind === 'generalization' || r.kind === 'realization').map((r) => r.id));
  const collect = (n: ElkNode) => {
    for (const e of n.edges ?? []) {
      const pts: Point[] = [];
      for (const s of e.sections ?? []) {
        if (!pts.length) pts.push(s.startPoint);
        pts.push(...(s.bendPoints ?? []), s.endPoint);
      }
      edges[e.id] = reversed.has(e.id) ? pts.reverse() : pts;
    }
    for (const c of n.children ?? []) collect(c);
  };
  collect(out);
  return { width: out.width ?? 0, height: out.height ?? 0, boxes, edges };
}

/** Lay out each cluster on its own (short, local edges), then pack the clusters into a compact block. */
export async function layoutDiagram(d: Diagram): Promise<Layout> {
  const parts = clusters(d);
  const laid = await Promise.all(parts.map(layoutCluster));
  const { placed, width, height } = packClusters(laid.map((l) => ({ w: l.width, h: l.height })));
  const boxes: Layout['boxes'] = {};
  const edges: Layout['edges'] = {};
  laid.forEach((l, i) => {
    const dx = placed[i].x + MARGIN, dy = placed[i].y + MARGIN;
    for (const [id, b] of Object.entries(l.boxes)) boxes[id] = { ...b, x: b.x + dx, y: b.y + dy };
    for (const [id, pts] of Object.entries(l.edges)) edges[id] = pts.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  });
  return { width: width + 2 * MARGIN, height: height + 2 * MARGIN, boxes, edges };
}
