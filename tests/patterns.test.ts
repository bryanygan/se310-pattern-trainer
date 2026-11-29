import { describe, expect, it } from 'vitest';
import { DiagramBuilder } from '../src/model/diagram';
import { OPTIONAL_ROLES, ROLES, type Diagram, type PatternInstance, type PatternName } from '../src/model/answer';
import { DOMAINS } from '../src/domains/domains';
import { Rng } from '../src/generator/rng';
import { TEMPLATES } from '../src/patterns/index';
import type { Theme } from '../src/patterns/types';

/** Build one instance into a fresh diagram. */
export function buildOne(p: PatternName, theme: Theme, variant: string, seed: string): { d: Diagram; inst: PatternInstance } {
  const b = new DiagramBuilder();
  const t = TEMPLATES[p]!;
  const { instance } = t.build(b, theme, new Rng(seed), variant);
  return { d: b.toDiagram({ answerKey: { instances: [instance], traps: [] } }), inst: instance };
}

function firstValid(p: PatternName, variant?: string): { d: Diagram; inst: PatternInstance } {
  const t = TEMPLATES[p]!;
  const theme = t.themes.find((th) => th.domains.length > 0 && (!variant || t.variantsFor(th).includes(variant)))!;
  return buildOne(p, theme, variant ?? t.variantsFor(theme)[0], 'neg');
}

const role = (inst: PatternInstance, r: string) => Object.keys(inst.roles).filter((id) => inst.roles[id] === r);

describe('pattern templates: positive sweep', () => {
  for (const p of Object.keys(TEMPLATES) as PatternName[]) {
    const t = TEMPLATES[p]!;
    it(`${p}: every theme x variant x seed validates (>=1000 builds)`, () => {
      const combos = t.themes.filter((th) => th.domains.length > 0)
        .flatMap((th) => t.variantsFor(th).map((v) => [th, v] as const));
      const seedsPer = Math.ceil(1000 / combos.length);
      let builds = 0;
      for (const [th, v] of combos) {
        for (let s = 0; s < seedsPer; s++) {
          const { d, inst } = buildOne(p, th, v, `${th.id}-${v}-${s}`);
          const reasons = t.validate(d, inst);
          if (reasons.length) throw new Error(`${p}/${th.id}/${v}/${s}: ${reasons.join('; ')}`);
          for (const r of Object.values(inst.roles)) expect(ROLES[p]).toContain(r);
          for (const r of ROLES[p]) {
            if (!OPTIONAL_ROLES.includes(r)) expect(Object.values(inst.roles), `${p} missing ${r}`).toContain(r);
          }
          for (const id of Object.keys(inst.roles)) expect(d.classes.some((c) => c.id === id)).toBe(true);
          builds++;
        }
      }
      expect(builds).toBeGreaterThanOrEqual(1000);
    });

    it(`${p}: every domain has at least one theme`, () => {
      for (const dom of DOMAINS) expect(t.themes.some((th) => th.domains.includes(dom)), `${p} has no theme for ${dom}`).toBe(true);
    });
  }
});

describe('pattern templates: negatives', () => {
  it('Strategy: removing Context->Strategy aggregation is rejected', () => {
    const { d, inst } = firstValid('Strategy');
    const ctx = role(inst, 'Context')[0];
    d.relations = d.relations.filter((r) => !(r.from === ctx && r.kind === 'aggregation'));
    expect(TEMPLATES['Strategy']!.validate(d, inst).join(' ')).toMatch(/aggregate/i);
  });

  it('Strategy: a strategy with two algorithms is rejected', () => {
    const { d, inst } = firstValid('Strategy');
    const s = d.classes.find((c) => c.id === role(inst, 'Strategy')[0])!;
    s.methods.push({ ...s.methods.find((m) => m.isAbstract || s.kind === 'interface')!, name: 'secondAlgorithm' });
    expect(TEMPLATES['Strategy']!.validate(d, inst).join(' ')).toMatch(/single algorithm/i);
  });

  it('Bridge: a concrete implementor missing a method is rejected', () => {
    const { d, inst } = firstValid('Bridge');
    const ci = d.classes.find((c) => c.id === role(inst, 'Concrete Implementor')[0])!;
    ci.methods.pop();
    expect(TEMPLATES['Bridge']!.validate(d, inst).join(' ')).toMatch(/must implement all/i);
  });

  it('Adapter: an adaptee inside the Target hierarchy is rejected', () => {
    const { d, inst } = firstValid('Adapter');
    const target = role(inst, 'Target')[0];
    const adaptee = role(inst, 'Adaptee')[0];
    d.relations.push({ id: 'x', kind: 'generalization', from: adaptee, to: target });
    expect(TEMPLATES['Adapter']!.validate(d, inst).join(' ')).toMatch(/Adaptee must not be in the Target hierarchy/);
  });

  it('Facade: a subsystem of one class is rejected', () => {
    const { d, inst } = firstValid('Facade');
    const subs = role(inst, 'Subsystem');
    for (const s of subs.slice(1)) delete inst.roles[s];
    expect(TEMPLATES['Facade']!.validate(d, inst).join(' ')).toMatch(/at least 3 subsystem classes/);
  });
});

describe('creational negatives', () => {
  it('Factory Method: products without a hierarchy are rejected', () => {
    const { d, inst } = firstValid('Factory Method');
    const product = role(inst, 'Product')[0];
    d.relations = d.relations.filter((r) => r.to !== product || (r.kind !== 'generalization' && r.kind !== 'realization'));
    expect(TEMPLATES['Factory Method']!.validate(d, inst).join(' ')).toMatch(/products must form a hierarchy/);
  });

  it('Abstract Factory: a concrete factory missing a create method is rejected', () => {
    const { d, inst } = firstValid('Abstract Factory');
    const cf = d.classes.find((c) => c.id === role(inst, 'Concrete Factory')[0])!;
    cf.methods = cf.methods.slice(1);
    expect(TEMPLATES['Abstract Factory']!.validate(d, inst).join(' ')).toMatch(/every concrete factory must create one of each product/);
  });

  it('Abstract Factory: a client that does not receive the factory as a parameter is rejected', () => {
    const { d, inst } = firstValid('Abstract Factory');
    const cl = d.classes.find((c) => c.id === role(inst, 'Client')[0])!;
    for (const m of cl.methods) m.params = [];
    expect(TEMPLATES['Abstract Factory']!.validate(d, inst).join(' ')).toMatch(/client receives the factory as a parameter/);
  });

  it('Builder: removing Director->Builder aggregation is rejected', () => {
    const { d, inst } = firstValid('Builder');
    const dir = role(inst, 'Director')[0];
    d.relations = d.relations.filter((r) => !(r.from === dir && r.kind === 'aggregation'));
    expect(TEMPLATES['Builder']!.validate(d, inst).join(' ')).toMatch(/Director/);
  });

  it('Singleton: a public constructor is rejected', () => {
    const { d, inst } = firstValid('Singleton');
    const s = d.classes.find((c) => c.id === role(inst, 'Singleton')[0])!;
    s.methods.find((m) => m.name === s.name)!.visibility = '+';
    expect(TEMPLATES['Singleton']!.validate(d, inst).join(' ')).toMatch(/private constructor/);
  });

  it('Singleton: a non-static getInstance is rejected', () => {
    const { d, inst } = firstValid('Singleton');
    const s = d.classes.find((c) => c.id === role(inst, 'Singleton')[0])!;
    s.methods.find((m) => m.name === 'getInstance')!.isStatic = false;
    expect(TEMPLATES['Singleton']!.validate(d, inst).join(' ')).toMatch(/static/);
  });
});

describe('behavioral and composite negatives', () => {
  it('Decorator: a decorator that only aggregates Component is rejected', () => {
    const { d, inst } = firstValid('Decorator');
    const dec = role(inst, 'Decorator')[0];
    d.relations = d.relations.filter((r) => !(r.from === dec && (r.kind === 'generalization' || r.kind === 'realization')));
    expect(TEMPLATES['Decorator']!.validate(d, inst).join(' ')).toMatch(/Decorator must both inherit from and aggregate Component/);
  });

  it('Observer: an observer without update is rejected', () => {
    const { d, inst } = firstValid('Observer');
    const o = d.classes.find((c) => c.id === role(inst, 'Observer')[0])!;
    o.methods = o.methods.filter((m) => m.name !== 'update');
    expect(TEMPLATES['Observer']!.validate(d, inst).join(' ')).toMatch(/update/);
  });

  it('Composite: a composite that does not aggregate components is rejected', () => {
    const { d, inst } = firstValid('Composite');
    const comp = role(inst, 'Composite')[0];
    d.relations = d.relations.filter((r) => !(r.from === comp && r.kind === 'aggregation'));
    expect(TEMPLATES['Composite']!.validate(d, inst).join(' ')).toMatch(/Composite must aggregate Components/);
  });

  it('Iterator: two collections with the same storage are rejected', () => {
    const { d, inst } = firstValid('Iterator', 'twoCollections');
    const [a, b] = role(inst, 'Concrete Aggregate').map((id) => d.classes.find((c) => c.id === id)!);
    b.attributes = a.attributes.map((m) => ({ ...m }));
    expect(TEMPLATES['Iterator']!.validate(d, inst).join(' ')).toMatch(/different internal storage/);
  });

  it('Command: a concrete command without a receiver link is rejected', () => {
    const { d, inst } = firstValid('Command');
    const cc = role(inst, 'Concrete Command');
    const rec = role(inst, 'Receiver');
    d.relations = d.relations.filter((r) => !(cc.includes(r.from) && rec.includes(r.to)) && !(rec.includes(r.from) && cc.includes(r.to)));
    const cmd = role(inst, 'Command')[0];
    d.relations = d.relations.filter((r) => !(r.from === cmd && rec.includes(r.to)) && !(rec.includes(r.from) && r.to === cmd));
    expect(TEMPLATES['Command']!.validate(d, inst).join(' ')).toMatch(/Receiver/);
  });

  it('Template Method: overriding the template method is rejected', () => {
    const { d, inst } = firstValid('Template Method');
    const abs = d.classes.find((c) => c.id === role(inst, 'Abstract Class')[0])!;
    const tm = abs.methods.find((m) => !m.isAbstract && m.name !== abs.name)!;
    const cc = d.classes.find((c) => c.id === role(inst, 'Concrete Class')[0])!;
    cc.methods.push({ ...tm });
    expect(TEMPLATES['Template Method']!.validate(d, inst).join(' ')).toMatch(/template method must not be overridden/);
  });
});
