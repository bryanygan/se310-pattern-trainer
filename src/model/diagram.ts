import type { Domain } from '../domains/domains';
import type { AnswerKey, Diagram } from './answer';
import {
  memberToString, parseMember,
  type ClassKind, type ClassNode, type Lollipop, type Member, type Note, type Package, type Relation, type RelKind,
} from './uml';

function slug(name: string): string {
  return name.replace(/<.*$/, '').replace(/[^A-Za-z0-9]+/g, '').toLowerCase() || 'cls';
}

export interface RelOpts { fromMult?: string; toMult?: string; label?: string }

/** Mutable construction helper; templates, traps and weave all build through it. */
export class DiagramBuilder {
  classes: ClassNode[] = [];
  relations: Relation[] = [];
  notes: Note[] = [];
  lollipops: Lollipop[] = [];
  packages: Package[] = [];
  private counter = 0;

  uid(prefix: string): string {
    return `${prefix}${++this.counter}`;
  }

  addClass(name: string, kind: ClassKind, attrs: string[], methods: string[]): string {
    const base = slug(name);
    let id = base, n = 1;
    while (this.classes.some((c) => c.id === id)) id = `${base}_${++n}`;
    this.classes.push({ id, name, kind, attributes: attrs.map(parseMember), methods: methods.map(parseMember) });
    return id;
  }

  getClass(id: string): ClassNode {
    const c = this.classes.find((x) => x.id === id);
    if (!c) throw new Error(`no class ${id}`);
    return c;
  }

  hasClassNamed(name: string): boolean {
    return this.classes.some((c) => c.name === name);
  }

  addMembers(id: string, attrs: string[], methods: string[]): void {
    const c = this.getClass(id);
    const has = (list: Member[], m: Member) => list.some((x) => memberToString(x) === memberToString(m));
    for (const a of attrs.map(parseMember)) if (!has(c.attributes, a)) c.attributes.push(a);
    for (const m of methods.map(parseMember)) if (!has(c.methods, m)) c.methods.push(m);
  }

  relate(kind: RelKind, from: string, to: string, opts: RelOpts = {}): string {
    const id = this.uid('r');
    this.relations.push({ id, kind, from, to, ...opts });
    return id;
  }

  note(text: string, attachedTo?: string): string {
    const id = this.uid('n');
    this.notes.push({ id, text, attachedTo });
    return id;
  }

  lollipop(name: string, realizedBy: string[]): string {
    const existing = this.lollipops.find((l) => l.name === name);
    if (existing) {
      for (const r of realizedBy) if (!existing.realizedBy.includes(r)) existing.realizedBy.push(r);
      return existing.id;
    }
    const id = this.uid('l');
    this.lollipops.push({ id, name, realizedBy: [...realizedBy] });
    return id;
  }

  pkg(name: string, classIds: string[]): string {
    const id = this.uid('p');
    this.packages.push({ id, name, classIds: [...classIds] });
    return id;
  }

  /** Fold `dropId` into `keepId`: members (deduped), relations, notes, lollipops, packages. */
  merge(keepId: string, dropId: string): void {
    if (keepId === dropId) return;
    const keep = this.getClass(keepId), drop = this.getClass(dropId);
    const has = (list: Member[], m: Member) => list.some((x) => memberToString(x) === memberToString(m));
    for (const a of drop.attributes) if (!has(keep.attributes, a)) keep.attributes.push(a);
    for (const m of drop.methods) if (!has(keep.methods, m)) keep.methods.push(m);
    if (drop.kind === 'abstract' && keep.kind === 'class') keep.kind = 'abstract';
    this.classes = this.classes.filter((c) => c.id !== dropId);
    const swap = (x: string) => (x === dropId ? keepId : x);
    this.relations = this.relations
      .map((r) => ({ ...r, from: swap(r.from), to: swap(r.to) }))
      .filter((r) => r.kind === 'selfAssociation' || r.from !== r.to);
    // drop duplicate relations created by the merge
    const seen = new Set<string>();
    this.relations = this.relations.filter((r) => {
      const k = `${r.kind}|${r.from}|${r.to}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    for (const n of this.notes) if (n.attachedTo === dropId) n.attachedTo = keepId;
    for (const l of this.lollipops) l.realizedBy = [...new Set(l.realizedBy.map(swap))];
    for (const p of this.packages) p.classIds = [...new Set(p.classIds.map(swap))];
    if (drop.name !== keep.name) this.renameType(drop.name, keep.name);
  }

  /** Replace a class name everywhere it is used as a word: member types, params, constructors, note text. */
  renameType(oldName: string, newName: string): void {
    const re = new RegExp(`\\b${oldName.replace(/[^A-Za-z0-9_]/g, '')}\\b`, 'g');
    const fix = (s?: string) => (s ? s.replace(re, newName) : s);
    for (const c of this.classes) {
      if (c.name === oldName) c.name = newName;
      for (const m of [...c.attributes, ...c.methods]) {
        m.type = fix(m.type);
        if (m.name === oldName) m.name = newName;
        for (const p of m.params ?? []) p.type = fix(p.type)!;
      }
      // a merged class may now carry duplicate members (e.g. two constructors that became identical)
      const seen = new Set<string>();
      c.methods = c.methods.filter((m) => { const k = memberToString(m); if (seen.has(k)) return false; seen.add(k); return true; });
    }
    for (const n of this.notes) n.text = fix(n.text)!;
  }

  /** Copy everything from `other` into this builder with fresh ids; returns old id → new id. */
  absorb(other: DiagramBuilder): Map<string, string> {
    const map = new Map<string, string>();
    for (const c of other.classes) {
      const base = slug(c.name);
      let id = base, n = 1;
      while (this.classes.some((x) => x.id === id)) id = `${base}_${++n}`;
      this.classes.push({ ...structuredClone(c), id });
      map.set(c.id, id);
    }
    const m = (x: string) => map.get(x) ?? x;
    for (const r of other.relations) this.relations.push({ ...r, id: this.uid('r'), from: m(r.from), to: m(r.to) });
    for (const n of other.notes) this.notes.push({ ...n, id: this.uid('n'), attachedTo: n.attachedTo ? m(n.attachedTo) : undefined });
    for (const l of other.lollipops) this.lollipop(l.name, l.realizedBy.map(m));
    for (const p of other.packages) this.pkg(p.name, p.classIds.map(m));
    return map;
  }

  snapshot(): string {
    return JSON.stringify({ c: this.classes, r: this.relations, n: this.notes, l: this.lollipops, p: this.packages, k: this.counter });
  }

  restore(snap: string): void {
    const s = JSON.parse(snap);
    this.classes = s.c; this.relations = s.r; this.notes = s.n; this.lollipops = s.l; this.packages = s.p; this.counter = s.k;
  }

  build(): Omit<Diagram, 'answerKey' | 'seed' | 'domain'> {
    return {
      classes: this.classes, relations: this.relations, notes: this.notes,
      lollipops: this.lollipops, packages: this.packages,
    };
  }

  toDiagram(meta: { seed?: string; domain?: Domain; answerKey?: AnswerKey } = {}): Diagram {
    return {
      ...structuredClone(this.build()),
      answerKey: meta.answerKey ?? { instances: [], traps: [] },
      seed: meta.seed ?? 'test',
      domain: meta.domain ?? 'vehicles',
    };
  }
}

/* ---------- graph queries (used by validators) ---------- */

const isHier = (k: RelKind) => k === 'generalization' || k === 'realization';
const isWhole = (k: RelKind) => k === 'aggregation' || k === 'composition';

export function classById(d: Diagram, id: string): ClassNode | undefined {
  return d.classes.find((c) => c.id === id);
}

export function parentsOf(d: Diagram, id: string): string[] {
  return d.relations.filter((r) => isHier(r.kind) && r.from === id).map((r) => r.to);
}

export function childrenOf(d: Diagram, id: string): string[] {
  return d.relations.filter((r) => isHier(r.kind) && r.to === id).map((r) => r.from);
}

export function descendants(d: Diagram, id: string): string[] {
  const out: string[] = [];
  const stack = [...childrenOf(d, id)];
  while (stack.length) {
    const c = stack.pop()!;
    if (out.includes(c)) continue;
    out.push(c);
    stack.push(...childrenOf(d, c));
  }
  return out;
}

export function ancestors(d: Diagram, id: string): string[] {
  const out: string[] = [];
  const stack = [...parentsOf(d, id)];
  while (stack.length) {
    const c = stack.pop()!;
    if (out.includes(c)) continue;
    out.push(c);
    stack.push(...parentsOf(d, c));
  }
  return out;
}

/** Classes that aggregate or compose `id`. */
export function wholesOf(d: Diagram, id: string): string[] {
  return d.relations.filter((r) => isWhole(r.kind) && r.to === id).map((r) => r.from);
}

/** Classes that `id` aggregates or composes. */
export function partsOf(d: Diagram, id: string): string[] {
  return d.relations.filter((r) => isWhole(r.kind) && r.from === id).map((r) => r.to);
}

/** Targets of dependency/association edges out of `id`. */
export function dependsOn(d: Diagram, id: string): string[] {
  return d.relations
    .filter((r) => (r.kind === 'dependency' || r.kind === 'association') && r.from === id)
    .map((r) => r.to);
}

/** Any edge (of any kind) between a and b, either direction. */
export function linked(d: Diagram, a: string, b: string): boolean {
  return d.relations.some((r) => (r.from === a && r.to === b) || (r.from === b && r.to === a));
}

export function relationsBetween(d: Diagram, from: string, to: string): Relation[] {
  return d.relations.filter((r) => r.from === from && r.to === to);
}

export function methodsOf(d: Diagram, id: string): Member[] {
  return classById(d, id)?.methods ?? [];
}

export function attributesOf(d: Diagram, id: string): Member[] {
  return classById(d, id)?.attributes ?? [];
}

export function hasMethod(d: Diagram, id: string, name: string): boolean {
  return methodsOf(d, id).some((m) => m.name === name);
}

export function abstractMethods(d: Diagram, id: string): Member[] {
  const c = classById(d, id);
  if (!c) return [];
  return c.methods.filter((m) => m.isAbstract || c.kind === 'interface');
}

export function isConnected(d: Diagram): boolean {
  if (d.classes.length === 0) return true;
  const adj = new Map<string, Set<string>>(d.classes.map((c) => [c.id, new Set<string>()]));
  const link = (a: string, b: string) => { adj.get(a)?.add(b); adj.get(b)?.add(a); };
  for (const r of d.relations) link(r.from, r.to);
  for (const l of d.lollipops) for (let i = 1; i < l.realizedBy.length; i++) link(l.realizedBy[0], l.realizedBy[i]);
  const seen = new Set<string>([d.classes[0].id]);
  const stack = [d.classes[0].id];
  while (stack.length) {
    for (const n of adj.get(stack.pop()!) ?? []) if (!seen.has(n)) { seen.add(n); stack.push(n); }
  }
  return seen.size === d.classes.length;
}
