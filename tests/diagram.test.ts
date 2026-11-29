import { describe, expect, it } from 'vitest';
import {
  DiagramBuilder, childrenOf, dependsOn, descendants, hasMethod, isConnected, parentsOf, partsOf, wholesOf, abstractMethods,
} from '../src/model/diagram';
import { PATTERNS, ROLES } from '../src/model/answer';
import { DOMAINS } from '../src/domains/domains';

describe('DiagramBuilder', () => {
  it('assigns stable slug ids and resolves collisions', () => {
    const b = new DiagramBuilder();
    expect(b.addClass('FuelTank', 'class', [], [])).toBe('fueltank');
    expect(b.addClass('FuelTank', 'class', [], [])).toBe('fueltank_2');
  });

  it('answers hierarchy queries', () => {
    const b = new DiagramBuilder();
    const v = b.addClass('Vehicle', 'abstract', [], ['abstract +move(): void']);
    const e = b.addClass('EnginePoweredVehicle', 'abstract', [], []);
    const c = b.addClass('Car', 'class', [], ['+move(): void']);
    b.relate('generalization', e, v);
    b.relate('generalization', c, e);
    const d = b.toDiagram();
    expect(parentsOf(d, c)).toEqual([e]);
    expect(childrenOf(d, v)).toEqual([e]);
    expect(descendants(d, v).sort()).toEqual([c, e].sort());
    expect(hasMethod(d, c, 'move')).toBe(true);
    expect(abstractMethods(d, v).map((m) => m.name)).toEqual(['move']);
  });

  it('answers aggregation and dependency queries', () => {
    const b = new DiagramBuilder();
    const ctx = b.addClass('Context', 'class', ['-strategy: Strategy'], []);
    const s = b.addClass('Strategy', 'interface', [], []);
    const cl = b.addClass('Client', 'class', [], []);
    b.relate('aggregation', ctx, s);
    b.relate('dependency', cl, ctx);
    const d = b.toDiagram();
    expect(partsOf(d, ctx)).toEqual([s]);
    expect(wholesOf(d, s)).toEqual([ctx]);
    expect(dependsOn(d, cl)).toEqual([ctx]);
  });

  it('merge moves relations, dedupes members and keeps the kept id', () => {
    const b = new DiagramBuilder();
    const a = b.addClass('Vehicle', 'class', ['-make: String'], ['+getMake(): String']);
    const ctx = b.addClass('Context', 'class', ['-make: String', '-strategy: Strategy'], ['+setStrategy(s: Strategy): void']);
    const s = b.addClass('Strategy', 'interface', [], []);
    b.relate('aggregation', ctx, s);
    b.merge(a, ctx);
    const d = b.toDiagram();
    expect(d.classes.map((c) => c.id)).toEqual([a, s]);
    const veh = d.classes.find((c) => c.id === a)!;
    expect(veh.attributes.map((m) => m.name)).toEqual(['make', 'strategy']);
    expect(veh.methods.map((m) => m.name)).toEqual(['getMake', 'setStrategy']);
    expect(partsOf(d, a)).toEqual([s]);
  });

  it('merge rewrites notes, lollipops and packages to the kept id', () => {
    const b = new DiagramBuilder();
    const a = b.addClass('A', 'class', [], []);
    const x = b.addClass('X', 'class', [], []);
    b.note('hello', x);
    b.lollipop('Serializable', [x]);
    b.pkg('Sub', [x]);
    b.merge(a, x);
    const d = b.toDiagram();
    expect(d.notes[0].attachedTo).toBe(a);
    expect(d.lollipops[0].realizedBy).toEqual([a]);
    expect(d.packages[0].classIds).toEqual([a]);
  });

  it('detects disconnected diagrams', () => {
    const b = new DiagramBuilder();
    const a = b.addClass('A', 'class', [], []);
    b.addClass('B', 'class', [], []);
    expect(isConnected(b.toDiagram())).toBe(false);
    b.relate('dependency', a, 'b');
    expect(isConnected(b.toDiagram())).toBe(true);
  });
});

describe('answer tables', () => {
  it('has the 14 patterns and roles for each', () => {
    expect(PATTERNS).toHaveLength(14);
    for (const p of PATTERNS) expect(ROLES[p].length).toBeGreaterThanOrEqual(2);
    expect(ROLES['Iterator']).toContain('Aggregate');
    expect(ROLES['Template Method']).toEqual(['Abstract Class', 'Concrete Class']);
    expect(ROLES['Observer']).toContain('Concrete Subject');
  });
  it('has 10 domains', () => {
    expect(DOMAINS).toHaveLength(10);
  });
});
