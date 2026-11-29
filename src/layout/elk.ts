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
  'elk.spacing.nodeNode': '40',
  'elk.layered.spacing.nodeNodeBetweenLayers': '60',
  'elk.spacing.edgeNode': '22',
  'elk.spacing.edgeEdge': '12',
  'elk.layered.spacing.edgeNodeBetweenLayers': '22',
  'elk.layered.spacing.edgeEdgeBetweenLayers': '12',
  'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
  'elk.json.edgeCoords': 'ROOT',
  'elk.json.shapeCoords': 'ROOT',
  'elk.padding': '[top=40,left=40,bottom=40,right=40]',
  'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
  // Bound the nodes per layer so big diagrams come out roughly as tall as wide (like the course diagrams)
  'elk.layered.layering.strategy': 'COFFMAN_GRAHAM',
};

/** Max real nodes per layer: ~sqrt(n)/2, at least 3. */
export function layerBound(nodeCount: number): number {
  return Math.max(3, Math.round(Math.sqrt(nodeCount) / 2));
}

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

  const layoutOptions = { ...ROOT_OPTIONS, 'elk.layered.layering.coffmanGraham.layerBound': String(layerBound(d.classes.length)) };
  return { id: 'root', layoutOptions, children, edges };
}

export async function layoutDiagram(d: Diagram): Promise<Layout> {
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
