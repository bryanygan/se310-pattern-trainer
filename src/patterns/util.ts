import type { Diagram, PatternInstance, PatternName } from '../model/answer';
import { ancestors, classById, type DiagramBuilder } from '../model/diagram';
import { parseMember, type ClassKind, type Member } from '../model/uml';
import type { Rng } from '../generator/rng';

export function newInstance(b: DiagramBuilder, pattern: PatternName, variant: string, themeId: string): PatternInstance {
  return { id: b.uid('inst'), pattern, variant, themeId, roles: {} };
}

export function withRole(inst: PatternInstance, role: string): string[] {
  return Object.keys(inst.roles).filter((id) => inst.roles[id] === role);
}

/** Pick between min and max distinct items (bounded by list length). */
export function pickN<T>(rng: Rng, xs: readonly T[], min: number, max: number): T[] {
  const n = Math.min(xs.length, rng.int(min, Math.min(max, xs.length)));
  return rng.shuffle(xs).slice(0, n);
}

/** Concrete override of an abstract signature string. */
export function concrete(sig: string): string {
  return sig.replace(/^(abstract\s+)+/, '');
}

export function abstractSig(sig: string): string {
  return `abstract ${concrete(sig)}`;
}

export function nameOf(sig: string): string {
  return parseMember(concrete(sig)).name;
}

/** `name(a, b)` call text from a signature. */
export function callText(sig: string): string {
  const m = parseMember(concrete(sig));
  return `${m.name}(${(m.params ?? []).map((p) => p.name).join(', ')})`;
}

export function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/** Abstract parent: either an interface (realization) or an abstract class (generalization). */
export function parentKind(rng: Rng, interfaceChance = 0.4): { kind: ClassKind; rel: 'realization' | 'generalization' } {
  return rng.chance(interfaceChance) ? { kind: 'interface', rel: 'realization' } : { kind: 'abstract', rel: 'generalization' };
}

/** Methods declared abstract (or any method of an interface). */
export function abstractOps(d: Diagram, id: string): Member[] {
  const c = classById(d, id);
  if (!c) return [];
  return c.methods.filter((m) => m.isAbstract || (c.kind === 'interface' && !m.isStatic));
}

/** Does class `id` (or one of its non-abstract ancestors' concrete impls) provide method `name` concretely? */
export function implementsMethod(d: Diagram, id: string, name: string): boolean {
  const own = classById(d, id);
  if (own?.methods.some((m) => m.name === name && !m.isAbstract) && own.kind !== 'interface') return true;
  return false;
}

export function isAbstractType(d: Diagram, id: string): boolean {
  const c = classById(d, id);
  return !!c && (c.kind === 'abstract' || c.kind === 'interface');
}

export function inHierarchyOf(d: Diagram, id: string, root: string): boolean {
  return id === root || ancestors(d, id).includes(root);
}

export class Reasons {
  readonly list: string[] = [];
  check(ok: boolean, msg: string): void {
    if (!ok) this.list.push(msg);
  }
}
