import { describe, expect, it } from 'vitest';
import { Rng } from '../src/generator/rng';

describe('Rng', () => {
  it('is deterministic for the same seed and differs across seeds', () => {
    const a = new Rng('alpha'), b = new Rng('alpha'), c = new Rng('beta');
    const xa = Array.from({ length: 100 }, () => a.next());
    const xb = Array.from({ length: 100 }, () => b.next());
    const xc = Array.from({ length: 100 }, () => c.next());
    expect(xa).toEqual(xb);
    expect(xa).not.toEqual(xc);
    expect(xa.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it('int(3,5) yields only 3..5 and each value at least once', () => {
    const r = new Rng('ints');
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) seen.add(r.int(3, 5));
    expect([...seen].sort()).toEqual([3, 4, 5]);
  });

  it('derive is deterministic and label-dependent', () => {
    const r = new Rng('root');
    expect(r.derive('a').next()).toBe(new Rng('root').derive('a').next());
    expect(r.derive('a').next()).not.toBe(r.derive('b').next());
  });

  it('pick, shuffle and chance behave', () => {
    const r = new Rng('misc');
    const xs = [1, 2, 3, 4, 5];
    expect(xs).toContain(r.pick(xs));
    const s = r.shuffle(xs);
    expect([...s].sort()).toEqual(xs);
    expect(xs).toEqual([1, 2, 3, 4, 5]);
    expect(r.chance(0)).toBe(false);
    expect(r.chance(1)).toBe(true);
  });
});
