import type { AnswerKey, PatternName, Trap } from '../model/answer';

export interface UserTag {
  classId: string;
  pattern: PatternName | 'Not a pattern';
  instance: number;
  role: string;
}

/** expected === NOT_IN_INSTANCE marks a class the student wrongly added to a found instance. */
export const NOT_IN_INSTANCE = '(not part of this pattern)';

export interface RoleResult { classId: string; expected: string; given?: string; ok: boolean; trap?: Trap }

export interface GradeResult {
  /** possible = key instances + false-positive groups (each wrong group costs a point) */
  patternScore: { earned: number; possible: number };
  roleScore: { earned: number; possible: number };
  percent: number;
  matched: { instanceId: string; userGroup: number; roles: RoleResult[] }[];
  missed: { instanceId: string; clue: string }[];
  extras: { pattern: PatternName; classIds: string[]; trap?: Trap }[];
}

interface Group { pattern: PatternName; instance: number; roles: Map<string, string> }

export function grade(key: AnswerKey, tags: UserTag[], clues: Partial<Record<PatternName, string>>): GradeResult {
  const groups = new Map<string, Group>();
  for (const t of tags) {
    if (t.pattern === 'Not a pattern') continue;
    const k = `${t.pattern}#${t.instance}`;
    const g = groups.get(k) ?? { pattern: t.pattern, instance: t.instance, roles: new Map() };
    g.roles.set(t.classId, t.role);
    groups.set(k, g);
  }

  const matched: GradeResult['matched'] = [];
  const missed: GradeResult['missed'] = [];
  const used = new Set<string>();
  let roleEarned = 0, rolePossible = 0;

  // one-to-one greedy matching per pattern: largest class overlap first, ties → lower group number
  const pairs: { inst: number; gk: string; overlap: number; num: number }[] = [];
  key.instances.forEach((inst, i) => {
    for (const [gk, g] of groups) {
      if (g.pattern !== inst.pattern) continue;
      const overlap = Object.keys(inst.roles).filter((id) => g.roles.has(id)).length;
      if (overlap > 0) pairs.push({ inst: i, gk, overlap, num: g.instance });
    }
  });
  pairs.sort((a, b) => b.overlap - a.overlap || a.num - b.num || a.inst - b.inst);
  const instMatch = new Map<number, string>();
  for (const p of pairs) {
    if (instMatch.has(p.inst) || used.has(p.gk)) continue;
    instMatch.set(p.inst, p.gk);
    used.add(p.gk);
  }

  key.instances.forEach((inst, i) => {
    const entries = Object.entries(inst.roles);
    rolePossible += entries.length;
    const gk = instMatch.get(i);
    if (!gk) {
      missed.push({ instanceId: inst.id, clue: clues[inst.pattern] ?? '' });
      return;
    }
    const g = groups.get(gk)!;
    const roles: RoleResult[] = entries.map(([classId, expected]) => {
      const given = g.roles.get(classId);
      return { classId, expected, given, ok: given === expected };
    });
    // classes the student folded into this instance that do not belong to it each cost a role point
    for (const [classId, given] of g.roles) {
      if (inst.roles[classId]) continue;
      const trap = key.traps.find((t) => t.classIds.includes(classId));
      roles.push({ classId, expected: NOT_IN_INSTANCE, given, ok: false, trap });
      rolePossible++;
    }
    roleEarned += roles.filter((r) => r.ok).length;
    matched.push({ instanceId: inst.id, userGroup: g.instance, roles });
  });

  const extras: GradeResult['extras'] = [];
  for (const [gk, g] of groups) {
    if (used.has(gk)) continue;
    const classIds = [...g.roles.keys()];
    const trap = key.traps.find((t) => t.classIds.some((id) => classIds.includes(id)));
    extras.push({ pattern: g.pattern, classIds, trap });
  }

  const patternScore = { earned: matched.length, possible: key.instances.length + extras.length };
  const roleScore = { earned: roleEarned, possible: rolePossible };
  const totalPossible = patternScore.possible + roleScore.possible;
  const percent = totalPossible ? Math.round((100 * (patternScore.earned + roleScore.earned)) / totalPossible) : 100;
  return { patternScore, roleScore, percent, matched, missed, extras };
}
