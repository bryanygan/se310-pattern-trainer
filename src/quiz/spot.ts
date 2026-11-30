import type { AnswerKey, PatternName, Trap } from '../model/answer';

/**
 * "Patterns only" quiz: the student clicks one class and names a pattern. If the class is in a real instance of
 * that pattern, the whole instance is found. No roles are asked for or graded.
 */
export interface SpotGuess {
  classId: string;
  pattern: PatternName;
  /** the instance this guess found; absent for wrong guesses and repeats */
  instanceId?: string;
  /** right pattern, but every instance of it containing this class was already found (not counted as wrong) */
  repeat?: boolean;
  /** for wrong guesses: the trap this class is part of, if any */
  trap?: Trap;
}

export const isWrong = (g: SpotGuess): boolean => !g.instanceId && !g.repeat;

/** Judge one guess against the key, given the guesses made so far. */
export function judgeSpot(key: AnswerKey, prior: SpotGuess[], classId: string, pattern: PatternName): SpotGuess {
  const found = new Set(prior.map((g) => g.instanceId).filter(Boolean));
  const matching = key.instances.filter((i) => i.pattern === pattern && i.roles[classId]);
  const fresh = matching.find((i) => !found.has(i.id));
  if (fresh) return { classId, pattern, instanceId: fresh.id };
  if (matching.length) return { classId, pattern, repeat: true };
  const trap = key.traps.find((t) => t.classIds.includes(classId) && t.looksLike === pattern)
    ?? key.traps.find((t) => t.classIds.includes(classId));
  return { classId, pattern, trap };
}

export interface SpotScore {
  found: number;
  total: number;
  wrong: number;
  /** found / (total + wrong): each wrong guess costs as much as a missed pattern */
  percent: number;
  foundIds: string[];
  missedIds: string[];
}

export function spotScore(key: AnswerKey, guesses: SpotGuess[]): SpotScore {
  const foundSet = new Set(guesses.map((g) => g.instanceId).filter((x): x is string => !!x));
  const foundIds = key.instances.filter((i) => foundSet.has(i.id)).map((i) => i.id);
  const missedIds = key.instances.filter((i) => !foundSet.has(i.id)).map((i) => i.id);
  const wrong = guesses.filter(isWrong).length;
  const total = key.instances.length;
  const denom = total + wrong;
  return { found: foundIds.length, total, wrong, percent: denom ? Math.round((100 * foundIds.length) / denom) : 100, foundIds, missedIds };
}
