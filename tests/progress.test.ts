import { describe, expect, it } from 'vitest';
import { checkProgress, tagKey, type UserTag } from '../src/quiz/grade';
import type { AnswerKey, PatternInstance } from '../src/model/answer';

const strategy: PatternInstance = { id: 'i1', pattern: 'Strategy', variant: 'single', themeId: 't', roles: { ctx: 'Context', s: 'Strategy', a: 'Concrete Strategy', b: 'Concrete Strategy' } };
const facade: PatternInstance = { id: 'i2', pattern: 'Facade', variant: 'loose', themeId: 't', roles: { f: 'Facade', x: 'Subsystem', y: 'Subsystem', z: 'Subsystem' } };
const key: AnswerKey = { instances: [strategy, facade], traps: [] };

const tag = (classId: string, pattern: UserTag['pattern'], role: string, instance = 1): UserTag => ({ classId, pattern, instance, role });

describe('checkProgress', () => {
  it('counts found patterns and correct tagged roles without revealing untagged ones', () => {
    const tags = [tag('ctx', 'Strategy', 'Context'), tag('s', 'Strategy', 'Concrete Strategy')];
    const p = checkProgress(key, tags);
    expect(p.patternsFound).toBe(1);
    expect(p.patternsTotal).toBe(2);
    expect(p.rolesRight).toBe(1);
    expect(p.rolesTagged).toBe(2);
    expect(p.groups).toEqual([{ pattern: 'Strategy', instance: 1, isPattern: true, rolesRight: 1, rolesTagged: 2 }]);
    expect(p.tagStatus[tagKey(tags[0])]).toBe('right');
    expect(p.tagStatus[tagKey(tags[1])]).toBe('wrong');
  });

  it('a group that is not a real pattern is marked wrong as a whole', () => {
    const tags = [tag('x', 'Strategy', 'Context'), tag('y', 'Strategy', 'Strategy')];
    const p = checkProgress(key, tags);
    expect(p.patternsFound).toBe(0);
    expect(p.groups[0]).toMatchObject({ pattern: 'Strategy', isPattern: false, rolesRight: 0 });
    expect(Object.values(p.tagStatus)).toEqual(['wrong', 'wrong']);
  });

  it('a class added to a found pattern it does not belong to is marked wrong', () => {
    const tags = [tag('ctx', 'Strategy', 'Context'), tag('f', 'Strategy', 'Concrete Strategy')];
    const p = checkProgress(key, tags);
    expect(p.tagStatus[tagKey(tags[1])]).toBe('wrong');
    expect(p.rolesRight).toBe(1);
  });

  it("'Not a pattern' tags and empty tag lists are handled", () => {
    expect(checkProgress(key, []).rolesTagged).toBe(0);
    const p = checkProgress(key, [tag('zz', 'Not a pattern', '', 0)]);
    expect(p.groups).toEqual([]);
    expect(p.rolesTagged).toBe(0);
  });
});
