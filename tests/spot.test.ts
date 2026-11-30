import { describe, expect, it } from 'vitest';
import type { AnswerKey } from '../src/model/answer';
import { judgeSpot, spotScore, type SpotGuess } from '../src/quiz/spot';

const key: AnswerKey = {
  instances: [
    { id: 's1', pattern: 'Strategy', variant: '', themeId: '', roles: { ctx: 'Context', st: 'Strategy', a: 'Concrete Strategy' } },
    { id: 's2', pattern: 'Strategy', variant: '', themeId: '', roles: { ctx: 'Context', st2: 'Strategy' } },
    { id: 'o1', pattern: 'Observer', variant: '', themeId: '', roles: { subj: 'Subject', obs: 'Observer' } },
  ],
  traps: [{ id: 't1', kind: 'multiAlgorithmStrategy', looksLike: 'Strategy', classIds: ['calc'], explanation: 'one class, many algorithms' }],
};

function play(...moves: [string, Parameters<typeof judgeSpot>[3]][]): SpotGuess[] {
  const out: SpotGuess[] = [];
  for (const [c, p] of moves) out.push(judgeSpot(key, out, c, p));
  return out;
}

describe('judgeSpot', () => {
  it('finds the whole instance from any one of its classes', () => {
    expect(play(['a', 'Strategy'])[0].instanceId).toBe('s1');
  });

  it('a class shared by two instances of the pattern finds the next unfound one, then repeats', () => {
    const g = play(['ctx', 'Strategy'], ['ctx', 'Strategy'], ['st', 'Strategy']);
    expect(g.map((x) => x.instanceId)).toEqual(['s1', 's2', undefined]);
    expect(g[2].repeat).toBe(true);
  });

  it('wrong pattern on a real class is wrong', () => {
    const [g] = play(['subj', 'Strategy']);
    expect(g.instanceId).toBeUndefined();
    expect(g.repeat).toBeUndefined();
  });

  it('wrong guesses on a trap class carry the trap', () => {
    expect(play(['calc', 'Strategy'])[0].trap?.id).toBe('t1');
  });
});

describe('spotScore', () => {
  it('counts found, wrong and missed; repeats are free', () => {
    const s = spotScore(key, play(['a', 'Strategy'], ['a', 'Strategy'], ['calc', 'Strategy'], ['obs', 'Observer']));
    expect(s).toMatchObject({ found: 2, total: 3, wrong: 1, foundIds: ['s1', 'o1'], missedIds: ['s2'] });
    expect(s.percent).toBe(50);
  });

  it('no guesses scores 0', () => {
    expect(spotScore(key, []).percent).toBe(0);
  });
});
