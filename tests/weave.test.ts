import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, SIZE_SPEC, type GenOptions, type Size } from '../src/generator/options';
import { generateDiagram, validateDiagram } from '../src/generator/weave';
import { DiagramBuilder } from '../src/model/diagram';
import { BACKBONES, DOMAINS } from '../src/domains/domains';

const opts = (o: Partial<GenOptions>): GenOptions => ({ ...DEFAULT_OPTIONS, ...o });

describe('DiagramBuilder.absorb', () => {
  it('copies classes with fresh ids and returns the id map', () => {
    const a = new DiagramBuilder();
    a.addClass('Car', 'class', [], []);
    const b = new DiagramBuilder();
    const x = b.addClass('Car', 'class', [], []);
    const y = b.addClass('Engine', 'class', [], []);
    b.relate('composition', x, y);
    b.note('hi', y);
    const map = a.absorb(b);
    const d = a.toDiagram();
    expect(d.classes.map((c) => c.id)).toEqual(['car', 'car_2', 'engine']);
    expect(map.get(x)).toBe('car_2');
    expect(d.relations[0]).toMatchObject({ from: 'car_2', to: 'engine' });
    expect(d.notes[0].attachedTo).toBe('engine');
  });
});

describe('backbones', () => {
  it('every domain has >=8 entities, >=4 utilities and unique names', () => {
    for (const dom of DOMAINS) {
      const bb = BACKBONES[dom];
      expect(bb.entities.length).toBeGreaterThanOrEqual(8);
      expect(bb.utilities.length).toBeGreaterThanOrEqual(4);
      const names = [...bb.entities.map((e) => e.name), ...bb.utilities.map((u) => u.name), bb.app.name];
      expect(new Set(names).size).toBe(names.length);
    }
  });
});

describe('generateDiagram', () => {
  for (const size of ['small', 'medium', 'large', 'exam'] as Size[]) {
    it(`${size}: 30 seeds generate valid diagrams within the size spec`, () => {
      for (let s = 0; s < 30; s++) {
        const d = generateDiagram(opts({ seed: `${size}-${s}`, size }));
        expect(validateDiagram(d), `${size}-${s}`).toEqual([]);
        const [cmin, cmax] = SIZE_SPEC[size].classes;
        expect(d.classes.length).toBeGreaterThanOrEqual(cmin);
        expect(d.classes.length).toBeLessThanOrEqual(cmax);
        const [pmin, pmax] = SIZE_SPEC[size].patterns;
        expect(d.answerKey.instances.length).toBeGreaterThanOrEqual(pmin);
        expect(d.answerKey.instances.length).toBeLessThanOrEqual(pmax);
        const t = d.answerKey.traps.length;
        expect(t >= 1 && t <= 2).toBe(true);
        expect(new Set(d.classes.map((c) => c.name)).size).toBe(d.classes.length);
      }
    });
  }

  it('trap levels control the number of traps', () => {
    for (let s = 0; s < 10; s++) {
      expect(generateDiagram(opts({ seed: `t${s}`, traps: 'none' })).answerKey.traps).toHaveLength(0);
      const many = generateDiagram(opts({ seed: `t${s}`, traps: 'many' })).answerKey.traps.length;
      expect(many >= 3 && many <= 4).toBe(true);
    }
  });

  it('is deterministic for the same options', () => {
    const o = opts({ seed: 'same', size: 'medium' });
    expect(JSON.stringify(generateDiagram(o))).toBe(JSON.stringify(generateDiagram(o)));
  });

  it('respects a chosen domain', () => {
    expect(generateDiagram(opts({ seed: 'dom', domain: 'coffee' })).domain).toBe('coffee');
  });

  it('a single-pattern pool at exam size repeats the pattern with different themes', () => {
    const d = generateDiagram(opts({ seed: 'drill', size: 'exam', pool: ['Strategy'] }));
    const inst = d.answerKey.instances;
    expect(inst.length >= 8 && inst.length <= 9).toBe(true);
    expect(inst.every((i) => i.pattern === 'Strategy')).toBe(true);
    expect(new Set(inst.map((i) => i.themeId)).size).toBeGreaterThanOrEqual(2);
  });

  it('with overlap on, some class plays roles in two instances', () => {
    let found = false;
    for (let s = 0; s < 50 && !found; s++) {
      const d = generateDiagram(opts({ seed: `ov${s}` }));
      const counts = new Map<string, number>();
      for (const i of d.answerKey.instances) for (const id of Object.keys(i.roles)) counts.set(id, (counts.get(id) ?? 0) + 1);
      found = [...counts.values()].some((n) => n >= 2);
    }
    expect(found).toBe(true);
  });

  it('with overlap off, no class plays roles in two instances', () => {
    for (let s = 0; s < 10; s++) {
      const d = generateDiagram(opts({ seed: `noov${s}`, overlap: false }));
      const ids = d.answerKey.instances.flatMap((i) => Object.keys(i.roles));
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
