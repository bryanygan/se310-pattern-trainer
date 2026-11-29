import { beforeEach, describe, expect, it } from 'vitest';
import { loadHistory, patternAccuracy, saveAttempt, type Attempt } from '../src/ui/storage';
import { DEFAULT_OPTIONS } from '../src/generator/options';

class FakeStorage {
  data = new Map<string, string>();
  throwOnSet = false;
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.throwOnSet) throw new Error('quota'); this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

const attempt = (percent: number, perPattern: Attempt['perPattern']): Attempt => ({ seed: 's', options: { ...DEFAULT_OPTIONS, seed: 's' }, percent, perPattern, at: '2026-11-29T00:00:00Z' });

describe('storage', () => {
  let fake: FakeStorage;
  beforeEach(() => { fake = new FakeStorage(); (globalThis as any).localStorage = fake; });

  it('saves attempts and averages per-pattern accuracy', () => {
    saveAttempt(attempt(80, { Strategy: { found: 1, total: 1 }, Bridge: { found: 0, total: 1 } }));
    saveAttempt(attempt(60, { Strategy: { found: 1, total: 2 } }));
    saveAttempt(attempt(90, { Bridge: { found: 1, total: 1 } }));
    expect(loadHistory()).toHaveLength(3);
    const acc = patternAccuracy();
    expect(acc.Strategy).toBeCloseTo(2 / 3);
    expect(acc.Bridge).toBeCloseTo(1 / 2);
    expect(acc.Observer).toBeUndefined();
  });

  it('survives a throwing setItem and corrupt stored data', () => {
    fake.throwOnSet = true;
    expect(() => saveAttempt(attempt(50, {}))).not.toThrow();
    fake.throwOnSet = false;
    fake.data.set('se310-trainer-history', '{not json');
    expect(loadHistory()).toEqual([]);
  });

  it('keeps at most 200 attempts', () => {
    for (let i = 0; i < 205; i++) saveAttempt(attempt(i % 100, {}));
    expect(loadHistory()).toHaveLength(200);
  });
});
