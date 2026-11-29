import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, SIZE_SPEC, sanitizeOptions, type Size } from '../src/generator/options';
import { generateDiagram } from '../src/generator/weave';
import { grade } from '../src/quiz/grade';
import { canonicalDiagram } from '../src/patterns/catalog';
import { PATTERNS, type Diagram, type PatternName, type TrapKind } from '../src/model/answer';
import { DiagramBuilder, ancestors, classById } from '../src/model/diagram';
import { abstractOps } from '../src/patterns/util';
import { TRAPS } from '../src/traps/traps';
import { DOMAINS, BACKBONES } from '../src/domains/domains';
import { Rng } from '../src/generator/rng';

/** Concrete classes must implement every abstract method they inherit (legal Java). */
function unimplemented(d: Diagram): string[] {
  const out: string[] = [];
  for (const c of d.classes.filter((x) => x.kind === 'class')) {
    const anc = ancestors(d, c.id).map((id) => classById(d, id)!);
    const needed = new Set(anc.flatMap((a) => abstractOps(d, a.id).map((m) => m.name)));
    const provided = new Set<string>(c.methods.map((m) => m.name));
    for (const a of anc) if (a.kind !== 'interface') for (const m of a.methods) if (!m.isAbstract) provided.add(m.name);
    for (const n of needed) if (!provided.has(n)) out.push(`${c.name} misses ${n}`);
  }
  return out;
}

describe('final review fixes', () => {
  it('every single-pattern drill generates at every size within the class cap', () => {
    for (const p of PATTERNS) for (const size of ['small', 'medium', 'large', 'exam'] as Size[]) {
      const d = generateDiagram({ ...DEFAULT_OPTIONS, seed: `drill-${p}-${size}`, size, pool: [p] });
      expect(d.answerKey.instances.length, `${p}/${size}`).toBeGreaterThanOrEqual(1);
      expect(d.answerKey.instances.length).toBeLessThanOrEqual(SIZE_SPEC[size].patterns[1]);
      expect(d.classes.length, `${p}/${size}`).toBeLessThanOrEqual(SIZE_SPEC[size].classes[1]);
      expect(d.answerKey.instances.every((i) => i.pattern === p)).toBe(true);
    }
  });

  it('two-pattern drills with heavy patterns generate', () => {
    for (const pool of [['Abstract Factory', 'Bridge'], ['Abstract Factory', 'Decorator'], ['Singleton', 'Template Method']] as PatternName[][]) {
      for (const size of ['small', 'large', 'exam'] as Size[]) {
        expect(() => generateDiagram({ ...DEFAULT_OPTIONS, seed: `two-${pool.join()}-${size}`, size, pool })).not.toThrow();
      }
    }
  });

  it('classes wrongly added to a found instance cost a role point and show trap explanations', () => {
    const key = {
      instances: [{ id: 'i1', pattern: 'Strategy' as const, variant: 'single', themeId: 't', roles: { ctx: 'Context', s: 'Strategy', a: 'Concrete Strategy', b: 'Concrete Strategy' } }],
      traps: [{ id: 'tr', kind: 'multiAlgorithmStrategy' as const, looksLike: 'Strategy' as const, classIds: ['trapKid'], explanation: 'This strategy bundles several algorithms.' }],
    };
    const tags = Object.entries(key.instances[0].roles).map(([classId, role]) => ({ classId, pattern: 'Strategy' as PatternName, instance: 1, role }));
    tags.push({ classId: 'trapKid', pattern: 'Strategy', instance: 1, role: 'Concrete Strategy' });
    const r = grade(key, tags, {});
    expect(r.percent).toBeLessThan(100);
    expect(r.roleScore).toEqual({ earned: 4, possible: 5 });
    const extra = r.matched[0].roles.find((x) => x.classId === 'trapKid')!;
    expect(extra.ok).toBe(false);
    expect(extra.trap?.kind).toBe('multiAlgorithmStrategy');
  });

  it('the cheat-sheet Factory Method is the classic GoF form with Concrete Creators', () => {
    const d = canonicalDiagram('Factory Method');
    expect(Object.values(d.answerKey.instances[0].roles)).toContain('Concrete Creator');
  });

  it('sanitizeOptions repairs empty or stale saved options, and an empty pool never hangs', () => {
    const o = sanitizeOptions({ pool: [] as PatternName[], size: 'giant' as Size, seed: '' });
    expect(o.pool).toHaveLength(14);
    expect(o.size).toBe('large');
    expect(o.seed.length).toBeGreaterThan(0);
    expect(sanitizeOptions({ pool: ['Nope' as PatternName, 'Bridge'] }).pool).toEqual(['Bridge']);
    expect(() => generateDiagram({ ...DEFAULT_OPTIONS, seed: 'empty', pool: [] })).not.toThrow();
  });

  it('full-pool exam diagrams sometimes repeat a pattern', () => {
    let repeats = 0;
    for (let s = 0; s < 30; s++) {
      const d = generateDiagram({ ...DEFAULT_OPTIONS, seed: `rep${s}`, size: 'exam' });
      const ps = d.answerKey.instances.map((i) => i.pattern);
      if (new Set(ps).size < ps.length) repeats++;
    }
    expect(repeats).toBeGreaterThanOrEqual(5);
  });

  it('traps never draw concrete classes with unimplemented abstract methods', () => {
    for (const kind of Object.keys(TRAPS) as TrapKind[]) for (const dom of DOMAINS) {
      const b = new DiagramBuilder();
      TRAPS[kind].build(b, dom, new Rng('legal'));
      expect(unimplemented(b.toDiagram()), `${kind}/${dom}`).toEqual([]);
    }
  });

  it('generated diagrams contain no concrete class with unimplemented abstract methods', () => {
    for (let s = 0; s < 20; s++) {
      const d = generateDiagram({ ...DEFAULT_OPTIONS, seed: `legal${s}` });
      expect(unimplemented(d), `legal${s}`).toEqual([]);
    }
  });

  it('a Singleton is never a static utility class', () => {
    const utils = new Set(DOMAINS.flatMap((dom) => BACKBONES[dom].utilities.map((u) => u.name)));
    for (let s = 0; s < 60; s++) {
      const d = generateDiagram({ ...DEFAULT_OPTIONS, seed: `sg${s}`, pool: ['Singleton', 'Strategy', 'Facade'], size: 'medium' });
      for (const i of d.answerKey.instances.filter((x) => x.pattern === 'Singleton')) {
        for (const [id, role] of Object.entries(i.roles)) if (role === 'Singleton') expect(utils.has(d.classes.find((c) => c.id === id)!.name)).toBe(false);
      }
    }
  });
});
