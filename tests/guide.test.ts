import { describe, expect, it } from 'vitest';
import { CANVAS, CLASSES, EDGES, GUIDE_PATTERNS, LOOKALIKES } from '../src/guide/data';
import { answerText, boxesFor, onOutline, overlaps, rolesByClass, routeEdge } from '../src/guide/model';

const ids = new Set(CLASSES.map((c) => c.id));
const names = Object.fromEntries(CLASSES.map((c) => [c.id, c.name]));
const boxes = boxesFor(CLASSES);

describe('study guide content', () => {
  it('covers the 13 patterns on the final, in exam order, for 260 points', () => {
    expect(GUIDE_PATTERNS.map((p) => p.name)).toEqual([
      'Façade', 'Adapter', 'Strategy', 'Bridge', 'Factory Method', 'Abstract Factory', 'Observer',
      'Decorator', 'Singleton', 'Template', 'Command', 'Builder', 'Iterator',
    ]);
    expect(GUIDE_PATTERNS.reduce((s, p) => s + p.pts, 0)).toBe(260);
    expect(new Set(GUIDE_PATTERNS.map((p) => p.id)).size).toBe(13);
  });

  it('only names classes that exist', () => {
    for (const p of GUIDE_PATTERNS) {
      for (const r of p.roles) {
        expect(r.classes ?? r.text, `${p.name} ${r.role}`).toBeTruthy();
        for (const id of r.classes ?? []) expect(ids.has(id), `${p.name} → ${id}`).toBe(true);
      }
    }
    for (const e of EDGES) expect(ids.has(e.from) && ids.has(e.to), `${e.from} → ${e.to}`).toBe(true);
    expect(new Set(CLASSES.map((c) => c.id)).size).toBe(CLASSES.length);
  });

  it('leaves exactly one helper class out of every pattern, as a distractor', () => {
    const roles = rolesByClass(GUIDE_PATTERNS);
    const roleless = CLASSES.filter((c) => c.kind !== 'note' && !roles[c.id]).map((c) => c.id);
    expect(roleless).toEqual(['room']);
  });

  it('gives every pattern spotting tips, a trap and a look-alike', () => {
    for (const p of GUIDE_PATTERNS) {
      expect(p.spot.length).toBeGreaterThanOrEqual(2);
      expect(p.not && p.confuse && p.def).toBeTruthy();
    }
    expect(LOOKALIKES.length).toBeGreaterThan(10);
  });
});

describe('study guide diagram', () => {
  it('keeps every class on the canvas without overlapping another', () => {
    const list = CLASSES.map((c) => [c.id, boxes[c.id]] as const);
    for (const [id, b] of list) {
      expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= CANVAS.w && b.y + b.h <= CANVAS.h, `${id} inside canvas`).toBe(true);
    }
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        expect(overlaps(list[i][1], list[j][1]), `${list[i][0]} overlaps ${list[j][0]}`).toBe(false);
      }
    }
  });

  it('starts and ends every edge on the outline of its two classes', () => {
    for (const e of EDGES) {
      const pts = routeEdge(e, boxes);
      expect(pts.length).toBeGreaterThanOrEqual(2);
      expect(onOutline(pts[0], boxes[e.from]), `${e.from} → ${e.to} start`).toBe(true);
      expect(onOutline(pts[pts.length - 1], boxes[e.to]), `${e.from} → ${e.to} end`).toBe(true);
    }
  });

  it('routes inheritance from the child top to the parent bottom', () => {
    const e = EDGES.find((x) => x.from === 'pb' && x.to === 'hb')!;
    const pts = routeEdge(e, boxes);
    expect(pts[0][1]).toBe(boxes.pb.y);
    expect(pts[pts.length - 1][1]).toBe(boxes.hb.y + boxes.hb.h);
  });
});

describe('written answers', () => {
  it('lists every role with its classes, the way the exam asks', () => {
    const builder = GUIDE_PATTERNS.find((p) => p.id === 'builder')!;
    expect(answerText(builder, names)).toBe([
      'Builder Pattern',
      '- Director: HomeDirector',
      '- Abstract Builder: HomeBuilder',
      '- Concrete Builders: BasicHomeBuilder, PoolHomeBuilder, GarageHomeBuilder, DeckHomeBuilder',
      '- Product: Home',
    ].join('\n'));
  });

  it('includes method roles but leaves out undrawn optional ones', () => {
    const template = answerText(GUIDE_PATTERNS.find((p) => p.id === 'template')!, names);
    expect(template).toContain('- Template method: build() {final}');
    const command = answerText(GUIDE_PATTERNS.find((p) => p.id === 'command')!, names);
    expect(command).not.toContain('Client');
  });

  it('labels a single class with the singular role name', () => {
    const roles = rolesByClass(GUIDE_PATTERNS);
    expect(roles.pb).toEqual([{ pattern: 'builder', role: 'Concrete Builder' }]);
    expect(roles.hub.map((r) => r.pattern).sort()).toEqual(['adapter', 'facade', 'singleton']);
  });
});
