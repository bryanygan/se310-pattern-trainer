import { describe, expect, it } from 'vitest';
import { CATALOG, canonicalDiagram } from '../src/patterns/catalog';
import { PATTERNS, ROLES } from '../src/model/answer';
import { TEMPLATES } from '../src/patterns/index';

describe('catalog', () => {
  it('every pattern has a complete entry whose participants are real roles', () => {
    for (const p of PATTERNS) {
      const e = CATALOG[p];
      expect(e.intent.length).toBeGreaterThan(20);
      expect(e.clue.length).toBeGreaterThan(20);
      expect(e.participants.length).toBeGreaterThanOrEqual(2);
      for (const part of e.participants) expect(ROLES[p]).toContain(part);
      expect(e.mistakes.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('categories match the course recap table', () => {
    const byCat = (c: string) => PATTERNS.filter((p) => CATALOG[p].category === c).sort();
    expect(byCat('Creational')).toEqual(['Abstract Factory', 'Builder', 'Factory Method', 'Singleton']);
    expect(byCat('Behavioral')).toEqual(['Command', 'Iterator', 'Observer', 'Strategy', 'Template Method']);
    expect(byCat('Structural')).toEqual(['Adapter', 'Bridge', 'Composite', 'Decorator', 'Facade']);
  });

  it('canonical diagrams are valid instances of their pattern', () => {
    for (const p of PATTERNS) {
      const d = canonicalDiagram(p);
      expect(TEMPLATES[p].validate(d, d.answerKey.instances[0]), p).toEqual([]);
    }
  });
});
