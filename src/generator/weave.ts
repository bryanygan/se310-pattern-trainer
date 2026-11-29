import { BACKBONES, DOMAINS, type BackboneBank, type Domain } from '../domains/domains';
import { PATTERNS, type Diagram, type PatternInstance, type PatternName, type Trap, type TrapKind } from '../model/answer';
import { DiagramBuilder, isConnected } from '../model/diagram';
import { TEMPLATES } from '../patterns/index';
import { TRAPS } from '../traps/traps';
import { Rng } from './rng';
import { SIZE_SPEC, TRAP_COUNT, type GenOptions } from './options';
import { layoutDiagram, type Layout } from '../layout/elk';
import { checkGeometry } from '../layout/geometry';

export class GenerationError extends Error {}

export const MAX_ATTEMPTS = 20;

/** Backbone overhead scales with the diagram size so small diagrams aren't all scaffolding. */
const OVERHEAD: Record<GenOptions['size'], { core: number; util: [number, number] }> = {
  small: { core: 2, util: [1, 2] },
  medium: { core: 3, util: [2, 3] },
  large: { core: 4, util: [3, 5] },
  exam: { core: 5, util: [3, 5] },
};

const ENTRY_ROLES = ['Client', 'Context', 'Invoker', 'Director', 'Subject', 'Facade', 'Abstraction', 'Creator', 'Abstract Factory', 'Aggregate',
  'Component', 'Abstract Class', 'Singleton', 'Target', 'Command', 'Builder', 'Strategy', 'Iterator', 'Observer', 'Implementor', 'Product'];

interface Placed { inst: PatternInstance; ports: Partial<Record<string, string>> }

interface State {
  b: DiagramBuilder;
  rng: Rng;
  domain: Domain;
  bank: BackboneBank;
  placed: Placed[];
  traps: Trap[];
  /** backbone class name → id */
  backbone: Map<string, string>;
  appId: string;
  utilityIds: Set<string>;
}

/* ---------------- helpers ---------------- */

function rolesOf(st: State, classId: string): number {
  return st.placed.filter((p) => p.inst.roles[classId]).length;
}

function rekey(st: State, from: string, to: string): void {
  for (const p of st.placed) {
    if (p.inst.roles[from]) {
      if (!p.inst.roles[to]) p.inst.roles[to] = p.inst.roles[from];
      delete p.inst.roles[from];
    }
    for (const k of Object.keys(p.ports)) if (p.ports[k] === from) p.ports[k] = to;
  }
}

function diagramOf(st: State, seed: string): Diagram {
  return st.b.toDiagram({ seed, domain: st.domain, answerKey: { instances: st.placed.map((p) => p.inst), traps: st.traps } });
}

function instancesValid(st: State): boolean {
  const d = diagramOf(st, '');
  return st.placed.every((p) => TEMPLATES[p.inst.pattern].validate(d, p.inst).length === 0);
}

/** Add a backbone entity (and its parent chain first). */
function addEntity(st: State, name: string): string {
  const existing = st.backbone.get(name);
  if (existing) return existing;
  const spec = st.bank.entities.find((e) => e.name === name);
  if (!spec) throw new Error(`unknown entity ${name}`);
  const parentId = spec.parent ? addEntity(st, spec.parent) : undefined;
  const id = st.b.addClass(spec.name, spec.kind, spec.attrs, spec.methods);
  st.backbone.set(name, id);
  if (parentId) st.b.relate('generalization', id, parentId);
  return id;
}

function addUtility(st: State, name: string): string {
  const existing = st.backbone.get(name);
  if (existing) return existing;
  const u = st.bank.utilities.find((x) => x.name === name)!;
  const id = st.b.addClass(u.name, 'class', u.attrs, u.methods);
  st.backbone.set(name, id);
  st.utilityIds.add(id);
  return id;
}

function wireAssociations(st: State): void {
  const have = new Set(st.b.relations.map((r) => `${r.kind}|${r.from}|${r.to}`));
  for (const [from, to, kind, fm, tm] of st.bank.associations) {
    const f = st.backbone.get(from), t = st.backbone.get(to);
    if (!f || !t) continue;
    const key = `${kind}|${f}|${t}`;
    if (have.has(key)) continue;
    st.b.relate(kind, f, t, { fromMult: fm, toMult: tm });
    have.add(key);
  }
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------------- patterns ---------------- */

function placePattern(st: State, p: PatternName, idx: number, used: Map<PatternName, Set<string>>, overlap: boolean): void {
  const t = TEMPLATES[p];
  const usedSet = used.get(p) ?? new Set<string>();
  const real = t.themes.filter((th) => th.domains.length > 0);
  const inDomain = st.rng.shuffle(real.filter((th) => th.domains.includes(st.domain) && !usedSet.has(th.id)));
  const others = st.rng.shuffle(real.filter((th) => !th.domains.includes(st.domain) && !usedSet.has(th.id)));
  const reused = st.rng.shuffle(real.filter((th) => usedSet.has(th.id)));
  const candidates = [...inDomain, ...others, ...reused];
  const existingNames = () => new Map(st.b.classes.map((c) => [c.name, c.id]));
  const clientIds = () => new Set(st.placed.flatMap((pl) => Object.keys(pl.inst.roles).filter((id) => pl.inst.roles[id] === 'Client')));

  for (const allowRename of [false, true]) {
    for (const theme of candidates) {
      const variant = st.rng.pick(t.variantsFor(theme));
      const scratch = new DiagramBuilder();
      const res = t.build(scratch, theme, st.rng.derive(`p${idx}-${theme.id}-${variant}`), variant);
      const names = existingNames();
      const clients = clientIds();
      const shareClient: [string, string][] = [];
      let ok = true;
      for (const c of [...scratch.classes]) {
        const hit = names.get(c.name);
        if (!hit) continue;
        if (overlap && res.instance.roles[c.id] === 'Client' && clients.has(hit)) { shareClient.push([c.id, hit]); continue; }
        if (!allowRename) { ok = false; break; }
        const prefix = capital(theme.id.split('-')[1] ?? 'X');
        const renamed = `${prefix}${c.name}`;
        if (names.has(renamed) || scratch.hasClassNamed(renamed)) { ok = false; break; }
        scratch.renameType(c.name, renamed);
      }
      if (!ok) continue;
      const map = st.b.absorb(scratch);
      const inst: PatternInstance = { ...res.instance, id: st.b.uid('inst'), roles: {} };
      for (const [oldId, role] of Object.entries(res.instance.roles)) inst.roles[map.get(oldId)!] = role;
      const ports: Placed['ports'] = {};
      for (const [role, oldId] of Object.entries(res.ports)) if (oldId) ports[role] = map.get(oldId);
      st.placed.push({ inst, ports });
      for (const [oldId, keepId] of shareClient) {
        const newId = map.get(oldId)!;
        st.b.merge(keepId, newId);
        rekey(st, newId, keepId);
      }
      usedSet.add(theme.id);
      used.set(p, usedSet);
      return;
    }
  }
  throw new Error(`could not place ${p}`);
}

/**
 * Merge pattern ports into backbone classes so patterns live inside the system (spec §5 step 3).
 * Only semantically safe merges: a pattern's Client becomes the application class. (A Singleton is never
 * merged into a static utility class: the cheat sheet teaches that utility classes are not Singletons.)
 */
function mergePorts(st: State, overlap: boolean): void {
  for (const pl of st.rng.shuffle(st.placed)) {
    if (!st.rng.chance(0.5)) continue;
    const entries = Object.entries(pl.ports).filter((e): e is [string, string] =>
      !!e[1] && e[0] === 'Client' && st.b.classes.some((c) => c.id === e[1]));
    if (!entries.length) continue;
    const [, portId] = st.rng.pick(entries);
    if (rolesOf(st, portId) > 1) continue;
    const pool = [st.appId];
    const candidates = st.rng.shuffle(pool).filter((id) => {
      if (id === portId) return false;
      const n = rolesOf(st, id);
      if (n > (overlap ? 1 : 0)) return false;
      return !st.placed.some((x) => x.inst.roles[id] && (x === pl || x.inst.pattern === pl.inst.pattern));
    });
    for (const target of candidates.slice(0, 3)) {
      const snap = st.b.snapshot();
      const rolesSnap = JSON.stringify(st.placed.map((x) => [x.inst.roles, x.ports]));
      st.b.merge(target, portId);
      rekey(st, portId, target);
      if (instancesValid(st)) break;
      st.b.restore(snap);
      const back = JSON.parse(rolesSnap) as [Record<string, string>, Placed['ports']][];
      st.placed.forEach((x, i) => { x.inst.roles = back[i][0]; x.ports = back[i][1]; });
    }
  }
}

/** With overlap on, let one class be the Client of two patterns (a shared "app" class). */
function shareClients(st: State): void {
  const clients = st.placed.flatMap((pl) => Object.entries(pl.inst.roles).filter(([, r]) => r === 'Client').map(([id]) => ({ pl, id })));
  if (clients.length < 2 || !st.rng.chance(0.7)) return;
  const [a, b] = st.rng.shuffle(clients);
  if (a.pl === b.pl || a.id === b.id || a.pl.inst.pattern === b.pl.inst.pattern) return;
  if (rolesOf(st, a.id) > 1 || rolesOf(st, b.id) > 1) return;
  const snap = st.b.snapshot();
  const rolesSnap = JSON.stringify(st.placed.map((x) => [x.inst.roles, x.ports]));
  st.b.merge(a.id, b.id);
  rekey(st, b.id, a.id);
  if (instancesValid(st)) return;
  st.b.restore(snap);
  const back = JSON.parse(rolesSnap) as [Record<string, string>, Placed['ports']][];
  st.placed.forEach((x, i) => { x.inst.roles = back[i][0]; x.ports = back[i][1]; });
}

/* ---------------- traps ---------------- */

function placeTraps(st: State, count: number): void {
  const kinds = st.rng.shuffle(Object.keys(TRAPS) as TrapKind[]);
  for (const kind of kinds) {
    if (st.traps.length >= count) return;
    const scratch = new DiagramBuilder();
    const { trap, guess } = TRAPS[kind].build(scratch, st.domain, st.rng.derive(`trap-${kind}`));
    const names = new Set(st.b.classes.map((c) => c.name));
    if (scratch.classes.some((c) => names.has(c.name))) continue;
    const map = st.b.absorb(scratch);
    const g: Record<string, string> = {};
    for (const [id, r] of Object.entries(guess)) g[map.get(id)!] = r;
    st.traps.push({ ...trap, id: st.b.uid('trap'), classIds: trap.classIds.map((id) => map.get(id)!), guess: g });
  }
}

/* ---------------- connectivity ---------------- */

function connect(st: State): void {
  const ids = st.b.classes.map((c) => c.id);
  const adj = new Map(ids.map((id) => [id, new Set<string>()]));
  for (const r of st.b.relations) { adj.get(r.from)?.add(r.to); adj.get(r.to)?.add(r.from); }
  const comp = new Map<string, number>();
  let n = 0;
  for (const id of ids) {
    if (comp.has(id)) continue;
    const stack = [id];
    comp.set(id, n);
    while (stack.length) for (const x of adj.get(stack.pop()!) ?? []) if (!comp.has(x)) { comp.set(x, n); stack.push(x); }
    n++;
  }
  const main = comp.get(st.appId)!;
  for (let c = 0; c < n; c++) {
    if (c === main) continue;
    const members = ids.filter((id) => comp.get(id) === c);
    const roleOf = (id: string) => st.placed.map((p) => p.inst.roles[id]).find(Boolean);
    const trapFirst = st.traps.find((t) => members.includes(t.classIds[0]))?.classIds[0];
    const entry = ENTRY_ROLES.map((r) => members.find((id) => roleOf(id) === r)).find(Boolean) ?? trapFirst ?? members[0];
    st.b.relate('dependency', st.appId, entry);
  }
}

/* ---------------- main ---------------- */

/** One generation attempt; throws if this attempt cannot be completed. */
export function buildCandidate(opts: GenOptions, attempt: number): Diagram {
  const rng = new Rng(`${opts.seed}#${attempt}`);
  const domain: Domain = opts.domain === 'random' ? rng.pick(DOMAINS) : opts.domain;
  const bank = BACKBONES[domain];
  const spec = SIZE_SPEC[opts.size];
  const b = new DiagramBuilder();
  const st: State = { b, rng, domain, bank, placed: [], traps: [], backbone: new Map(), appId: '', utilityIds: new Set() };
  st.appId = b.addClass(bank.app.name, 'class', [], bank.app.methods);
  st.backbone.set(bank.app.name, st.appId);

  // core backbone
  for (const e of rng.shuffle(bank.entities).slice(0, OVERHEAD[opts.size].core)) addEntity(st, e.name);

  // patterns
  const pool: PatternName[] = opts.pool.length ? opts.pool : [...PATTERNS];
  // a narrowed pool is a drill: pattern sizes are fixed, so the class range becomes a cap, not a target
  const drill = pool.length < PATTERNS.length;
  const nPat = rng.int(spec.patterns[0], spec.patterns[1]);
  const order: PatternName[] = [];
  while (order.length < nPat) order.push(...rng.shuffle(pool));
  order.length = nPat;
  // exam diagrams may repeat a pattern, so students practise numbering instances #1 and #2
  if (opts.size === 'exam' && !drill && rng.chance(0.5)) order[nPat - 1] = rng.pick(order.slice(0, nPat - 1));
  const used = new Map<PatternName, Set<string>>();
  const DRILL_RESERVE = 8; // app + utilities + traps still to come
  for (const [i, p] of order.entries()) {
    const snap = b.snapshot();
    const placedLen = st.placed.length;
    placePattern(st, p, i, used, opts.overlap);
    if (drill && i > 0 && b.classes.length > spec.classes[1] - DRILL_RESERVE) {
      b.restore(snap);
      st.placed.length = placedLen;
      break;
    }
  }

  // fill backbone up to the target size
  const target = rng.int(spec.classes[0], spec.classes[1]);
  const [umin, umax] = OVERHEAD[opts.size].util;
  for (const u of rng.shuffle(bank.utilities).slice(0, rng.int(umin, Math.min(umax, bank.utilities.length)))) addUtility(st, u.name);
  // traps are counted into the size target
  const trapCount = rng.int(TRAP_COUNT[opts.traps][0], TRAP_COUNT[opts.traps][1]);
  placeTraps(st, trapCount);
  if (st.traps.length < trapCount) throw new Error('could not place traps');
  const taken = (name: string): boolean => !st.backbone.has(name) && b.hasClassNamed(name);
  const chainFree = (name: string): boolean => {
    const e = bank.entities.find((x) => x.name === name);
    return !!e && !taken(name) && (!e.parent || chainFree(e.parent));
  };
  for (const e of rng.shuffle(bank.entities)) {
    if (b.classes.length >= target) break;
    if (chainFree(e.name)) addEntity(st, e.name);
  }
  wireAssociations(st);

  if (opts.overlap) shareClients(st);
  mergePorts(st, opts.overlap);

  // Serializable lollipop (StudentRepo style)
  const ser = bank.entities.filter((e) => e.serializable && st.backbone.has(e.name) && b.classes.some((c) => c.id === st.backbone.get(e.name)));
  if (ser.length >= 2) b.lollipop('Serializable', rng.shuffle(ser).slice(0, 5).map((e) => st.backbone.get(e.name)!));

  connect(st);

  const tooSmall = !drill && b.classes.length < spec.classes[0];
  if (tooSmall || b.classes.length > spec.classes[1]) throw new Error(`size ${b.classes.length} out of range`);
  return diagramOf(st, opts.seed);
}

export function validateDiagram(d: Diagram): string[] {
  const out: string[] = [];
  for (const inst of d.answerKey.instances) {
    for (const r of TEMPLATES[inst.pattern].validate(d, inst)) out.push(`${inst.pattern} ${inst.id}: ${r}`);
  }
  for (const t of d.answerKey.traps) {
    const fake: PatternInstance = { id: t.id, pattern: t.looksLike, variant: 'classic', themeId: 'trap', roles: t.guess ?? {} };
    if (TEMPLATES[t.looksLike].validate(d, fake).length === 0) out.push(`trap ${t.kind} accidentally forms a real ${t.looksLike}`);
  }
  if (!isConnected(d)) out.push('diagram is not connected');
  const names = d.classes.map((c) => c.name);
  if (new Set(names).size !== names.length) out.push('duplicate class names');
  return out;
}

export function generateDiagram(opts: GenOptions): Diagram {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    let d: Diagram;
    try {
      d = buildCandidate(opts, attempt);
    } catch {
      continue;
    }
    if (validateDiagram(d).length === 0) return d;
  }
  throw new GenerationError(`Could not generate a valid diagram for seed "${opts.seed}" after ${MAX_ATTEMPTS} attempts.`);
}

/** Generate a diagram whose validators AND layout geometry both pass (same 20-attempt budget). */
export async function generateLaidOut(opts: GenOptions): Promise<{ diagram: Diagram; layout: Layout; attempts: number }> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    let d: Diagram;
    try {
      d = buildCandidate(opts, attempt);
    } catch {
      continue;
    }
    if (validateDiagram(d).length) continue;
    const layout = await layoutDiagram(d);
    if (checkGeometry(d, layout).length === 0) return { diagram: d, layout, attempts: attempt + 1 };
  }
  throw new GenerationError(`Could not generate a clean diagram for seed "${opts.seed}" after ${MAX_ATTEMPTS} attempts.`);
}
