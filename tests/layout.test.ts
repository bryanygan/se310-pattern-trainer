import { describe, expect, it } from 'vitest';
import { classBoxSize, memberLines, textWidth } from '../src/layout/measure';
import { layoutDiagram, type Layout } from '../src/layout/elk';
import { DiagramBuilder } from '../src/model/diagram';
import { generateDiagram } from '../src/generator/weave';
import { DEFAULT_OPTIONS } from '../src/generator/options';
import type { Diagram } from '../src/model/answer';

const LONG = '+GliderPlane(make: String, model: String, modelYear: int, odometer: int, xLoc: int, yLoc: int, zLoc: int, curSpeed: int, curDescent: int): GliderPlane';

function onBorder(p: { x: number; y: number }, b: { x: number; y: number; w: number; h: number }, tol = 1.5): boolean {
  const inX = p.x >= b.x - tol && p.x <= b.x + b.w + tol;
  const inY = p.y >= b.y - tol && p.y <= b.y + b.h + tol;
  const nearV = Math.abs(p.x - b.x) <= tol || Math.abs(p.x - (b.x + b.w)) <= tol;
  const nearH = Math.abs(p.y - b.y) <= tol || Math.abs(p.y - (b.y + b.h)) <= tol;
  return inX && inY && (nearV || nearH);
}

describe('measure', () => {
  it('wider text is measured wider, bold wider than regular', () => {
    expect(textWidth('WWWW', 'member')).toBeGreaterThan(textWidth('iiii', 'member'));
    expect(textWidth('Vehicle', 'name')).toBeGreaterThan(textWidth('Vehicle', 'member'));
  });

  it('a box fits a 110+ char constructor signature', () => {
    const b = new DiagramBuilder();
    b.addClass('GliderPlane', 'class', [], [LONG]);
    const c = b.toDiagram().classes[0];
    const size = classBoxSize(c);
    expect(size.w).toBeGreaterThan(textWidth(LONG, 'member') + 16);
    expect(memberLines(c).length).toBe(1);
  });

  it('interfaces get an extra stereotype line in the name compartment', () => {
    const b = new DiagramBuilder();
    b.addClass('A', 'class', [], []);
    b.addClass('B', 'interface', [], []);
    const [a, i] = b.toDiagram().classes;
    expect(classBoxSize(i).nameH).toBeGreaterThan(classBoxSize(a).nameH);
  });
});

async function check(d: Diagram): Promise<Layout> {
  const l = await layoutDiagram(d);
  for (const c of d.classes) expect(l.boxes[c.id], c.name).toBeDefined();
  for (const n of d.notes) expect(l.boxes[n.id]).toBeDefined();
  for (const lp of d.lollipops) expect(l.boxes[lp.id]).toBeDefined();
  for (const p of d.packages) expect(l.boxes[p.id]).toBeDefined();
  for (const r of d.relations) {
    const pts = l.edges[r.id];
    expect(pts, `${r.kind} ${r.from}->${r.to}`).toBeDefined();
    expect(pts.length).toBeGreaterThanOrEqual(2);
    if (r.kind === 'selfAssociation') continue;
    expect(onBorder(pts[0], l.boxes[r.from]), `${r.kind} start ${r.from}->${r.to} ${JSON.stringify(pts[0])} ${JSON.stringify(l.boxes[r.from])}`).toBe(true);
    expect(onBorder(pts[pts.length - 1], l.boxes[r.to]), `${r.kind} end ${r.from}->${r.to}`).toBe(true);
  }
  return l;
}

describe('layoutDiagram', () => {
  it('puts parents above children in a 3-level hierarchy', async () => {
    const b = new DiagramBuilder();
    const v = b.addClass('Vehicle', 'abstract', [], []);
    const e = b.addClass('EnginePoweredVehicle', 'abstract', [], []);
    const c = b.addClass('Car', 'class', [], []);
    const s = b.addClass('SpeedBoat', 'class', [], []);
    b.relate('generalization', e, v);
    b.relate('generalization', c, e);
    b.relate('generalization', s, e);
    const l = await check(b.toDiagram());
    expect(l.boxes[v].y + l.boxes[v].h).toBeLessThan(l.boxes[e].y);
    expect(l.boxes[e].y + l.boxes[e].h).toBeLessThan(l.boxes[c].y);
  });

  it('lays out generated diagrams with every endpoint on its box border', async () => {
    for (const size of ['small', 'large'] as const) {
      for (let s = 0; s < 3; s++) await check(generateDiagram({ ...DEFAULT_OPTIONS, seed: `lay-${size}-${s}`, size }));
    }
  });
});

describe('layout compactness (readability)', () => {
  it('large and exam diagrams are compact: little empty space, short relationship lines, sane shape', async () => {
    const { generateLaidOut } = await import('../src/generator/weave');
    for (const size of ['large', 'exam'] as const) for (let s = 0; s < 4; s++) {
      const { diagram, layout } = await generateLaidOut({ ...DEFAULT_OPTIONS, seed: `compact-${size}-${s}`, size });
      const boxArea = diagram.classes.reduce((a, c) => a + layout.boxes[c.id].w * layout.boxes[c.id].h, 0);
      const lens = Object.values(layout.edges).map((pts) => pts.slice(1).reduce((a, p, i) => a + Math.abs(p.x - pts[i].x) + Math.abs(p.y - pts[i].y), 0));
      const fill = boxArea / (layout.width * layout.height);
      const ratio = layout.width / layout.height;
      const mean = lens.reduce((a, b) => a + b, 0) / lens.length;
      const label = `${size}-${s} fill=${fill.toFixed(3)} ratio=${ratio.toFixed(2)} meanEdge=${Math.round(mean)}`;
      expect(fill, label).toBeGreaterThanOrEqual(0.12);
      expect(ratio, label).toBeGreaterThan(0.6);
      expect(ratio, label).toBeLessThan(2.0);
      expect(mean, label).toBeLessThan(450);
      expect(lens.filter((x) => x > 1200).length, label).toBeLessThanOrEqual(2);
    }
  });
});
