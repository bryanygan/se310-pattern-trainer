import { describe, expect, it } from 'vitest';
import { grade, type UserTag } from '../src/quiz/grade';
import type { AnswerKey, PatternInstance } from '../src/model/answer';

const strategyA: PatternInstance = { id: 'i1', pattern: 'Strategy', variant: 'single', themeId: 't', roles: { ctx: 'Context', s: 'Strategy', a: 'Concrete Strategy', b: 'Concrete Strategy' } };
const strategyB: PatternInstance = { id: 'i2', pattern: 'Strategy', variant: 'single', themeId: 't2', roles: { ctx2: 'Context', s2: 'Strategy', c: 'Concrete Strategy', d: 'Concrete Strategy' } };
const facade: PatternInstance = { id: 'i3', pattern: 'Facade', variant: 'loose', themeId: 't3', roles: { app: 'Client', f: 'Facade', x: 'Subsystem', y: 'Subsystem', z: 'Subsystem' } };
const command: PatternInstance = { id: 'i4', pattern: 'Command', variant: 'basic', themeId: 't4', roles: { app: 'Client', inv: 'Invoker', cmd: 'Command', c1: 'Concrete Command', c2: 'Concrete Command', r: 'Receiver' } };
const clues = { Strategy: 'Context aggregates one abstract algorithm.', Facade: 'One class fronting 3+ subsystem classes.', Command: 'Invoker holds a Command; commands call a Receiver.' } as Record<string, string>;

const tagsFor = (inst: PatternInstance, n: number): UserTag[] =>
  Object.entries(inst.roles).map(([classId, role]) => ({ classId, pattern: inst.pattern, instance: n, role }));

describe('grade', () => {
  it('perfect answers score 100%', () => {
    const key: AnswerKey = { instances: [strategyA, facade], traps: [] };
    const r = grade(key, [...tagsFor(strategyA, 1), ...tagsFor(facade, 1)], clues);
    expect(r.percent).toBe(100);
    expect(r.patternScore).toEqual({ earned: 2, possible: 2 });
    expect(r.roleScore).toEqual({ earned: 9, possible: 9 });
    expect(r.missed).toEqual([]);
    expect(r.extras).toEqual([]);
  });

  it('swapped instance numbers for two Strategies still score 100%', () => {
    const key: AnswerKey = { instances: [strategyA, strategyB], traps: [] };
    const r = grade(key, [...tagsFor(strategyA, 2), ...tagsFor(strategyB, 1)], clues);
    expect(r.percent).toBe(100);
  });

  it('a class in two instances earns both role points when tagged twice', () => {
    const key: AnswerKey = { instances: [facade, command], traps: [] };
    const r = grade(key, [...tagsFor(facade, 1), ...tagsFor(command, 1)], clues);
    expect(r.roleScore).toEqual({ earned: 11, possible: 11 });
    expect(r.percent).toBe(100);
  });

  it('swapping two roles keeps the pattern point but loses 2 role points', () => {
    const key: AnswerKey = { instances: [strategyA], traps: [] };
    const tags = tagsFor(strategyA, 1).map((t) => (t.classId === 'ctx' ? { ...t, role: 'Strategy' } : t.classId === 's' ? { ...t, role: 'Context' } : t));
    const r = grade(key, tags, clues);
    expect(r.patternScore).toEqual({ earned: 1, possible: 1 });
    expect(r.roleScore).toEqual({ earned: 2, possible: 4 });
    expect(r.matched[0].roles.filter((x) => !x.ok).map((x) => x.classId).sort()).toEqual(['ctx', 's']);
  });

  it('tagging a trap as its look-alike pattern shows up as an extra with the trap attached', () => {
    const key: AnswerKey = { instances: [strategyA], traps: [{ id: 't1', kind: 'wrapperFacade', looksLike: 'Facade', classIds: ['wf', 'mail'], explanation: 'Named like a Facade but it only wraps one class.' }] };
    const tags = [...tagsFor(strategyA, 1), { classId: 'wf', pattern: 'Facade' as const, instance: 1, role: 'Facade' }, { classId: 'mail', pattern: 'Facade' as const, instance: 1, role: 'Subsystem' }];
    const r = grade(key, tags, clues);
    expect(r.extras).toHaveLength(1);
    expect(r.extras[0].trap?.kind).toBe('wrapperFacade');
    expect(r.percent).toBeLessThan(100);
  });

  it('a missed instance is reported with the pattern clue', () => {
    const key: AnswerKey = { instances: [strategyA, facade], traps: [] };
    const r = grade(key, tagsFor(strategyA, 1), clues);
    expect(r.missed).toEqual([{ instanceId: 'i3', clue: clues.Facade }]);
    expect(r.patternScore).toEqual({ earned: 1, possible: 2 });
  });

  it("'Not a pattern' tags are never extras, and no tags at all scores 0", () => {
    const key: AnswerKey = { instances: [strategyA], traps: [] };
    expect(grade(key, [{ classId: 'zz', pattern: 'Not a pattern', instance: 1, role: '' }], clues).extras).toEqual([]);
    expect(grade(key, [], clues).percent).toBe(0);
  });

  it('extra wrong patterns lower the score even when everything else is right', () => {
    const key: AnswerKey = { instances: [strategyA], traps: [] };
    const r = grade(key, [...tagsFor(strategyA, 1), { classId: 'q', pattern: 'Observer', instance: 1, role: 'Subject' }], clues);
    expect(r.extras).toHaveLength(1);
    expect(r.percent).toBeLessThan(100);
  });
});
