// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PATTERNS, ROLES } from '../src/model/answer';
import { TRAPS } from '../src/traps/traps';
import { FIELD_GUIDE, GIVEAWAYS, LADDER, NOTE_CLUES, PAIRS, SELF_TEST, TRAP_GUIDE } from '../src/guide/content';
import { openGuide, patternAnchor } from '../src/ui/guide';

const isPattern = (p: string) => (PATTERNS as readonly string[]).includes(p);
const isAnswer = (p: string) => isPattern(p) || p === 'Trap' || p === 'Not a pattern';

describe('guide content stays in step with the model', () => {
  it('has one field-guide entry per pattern', () => {
    expect(FIELD_GUIDE.map((g) => g.pattern).sort()).toEqual([...PATTERNS].sort());
  });

  it('teaches exactly the graded role names for every pattern', () => {
    for (const g of FIELD_GUIDE) {
      expect(g.roles.map((r) => r.role).sort(), g.pattern).toEqual([...ROLES[g.pattern]].sort());
    }
  });

  it('every entry is filled in and its drill partners are other real patterns', () => {
    for (const g of FIELD_GUIDE) {
      for (const k of ['tells', 'checklist', 'variants', 'notIt'] as const) expect(g[k].length, `${g.pattern}.${k}`).toBeGreaterThan(0);
      expect(g.confusers.length).toBeGreaterThan(0);
      for (const c of g.confusers) {
        expect(isPattern(c)).toBe(true);
        expect(c).not.toBe(g.pattern);
      }
    }
  });

  it('explains every trap the generator can place, as the pattern it imitates', () => {
    expect(TRAP_GUIDE.map((t) => t.kind).sort()).toEqual(Object.keys(TRAPS).sort());
    for (const t of TRAP_GUIDE) expect(t.looksLike).toBe(TRAPS[t.kind].looksLike);
  });

  it('only names real patterns in tables, ladder, pairs and the self-test', () => {
    for (const g of GIVEAWAYS) expect(isAnswer(g.pattern), g.signal).toBe(true);
    for (const n of NOTE_CLUES) expect(isPattern(n.pattern)).toBe(true);
    for (const r of LADDER) if (r.pattern) expect(isPattern(r.pattern)).toBe(true);
    for (const p of PAIRS) { expect(isPattern(p.a)).toBe(true); expect(isPattern(p.b)).toBe(true); }
    for (const s of SELF_TEST) expect(isAnswer(s.answer), s.q).toBe(true);
  });

  it('self-test includes traps and a non-pattern, not just patterns', () => {
    expect(SELF_TEST.some((s) => s.answer === 'Trap')).toBe(true);
    expect(SELF_TEST.some((s) => s.answer === 'Not a pattern')).toBe(true);
  });
});

describe('guide page', () => {
  beforeAll(() => {
    // don't draw the ~30 figures in jsdom: keep them queued as they would be off-screen
    (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
    (globalThis as { CSS?: unknown }).CSS ??= { escape: (s: string) => s };
  });
  afterEach(() => { document.body.innerHTML = ''; });

  it('renders every section and one article per pattern, and every in-page link has a target', () => {
    const el = openGuide({ theme: 'light' });
    const ids = ['start', 'notation', 'method', 'giveaways', 'ladder', 'pairs', 'patterns', 'traps', 'roles', 'selftest', 'checklist'];
    for (const id of ids) expect(el.querySelector(`#g-${id}`), id).not.toBeNull();
    expect(el.querySelectorAll('.g-pattern')).toHaveLength(PATTERNS.length);
    for (const p of PATTERNS) expect(el.querySelector(`#${patternAnchor(p)}`), p).not.toBeNull();
    for (const a of el.querySelectorAll<HTMLAnchorElement>('a[data-jump]')) {
      expect(el.querySelector(`#${a.dataset.jump}`), a.dataset.jump).not.toBeNull();
    }
  });

  it('drill buttons close the guide and hand over a focused option set', () => {
    let got: { pool: string[]; traps: string } | undefined;
    const el = openGuide({ theme: 'light', onDrill: (d) => { got = d; } });
    const btn = el.querySelector<HTMLButtonElement>(`#${patternAnchor('Decorator')} .g-drill`)!;
    btn.click();
    expect(document.querySelector('.guide')).toBeNull();
    expect(got?.pool[0]).toBe('Decorator');
    expect(got?.pool).toContain('Composite');
  });

  it('closes on Escape and reports it', () => {
    let closed = false;
    openGuide({ onClose: () => { closed = true; } });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closed).toBe(true);
    expect(document.querySelector('.guide')).toBeNull();
  });
});
