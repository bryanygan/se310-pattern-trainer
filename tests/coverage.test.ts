import { describe, expect, it } from 'vitest';
import { DiagramBuilder } from '../src/model/diagram';
import { PATTERNS } from '../src/model/answer';
import { DOMAINS } from '../src/domains/domains';
import { Rng } from '../src/generator/rng';
import { TEMPLATES } from '../src/patterns/index';

const PLACEHOLDER = /^(Concrete(Strategy|Product|Creator|Decorator|Command|Observer|Component|Iterator|Collection|Builder|Factory|Implementor|Implementation|Subject)[A-Z0-9]?\d?|Adaptee|Adapter|Implementor|Abstraction|RefinedAbstraction\d?|Context|Client|Target|Receiver|Invoker|Director|Leaf|SubSystem[A-Z])$/;

describe('theme coverage', () => {
  it('every domain has a theme for every pattern', () => {
    for (const p of PATTERNS) for (const d of DOMAINS) {
      expect(TEMPLATES[p].themes.some((t) => t.domains.includes(d)), `${p} x ${d}`).toBe(true);
    }
  });

  it('every pattern has a canonical theme with no domains', () => {
    for (const p of PATTERNS) expect(TEMPLATES[p].themes.filter((t) => t.id === 'canonical' && t.domains.length === 0)).toHaveLength(1);
  });

  it('real themes never generate raw GoF placeholder class names', () => {
    for (const p of PATTERNS) {
      const t = TEMPLATES[p];
      for (const th of t.themes.filter((x) => x.domains.length > 0)) {
        for (const v of t.variantsFor(th)) for (let s = 0; s < 5; s++) {
          const b = new DiagramBuilder();
          t.build(b, th, new Rng(`${th.id}${v}${s}`), v);
          for (const c of b.classes) expect(c.name, `${p}/${th.id}`).not.toMatch(PLACEHOLDER);
        }
      }
    }
  });

  it('no two themes of a pattern share the same class-name set', () => {
    for (const p of PATTERNS) {
      const t = TEMPLATES[p];
      const sets = t.themes.map((th) => {
        const b = new DiagramBuilder();
        t.build(b, th, new Rng('same'), t.variantsFor(th)[0]);
        return b.classes.map((c) => c.name).sort().join(',');
      });
      expect(new Set(sets).size, p).toBe(sets.length);
    }
  });
});

describe('placeholder detector sanity', () => {
  it('flags the canonical (GoF-named) themes, proving the check can fail', () => {
    let flagged = 0;
    for (const p of PATTERNS) {
      const t = TEMPLATES[p];
      const th = t.themes.find((x) => x.id === 'canonical')!;
      const b = new DiagramBuilder();
      t.build(b, th, new Rng('c'), t.variantsFor(th)[0]);
      if (b.classes.some((c) => PLACEHOLDER.test(c.name))) flagged++;
    }
    expect(flagged).toBeGreaterThanOrEqual(12);
  });
});
