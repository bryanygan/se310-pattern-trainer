import { describe, expect, it } from 'vitest';
import { checkGeometry } from '../src/layout/geometry';
import type { Layout } from '../src/layout/elk';
import { DiagramBuilder } from '../src/model/diagram';
import { generateLaidOut } from '../src/generator/weave';
import { DEFAULT_OPTIONS, type Size } from '../src/generator/options';

function threeClasses() {
  const b = new DiagramBuilder();
  const a = b.addClass('A', 'class', [], []);
  const c = b.addClass('C', 'class', [], []);
  const m = b.addClass('M', 'class', [], []);
  const r = b.relate('dependency', a, c);
  return { d: b.toDiagram(), a, c, m, r };
}

describe('checkGeometry', () => {
  it('reports overlapping boxes', () => {
    const { d, a, c, m, r } = threeClasses();
    const l: Layout = { width: 500, height: 500, boxes: {
      [a]: { x: 0, y: 0, w: 120, h: 60 }, [c]: { x: 300, y: 0, w: 120, h: 60 }, [m]: { x: 100, y: 30, w: 120, h: 60 } },
      edges: { [r]: [{ x: 120, y: 10 }, { x: 300, y: 10 }] } };
    expect(checkGeometry(d, l).map((i) => i.kind)).toContain('overlap');
  });

  it('reports an edge drawn straight through a third box', () => {
    const { d, a, c, m, r } = threeClasses();
    const l: Layout = { width: 800, height: 300, boxes: {
      [a]: { x: 0, y: 0, w: 120, h: 60 }, [m]: { x: 250, y: 0, w: 120, h: 60 }, [c]: { x: 600, y: 0, w: 120, h: 60 } },
      edges: { [r]: [{ x: 120, y: 30 }, { x: 600, y: 30 }] } };
    const issues = checkGeometry(d, l);
    expect(issues).toContainEqual({ kind: 'edgeThroughBox', ids: [r, m] });
  });

  it('reports endpoints that do not touch their boxes', () => {
    const { d, a, c, m, r } = threeClasses();
    const l: Layout = { width: 800, height: 300, boxes: {
      [a]: { x: 0, y: 0, w: 120, h: 60 }, [m]: { x: 250, y: 200, w: 120, h: 60 }, [c]: { x: 600, y: 0, w: 120, h: 60 } },
      edges: { [r]: [{ x: 140, y: 30 }, { x: 600, y: 30 }] } };
    expect(checkGeometry(d, l).map((i) => i.kind)).toContain('endpointOffBorder');
  });

  it('a clean layout has no issues', () => {
    const { d, a, c, m, r } = threeClasses();
    const l: Layout = { width: 800, height: 300, boxes: {
      [a]: { x: 0, y: 0, w: 120, h: 60 }, [m]: { x: 250, y: 200, w: 120, h: 60 }, [c]: { x: 600, y: 0, w: 120, h: 60 } },
      edges: { [r]: [{ x: 120, y: 30 }, { x: 600, y: 30 }] } };
    expect(checkGeometry(d, l)).toEqual([]);
  });
});

describe('generateLaidOut sweep', () => {
  for (const size of ['small', 'medium', 'large', 'exam'] as Size[]) {
    it(`${size}: 50 seeds produce geometry-clean layouts`, async () => {
      for (let s = 0; s < 50; s++) {
        const { diagram, layout } = await generateLaidOut({ ...DEFAULT_OPTIONS, seed: `geo-${size}-${s}`, size });
        expect(checkGeometry(diagram, layout), `${size}-${s}`).toEqual([]);
      }
    });
  }
});
