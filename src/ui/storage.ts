import type { GenOptions } from '../generator/options';
import type { PatternName } from '../model/answer';

export interface Attempt {
  seed: string;
  options: GenOptions;
  percent: number;
  perPattern: Partial<Record<PatternName, { found: number; total: number }>>;
  at: string;
}

const KEY = 'se310-trainer-history';
const OPTS_KEY = 'se310-trainer-options';
const MAX = 200;

function store(): Storage | undefined {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage;
  } catch {
    return undefined;
  }
}

export function loadHistory(): Attempt[] {
  try {
    const raw = store()?.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAttempt(a: Attempt): void {
  try {
    const all = [...loadHistory(), a].slice(-MAX);
    store()?.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage full or disabled: history is a convenience, never fatal */
  }
}

/** found/total summed over all attempts, per pattern. Patterns never seen are absent. */
export function patternAccuracy(): Partial<Record<PatternName, number>> {
  const sums: Partial<Record<PatternName, { f: number; t: number }>> = {};
  for (const a of loadHistory()) {
    for (const [p, v] of Object.entries(a.perPattern ?? {}) as [PatternName, { found: number; total: number }][]) {
      const s = (sums[p] ??= { f: 0, t: 0 });
      s.f += v.found;
      s.t += v.total;
    }
  }
  const out: Partial<Record<PatternName, number>> = {};
  for (const [p, s] of Object.entries(sums) as [PatternName, { f: number; t: number }][]) if (s.t > 0) out[p] = s.f / s.t;
  return out;
}

export function loadSavedOptions(): Partial<GenOptions> | undefined {
  try {
    const raw = store()?.getItem(OPTS_KEY);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

export function saveOptions(o: GenOptions): void {
  try {
    store()?.setItem(OPTS_KEY, JSON.stringify({ ...o, seed: undefined }));
  } catch {
    /* ignore */
  }
}

export type Variant = 'roles' | 'patterns';
const VARIANT_KEY = 'se310-trainer-variant';

/** Which quiz the student last used: full role tagging, or patterns only. */
export function loadVariant(): Variant {
  try {
    return store()?.getItem(VARIANT_KEY) === 'patterns' ? 'patterns' : 'roles';
  } catch {
    return 'roles';
  }
}

export function saveVariant(v: Variant): void {
  try {
    store()?.setItem(VARIANT_KEY, v);
  } catch {
    /* ignore */
  }
}
