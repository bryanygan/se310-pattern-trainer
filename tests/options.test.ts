import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, parseOptions, serializeOptions, SIZE_SPEC } from '../src/generator/options';
import { PATTERNS } from '../src/model/answer';

describe('options', () => {
  it('round-trips through the URL query', () => {
    const o = { ...DEFAULT_OPTIONS, seed: 'abc123', size: 'exam' as const, traps: 'many' as const, pool: ['Strategy', 'Bridge'] as typeof DEFAULT_OPTIONS.pool, domain: 'coffee' as const, overlap: false };
    expect(parseOptions(serializeOptions(o))).toEqual(o);
  });

  it('falls back to defaults for garbage but keeps a usable seed', () => {
    const o = parseOptions('seed=abc&size=huge&traps=-3&pool=Nope&domain=mars&overlap=maybe');
    expect(o.seed).toBe('abc');
    expect(o.size).toBe(DEFAULT_OPTIONS.size);
    expect(o.traps).toBe(DEFAULT_OPTIONS.traps);
    expect(o.pool).toEqual([...PATTERNS]);
    expect(o.domain).toBe('random');
    expect(o.overlap).toBe(true);
  });

  it('invents a seed when none (or an unsafe one) is given', () => {
    expect(parseOptions('').seed).toMatch(/^[a-z0-9]{6,}$/);
    expect(parseOptions('seed=%3Cscript%3E').seed).toMatch(/^[a-z0-9]{6,}$/);
  });

  it('defaults: large, some traps, all patterns, random domain, overlap on', () => {
    expect(DEFAULT_OPTIONS).toMatchObject({ size: 'large', traps: 'some', domain: 'random', overlap: true });
    expect(DEFAULT_OPTIONS.pool).toHaveLength(14);
    expect(SIZE_SPEC.small.patterns).toEqual([3, 3]);
    expect(SIZE_SPEC.medium.patterns).toEqual([5, 5]);
    expect(SIZE_SPEC.large.patterns).toEqual([7, 7]);
    expect(SIZE_SPEC.exam.patterns).toEqual([8, 9]);
  });
});
