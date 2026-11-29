import { DOMAINS, type Domain } from '../domains/domains';
import { PATTERNS, type PatternName } from '../model/answer';

export type Size = 'small' | 'medium' | 'large' | 'exam';
export type TrapLevel = 'none' | 'some' | 'many';

export interface GenOptions {
  seed: string;
  size: Size;
  traps: TrapLevel;
  pool: PatternName[];
  domain: Domain | 'random';
  overlap: boolean;
}

export const SIZES: readonly Size[] = ['small', 'medium', 'large', 'exam'];
export const TRAP_LEVELS: readonly TrapLevel[] = ['none', 'some', 'many'];

/**
 * Pattern counts are from the spec. Class ranges are wider than the spec's "~" figures because a single
 * pattern instance already averages 7–9 classes (see ledger ruling).
 */
export const SIZE_SPEC: Record<Size, { patterns: [number, number]; classes: [number, number] }> = {
  small: { patterns: [3, 3], classes: [15, 30] },
  medium: { patterns: [5, 5], classes: [26, 48] },
  large: { patterns: [7, 7], classes: [40, 68] },
  exam: { patterns: [8, 9], classes: [55, 90] },
};

export const TRAP_COUNT: Record<TrapLevel, [number, number]> = { none: [0, 0], some: [1, 2], many: [3, 4] };

export function randomSeed(): string {
  return Math.random().toString(36).slice(2, 10).padEnd(6, '0');
}

export const DEFAULT_OPTIONS: GenOptions = {
  seed: '',
  size: 'large',
  traps: 'some',
  pool: [...PATTERNS],
  domain: 'random',
  overlap: true,
};

export function parseOptions(query: string): GenOptions {
  const q = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
  const seed = q.get('seed') ?? '';
  const size = q.get('size') as Size;
  const traps = q.get('traps') as TrapLevel;
  const domain = q.get('domain') as Domain;
  const pool = (q.get('pool') ?? '').split(',').map((s) => s.trim()).filter((p): p is PatternName => (PATTERNS as readonly string[]).includes(p));
  const overlap = q.get('overlap');
  return {
    seed: /^[A-Za-z0-9_-]{1,40}$/.test(seed) ? seed : randomSeed(),
    size: SIZES.includes(size) ? size : DEFAULT_OPTIONS.size,
    traps: TRAP_LEVELS.includes(traps) ? traps : DEFAULT_OPTIONS.traps,
    pool: pool.length ? [...new Set(pool)] : [...PATTERNS],
    domain: DOMAINS.includes(domain) ? domain : 'random',
    overlap: overlap === '0' ? false : true,
  };
}

/** Repair options from storage or elsewhere: invalid fields fall back to defaults, a missing seed is invented. */
export function sanitizeOptions(partial: Partial<GenOptions>): GenOptions {
  const merged = { ...DEFAULT_OPTIONS, ...partial };
  const pool = (Array.isArray(merged.pool) ? merged.pool : []).filter((p): p is PatternName => (PATTERNS as readonly string[]).includes(p));
  return parseOptions(serializeOptions({ ...merged, pool: pool.length ? pool : [...PATTERNS], seed: String(merged.seed ?? '') }));
}

export function serializeOptions(o: GenOptions): string {
  const q = new URLSearchParams();
  q.set('seed', o.seed);
  q.set('size', o.size);
  q.set('traps', o.traps);
  if (o.pool.length !== PATTERNS.length) q.set('pool', o.pool.join(','));
  q.set('domain', o.domain);
  q.set('overlap', o.overlap ? '1' : '0');
  return q.toString();
}
