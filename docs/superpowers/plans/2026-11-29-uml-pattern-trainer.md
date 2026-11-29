# SE310 UML Pattern Trainer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-file web app that generates large StarUML-style class diagrams containing hidden design patterns (plus traps), lets the student tag pattern + role per class and grades them, and has a Study mode and cheat sheet.

**Architecture:** Pure TypeScript core (model → pattern templates with validators → weave into a diagram → ELK layout → SVG render → grading), vanilla-DOM UI on top. Everything deterministic from a seed so tests can sweep thousands of diagrams in Node.

**Tech Stack:** TypeScript 5, Vite 6, vite-plugin-singlefile, Vitest, elkjs (`elk.bundled.js`), Playwright (screenshots only).

**Spec:** `docs/superpowers/specs/2026-11-29-uml-pattern-trainer-design.md` — read it first; section numbers below refer to it.

## Global Constraints

- Output: `npm run build` produces exactly one file, `dist/index.html`, that works opened via `file://` (no network, no ES-module chunks).
- Patterns (14), with these exact display names: `Facade, Adapter, Strategy, Bridge, Factory Method, Abstract Factory, Decorator, Observer, Singleton, Iterator, Command, Builder, Template Method, Composite`.
- Role names are exactly those in spec §4's "Roles" column (they are what the quiz grades).
- Sizes: Small = 3 patterns ~20 classes; Medium = 5 / ~35; Large = 7 / ~50 (default); Exam = 8–9 / 55–70. Traps: 0 / 1–2 (default) / 3–4.
- Domains (10): Vehicles & City, Restaurant, Smart Home, Publishing, Maze Game, Survey & Test, Shopping & Payments, Document Processing, Weather Station, Coffee Shop.
- Generation retries: at most 20 derived seeds, then show an error and offer a new seed. Never display a diagram that failed a validator or geometry check.
- Font: Arial/Helvetica 12px for members, bold 13px for class names; text widths come from one char-width table (`src/layout/measure.ts`) used by both layout and render, so Node tests and the browser agree.
- No course material (slides, images, script text) is copied into the repo; catalog text is paraphrased.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Very long signatures** (e.g. `+GliderPlane(make: String, model: String, ... curDescent: int): GliderPlane`, ~110 chars): the box widens to fit, and no text overflows or overlaps neighbors → test in Task 9.
2. **Same pattern twice in one diagram** with the user numbering instances the opposite way from the key: score must still be 100% → test in Task 12.
3. **One class playing roles in two patterns** (e.g. Vehicle = Strategy Context + Bridge Abstraction): the tag panel accepts both tags and grading credits both → tests in Task 12 and Task 7.
4. **Pattern pool narrowed to 1–2 patterns at Exam size**: the generator repeats patterns with different themes instead of failing or hanging → test in Task 7.
5. **Garbage URL parameters** (`?seed=abc&size=huge&traps=-3`): fall back to defaults without throwing → test in Task 13.

---

## File Structure

```
package.json, tsconfig.json, vite.config.ts, vitest.config.ts, index.html
src/
  model/uml.ts          types + parseMember() + memberToString()
  model/diagram.ts      DiagramBuilder + graph queries used by validators
  model/answer.ts       PatternName, ROLES table, PatternInstance, Trap, AnswerKey
  generator/rng.ts      seeded PRNG
  generator/options.ts  GenOptions, defaults, URL parse/serialize
  domains/domains.ts    Domain enum + backbone banks (entities, utilities) per domain
  patterns/types.ts     PatternTemplate interface, BuildResult, Theme base
  patterns/<name>.ts    14 files: themes + build() + validate()
  patterns/index.ts     registry: PatternName → PatternTemplate
  patterns/catalog.ts   cheat-sheet text per pattern (paraphrased)
  traps/traps.ts        6 trap generators + explanations
  generator/weave.ts    generateDiagram(options) → Diagram (with retries)
  layout/measure.ts     textWidth(), classBoxSize()
  layout/elk.ts         layoutDiagram(diagram) → Promise<Layout>
  layout/geometry.ts    checkGeometry(diagram, layout) → GeometryIssue[]
  render/svg.ts         renderDiagram(diagram, layout, overlay) → SVGSVGElement
  render/markers.ts     SVG <defs> for triangle, diamonds, open arrow
  quiz/grade.ts         grade(answerKey, tags) → GradeResult
  ui/main.ts, ui/setup.ts, ui/viewport.ts, ui/tagPanel.ts, ui/results.ts,
  ui/study.ts, ui/cheatsheet.ts, ui/storage.ts, ui/styles.css
tests/   one *.test.ts per src module (same names)
scripts/snapshots.ts   Playwright screenshot script
```

---

### Task 1: Project scaffold + seeded RNG

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `.gitignore`, `src/generator/rng.ts`, `src/ui/main.ts` (placeholder that renders "UML Pattern Trainer")
- Test: `tests/rng.test.ts`

**Interfaces:**
- Produces: `class Rng { constructor(seed: string); next(): number /*[0,1)*/; int(min: number, max: number): number /*inclusive*/; pick<T>(xs: readonly T[]): T; shuffle<T>(xs: readonly T[]): T[]; chance(p: number): boolean; derive(label: string): Rng }`

- [ ] **Step 1:** `npm init -y`; install dev deps `typescript vite vite-plugin-singlefile vitest @types/node` and dep `elkjs`. Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`). `vite.config.ts` uses `viteSingleFile()`. `.gitignore`: `node_modules dist snapshots/out`.
- [ ] **Step 2: Write failing test** `tests/rng.test.ts`:
  - same seed → identical first 100 `next()` values; different seeds differ.
  - `int(3,5)` over 1000 draws only yields 3,4,5 and yields each at least once.
  - `derive('a')` is deterministic and differs from `derive('b')`.
- [ ] **Step 3:** Run `npx vitest run tests/rng.test.ts` → FAIL (module missing).
- [ ] **Step 4:** Implement `Rng` with a string hash (cyrb128) seeding sfc32.
- [ ] **Step 5:** Run tests → PASS; `npm run build` → `dist/index.html` exists and is the only file in `dist/`.
- [ ] **Step 6:** Commit `chore: scaffold vite+ts project with seeded rng`.

### Task 2: UML model, member parsing, DiagramBuilder, graph queries

**Files:**
- Create: `src/model/uml.ts`, `src/model/diagram.ts`, `src/model/answer.ts`, `src/domains/domains.ts` (only `type Domain` = `'vehicles'|'restaurant'|'smarthome'|'publishing'|'maze'|'survey'|'shopping'|'documents'|'weather'|'coffee'` and `DOMAINS` list in this task)
- Test: `tests/uml.test.ts`, `tests/diagram.test.ts`

**Interfaces:**
- Produces (uml.ts):
  - `type Visibility = '+'|'-'|'#'|'~'`
  - `interface Member { visibility; name: string; params?: {name: string; type: string}[]; type?: string; isStatic: boolean; isAbstract: boolean; isMethod: boolean }`
  - `type ClassKind = 'class'|'abstract'|'interface'`
  - `interface ClassNode { id: string; name: string; kind: ClassKind; attributes: Member[]; methods: Member[] }`
  - `type RelKind = 'generalization'|'realization'|'aggregation'|'composition'|'association'|'dependency'|'selfAssociation'`
  - `interface Relation { id: string; kind: RelKind; from: string; to: string; fromMult?: string; toMult?: string; label?: string }` — generalization/realization: from=child, to=parent; aggregation/composition: from=whole (diamond end); dependency/association: from=user, to=used.
  - `interface Note { id: string; text: string; attachedTo?: string }`
  - `interface Lollipop { id: string; name: string; realizedBy: string[] }`
  - `interface Package { id: string; name: string; classIds: string[] }` — a UML package frame (used by Facade's `packaged` variant for the "Complex System").
  - `parseMember(src: string): Member` — grammar: `[static ][abstract ]<vis><name>[(<p>: <T>, ...)][: <Type>]`. Examples that must parse: `"-strategy: Strategy"`, `"static -instance: Logger"`, `"abstract +doSomething(x: int): double"`, `"+Triple(val1: T, val2: T): Triple"`, `"+deserializeAll(): List<Car>"`, `"+fill(map: Map<String, List<Integer>>): void"` (commas inside generics must not split params).
  - `memberToString(m: Member): string` — inverse (without the static/abstract prefixes; those are styling).
- Produces (answer.ts):
  - `type PatternName` = union of the 14 display names; `const PATTERNS: readonly PatternName[]`
  - `const ROLES: Record<PatternName, readonly string[]>` — copied from spec §4 (Observer includes `'Concrete Subject'`; Iterator uses `'Aggregate'` and `'Concrete Aggregate'`; Template Method uses `'Abstract Class'` and `'Concrete Class'`).
  - `interface PatternInstance { id: string; pattern: PatternName; variant: string; themeId: string; roles: Record<string /*classId*/, string /*role*/> }`
  - `type TrapKind = 'wrapperFacade'|'ownCodeAdapter'|'multiAlgorithmStrategy'|'composedOfBridge'|'constructorFactory'|'overrideTemplate'`
  - `interface Trap { id: string; kind: TrapKind; looksLike: PatternName; classIds: string[]; explanation: string }`
  - `interface AnswerKey { instances: PatternInstance[]; traps: Trap[] }`
  - `interface Diagram { classes: ClassNode[]; relations: Relation[]; notes: Note[]; lollipops: Lollipop[]; packages: Package[]; answerKey: AnswerKey; seed: string; domain: Domain }`
- Produces (diagram.ts): `class DiagramBuilder { addClass(name: string, kind: ClassKind, attrs: string[], methods: string[]): string /*id*/; relate(kind: RelKind, from: string, to: string, opts?: {fromMult?, toMult?, label?}): string; note(text: string, attachedTo?: string): string; lollipop(name: string, realizedBy: string[]): string; pkg(name: string, classIds: string[]): string; merge(keepId: string, dropId: string): void /*moves members (dedupe by memberToString) and relations; drops self-loops created by the merge except selfAssociation*/; build(): Omit<Diagram,'answerKey'|'seed'|'domain'> }` and query functions over a diagram: `parentsOf(d, id)`, `childrenOf(d, id)`, `wholesOf(d, id)` (who aggregates/composes it), `partsOf(d, id)`, `dependsOn(d, id)`, `methodsOf(d, id)`, `hasMethod(d, id, name)`, `abstractMethods(d, id)`, `descendants(d, id)`, `isConnected(d)`.
  - Class ids are stable slugs of names (`Car` → `car`; collision → `car_2`).

- [ ] **Step 1: Failing tests** for every `parseMember` example above (assert visibility, name, params, type, isStatic, isAbstract), round-trip `memberToString(parseMember(s))` equals `s` minus prefixes; builder: two classes + generalization → `parentsOf` returns parent; `merge` moves relations and dedupes identical members; `isConnected` false for two unrelated classes.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the three files.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: uml model, member parser, diagram builder`.

### Task 3: Pattern template contract + Strategy, Bridge, Adapter, Facade

**Files:**
- Create: `src/patterns/types.ts`, `src/patterns/strategy.ts`, `bridge.ts`, `adapter.ts`, `facade.ts`, `src/patterns/index.ts`
- Test: `tests/patterns.test.ts` (shared harness, extended in Tasks 4–5)

**Interfaces:**
- Consumes: Task 2 types, `Rng`.
- Produces:
  - `interface Theme { id: string; domains: Domain[] }` — each pattern extends it with its own slot fields (names + member strings parsed by `parseMember`).
  - `interface BuildResult { instance: PatternInstance; ports: Partial<Record<string /*role*/, string /*classId*/>> }` — `ports` lists the roles weave may merge with backbone classes (e.g. Strategy: `Context`, `Client`; Bridge: `Abstraction`, `Client`; Adapter: `Client`; Facade: `Client`).
  - `interface PatternTemplate { name: PatternName; variants: readonly string[]; themes: readonly Theme[]; build(b: DiagramBuilder, theme: Theme, rng: Rng, variant: string): BuildResult; validate(d: Diagram, inst: PatternInstance): string[] /*empty = valid; else human-readable reasons*/ }`
  - `const TEMPLATES: Record<PatternName, PatternTemplate>` in `index.ts` (filled incrementally; Tasks 4–5 add the rest).
- Content rules for every template (spec §4 table is authoritative for structure):
  - Themes: ≥1 theme for every domain (a theme may list several domains). Names read like real code, e.g. Strategy/vehicles: Context `Vehicle`, Strategy `RoutePlanner` with `+planRoute(start: Triple<Integer>, end: Triple<Integer>): List<Triple<Integer>>`, concretes `ShortestRoutePlanner`, `ScenicRoutePlanner`, `EcoRoutePlanner`.
  - Concrete count: `rng.int(2, 4)` where the spec says "≥2".
  - Notes with code, as in the course diagrams (Strategy: `return strategy.doX(...)`; Adapter: `request(){ adaptee.specificRequest() }`; Facade: simplified method calling subsystem methods; Bridge: `impl.operationImpl()`).
  - Variants: Strategy `single`, `multiHierarchy` (2–3 independent strategy hierarchies in one Context); Bridge `withClient`, `noClient`; Adapter `single`, `adapteeHierarchy`, `multiAdapters`; Facade `packaged`, `loose`.

- [ ] **Step 1: Failing harness test** in `tests/patterns.test.ts`: for each registered template × each variant × each theme × enough seeds to reach ≥1,000 builds per pattern (spec §9): build into a fresh builder, `validate` returns `[]`; every role in `instance.roles` is in `ROLES[name]`; every role in `ROLES[name]` except `Client`/`Concrete Subject` appears at least once; every domain has ≥1 theme. Plus per-pattern negative tests that mutate a valid build and expect a specific reason:
  - Strategy: delete the Context→Strategy aggregation → reason mentions "aggregate".
  - Bridge: remove one method from a Concrete Implementor → "must implement all".
  - Adapter: make the Adaptee a child of the Target → "Adaptee must not be in the Target hierarchy".
  - Facade: reduce subsystem to 1 class → "at least 3 subsystem classes".
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement types, the four templates, registry.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: strategy, bridge, adapter, facade templates`.

### Task 4: Creational templates — Factory Method, Abstract Factory, Builder, Singleton

**Files:** Create `src/patterns/factoryMethod.ts`, `abstractFactory.ts`, `builder.ts`, `singleton.ts`; modify `src/patterns/index.ts`; extend `tests/patterns.test.ts`.

**Interfaces:** Consumes Task 3 contract. Ports: Factory Method `Client`; Abstract Factory `Client`; Builder `Client`, `Product`; Singleton `Client` and `Singleton` (a backbone service like `FSConfig` can become the Singleton).

Variants: Factory Method `variation` (Creator with one `createX()` per product, Client aggregates Creator — Final Review slide 12), `classic` (Concrete Creators override one `createProduct(): Product`); Abstract Factory `twoFamilies`, `threeFamilies`; Builder `standard`; Singleton `lazy`, `eager`, `threadSafe` (note text contains `synchronized`).

- [ ] **Step 1: Failing tests** (harness picks them up) + negatives:
  - Factory Method: replace `return new` products with constructor-only class (no product hierarchy) → "products must form a hierarchy".
  - Abstract Factory: delete one `createX` from one Concrete Factory → "every concrete factory must create one of each product"; remove the factory parameter from Client's operation → "client receives the factory as a parameter".
  - Builder: delete Director→Builder aggregation → reason mentions "Director".
  - Singleton: make constructor public → "private constructor"; `getInstance` non-static → "static".
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: creational pattern templates`.

### Task 5: Remaining templates — Decorator, Observer, Composite, Iterator, Command, Template Method

**Files:** Create `src/patterns/decorator.ts`, `observer.ts`, `composite.ts`, `iterator.ts`, `command.ts`, `templateMethod.ts`; modify `index.ts`; extend tests.

**Interfaces:** Ports: Decorator `Client`, `Concrete Component`; Observer `Subject`/`Concrete Subject`, `Concrete Observer`; Composite `Client`; Iterator `Client`, `Concrete Aggregate`; Command `Client`, `Receiver`; Template Method `Concrete Class`.

Variants: Decorator `abstractDecorator`, `interfaceComponent`; Observer `simple`, `abstractSubject`; Composite `tree`, `flock`; Iterator `oneCollection`, `twoCollections` (different storage types: one `-items: Item[]`, one `-items: List<Item>`); Command `basic`, `undo`, `macro`; Template Method `plain`, `hook`. Observer method-name sets: register/unregister/notifyObservers, add/remove/notify, subscribe/unsubscribe/publish, attach/detach/notify.

- [ ] **Step 1: Failing tests** + negatives:
  - Decorator: remove Decorator→Component generalization (keep aggregation) → "Decorator must both inherit from and aggregate Component".
  - Observer: remove `update` from Observer → "update".
  - Composite: remove the `0..*` aggregation → "Composite must aggregate Components".
  - Iterator: give both concrete collections the same storage type → "different internal storage".
  - Command: delete ConcreteCommand→Receiver link → "Receiver".
  - Template Method: override `templateMethod` in a subclass → "template method must not be overridden".
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: behavioral and composite templates`.

### Task 6: Traps

**Files:** Create `src/traps/traps.ts`; test `tests/traps.test.ts`.

**Interfaces:**
- Produces (uses `TrapKind` from Task 2): `const TRAPS: Record<TrapKind, { looksLike: PatternName; build(b: DiagramBuilder, domain: Domain, rng: Rng): Trap }>`. `explanation` is a paraphrase of the Common Mistakes deck reason (spec §5), e.g. wrapperFacade: "Named like a Facade, but it wraps a single class and re-exposes the same methods — there is no subsystem and nothing is simplified."
- Each trap's class names are domain-flavored and the imitated name pattern is used on purpose (`MailFacade`, `PublicationStrategy`).

- [ ] **Step 1: Failing test:** for each trap kind × 10 domains × 20 seeds, build it, wrap its classes in a synthetic `PatternInstance` with `pattern = looksLike` and the closest role guesses, and assert `TEMPLATES[looksLike].validate(...)` returns ≥1 reason. Assert `explanation.length > 40`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: near-miss trap generators`.

### Task 7: Domain backbones + weave + options

**Files:**
- Modify: `src/domains/domains.ts` (add backbone banks)
- Create: `src/generator/options.ts`, `src/generator/weave.ts`
- Test: `tests/weave.test.ts`, `tests/options.test.ts`

**Interfaces:**
- Produces (domains.ts): `interface BackboneBank { entities: { name: string; kind: ClassKind; attrs: string[]; methods: string[]; serializable: boolean }[]; utilities: { name: string; methods: string[] }[]; associations: [string, string, RelKind, string?, string?][] }`; `const BACKBONES: Record<Domain, BackboneBank>`. Vehicles & City mirrors StudentRepo (`Vehicle`, `EnginePoweredVehicle`, `Car`, `SpeedBoat`, `GliderPlane`, `Engine`, `Fuel`, `FuelTank`, `FuelStation`, `City`, utilities `FileUtils`, `Validation`, `Input`, `TimeHelper`, `SerializationHelper`, `FSConfig`, `Triple<T>`). Every entity has `serialVersionUID` (static, private, long), getters, and some `equals/hashCode/toString`; ≥8 entities and ≥4 utilities per domain.
- Produces (options.ts): `type Size = 'small'|'medium'|'large'|'exam'`; `type TrapLevel = 'none'|'some'|'many'`; `interface GenOptions { seed: string; size: Size; traps: TrapLevel; pool: PatternName[]; domain: Domain|'random'; overlap: boolean }`; `DEFAULT_OPTIONS` (size `large`, traps `some`, all 14, `random`, overlap `true`); `SIZE_SPEC: Record<Size, {patterns: [number, number]; classes: [number, number]}>` with the Global Constraints numbers; `parseOptions(query: string): GenOptions`; `serializeOptions(o: GenOptions): string`.
- Produces (weave.ts): `function generateDiagram(opts: GenOptions): Diagram` — throws `GenerationError` after 20 failed attempts; and `function validateDiagram(d: Diagram): string[]` (all instance validators + traps still fail their imitated validator + `isConnected`).
- Algorithm (spec §5 "Weaving" steps 1–7). Merge rules: for each built instance with ports, with probability 0.6 when `overlap` is on, merge one port class into a type-compatible backbone entity (merge only if the backbone entity has no parent conflict, i.e. the port role is not a child role or the entity has no parent) or into an already-placed port with the same role kind (shared `Client`); after each merge re-run that instance's `validate`; revert by rebuilding with the next derived seed on failure. Fill backbone entities until the class count is inside `SIZE_SPEC`. Connect any disconnected component to the nearest backbone entity with a `dependency` from a Client/Context-like class.
- Pattern picking: shuffle `pool`; if `pool.length` < needed count, cycle through it again choosing different themes (Review Focus #4).

- [ ] **Step 1: Failing tests:**
  - `options`: round-trip serialize/parse; `parseOptions('seed=abc&size=huge&traps=-3&pool=Nope')` returns defaults for bad fields with `seed: 'abc'` kept (Review Focus #5).
  - `weave`: for each size × 30 seeds: `validateDiagram(d)` is `[]`; class count within `SIZE_SPEC`; instance count within range; trap count matches level (`none` 0, `some` 1–2, `many` 3–4); same options → identical diagram JSON.
  - Pool `['Strategy']`, size `exam` → 8–9 Strategy instances with ≥2 distinct `themeId`s, no throw.
  - With overlap on, across 50 seeds at least one class carries roles in two instances (Review Focus #3).
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: domain backbones, options, diagram weaving`.

### Task 8: Remaining theme/backbone coverage audit

**Files:** Modify pattern files and `domains.ts` only where the audit finds gaps; test `tests/coverage.test.ts`.

- [ ] **Step 1: Failing test:** for every (domain, pattern) pair, ≥1 theme lists the domain; across all themes no two share identical class-name sets; no generated class name is a raw GoF placeholder (`/^Concrete(Strategy|Product|Creator|Decorator|Command|Observer)[A-Z0-9]?$/`, `Adaptee`, `Implementor`) — names must be domain-flavored.
- [ ] **Step 2:** Run; fix gaps by adding themes until PASS.
- [ ] **Step 3:** Commit `feat: complete domain coverage for all patterns`.

### Task 9: Text measurement + ELK layout

**Files:** Create `src/layout/measure.ts`, `src/layout/elk.ts`; test `tests/layout.test.ts`.

**Interfaces:**
- Consumes: `Diagram`.
- Produces:
  - `textWidth(s: string, font: 'member'|'name'|'note'): number` (Arial char-width table × size; bold factor 1.07 for names).
  - `classBoxSize(c: ClassNode): { w: number; h: number; nameH: number; attrH: number }` — padding 8px horizontal, line height 16px, min width 100.
  - `interface Point { x: number; y: number }`; `interface Layout { width: number; height: number; boxes: Record<string /*class/note/lollipop id*/, {x: number; y: number; w: number; h: number}>; edges: Record<string /*relation id or 'note:'+noteId or 'lol:'+lollipopId+':'+classId*/, Point[]> }`
  - `layoutDiagram(d: Diagram): Promise<Layout>`
- ELK settings: `algorithm: layered`, `elk.direction: DOWN`, `elk.edgeRouting: ORTHOGONAL`, `elk.layered.mergeEdges: true`, `elk.spacing.nodeNode: 40`, `elk.layered.spacing.nodeNodeBetweenLayers: 60`, `elk.layered.considerModelOrder.strategy: NODES_AND_EDGES`. Feed generalization/realization edges to ELK as parent→child (so parents sit above children) and give each parent one SOUTH port that all its child edges share (produces the merged trunk); aggregation/composition edges whole→part; notes and lollipops are nodes; each `Package` is an ELK compound node containing its classes (24px top padding for the tab + name), and its box is stored in `Layout.boxes` under the package id; Singleton's `selfAssociation` is an ELK self-loop. Store routed points in UML direction (reverse ELK points for generalization/realization) so `points[last]` is always at the `to` class.

- [ ] **Step 1: Failing tests:**
  - `classBoxSize` of a class with the 110-char GliderPlane constructor signature is wider than `textWidth(thatLine) + 16` (Review Focus #1).
  - Layout of a 3-level hierarchy: every parent box's bottom `y` < child's top `y`.
  - For a generated Large diagram: every class/note/lollipop has a box; every relation has ≥2 points; the first point lies on the `from` box border (±1px) and the last on the `to` box border.
- [ ] **Step 2:** FAIL. **Step 3:** Implement (use `elkjs/lib/elk.bundled.js`). **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: text measurement and elk layout`.

### Task 10: Geometry checks wired into generation

**Files:** Create `src/layout/geometry.ts`; modify `src/generator/weave.ts` (export `generateLaidOut(opts): Promise<{diagram: Diagram; layout: Layout}>` that retries on geometry issues within the same 20-attempt budget); test `tests/geometry.test.ts`.

**Interfaces:**
- Produces: `type GeometryIssue = { kind: 'overlap'|'edgeThroughBox'|'endpointOffBorder'|'textOverflow'; ids: string[] }`; `checkGeometry(d: Diagram, l: Layout): GeometryIssue[]` — boxes may not overlap with 6px padding (a package box may contain its own classes but no other class may overlap it); no edge segment intersects any box except its own two endpoints (shrink boxes by 1px for the test); endpoints on borders ±1px; every member line width + 16 ≤ box width.

- [ ] **Step 1: Failing tests:** hand-built overlapping layout → `overlap`; edge drawn straight through a third box → `edgeThroughBox`; then sweep: 50 seeds per size through `generateLaidOut` → `checkGeometry` returns `[]` for every result.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS (if the sweep fails because of ELK routing, tune spacing options in Task 9's config — not the checker).
- [ ] **Step 5:** Commit `feat: geometry validation in generation loop`.

### Task 11: SVG renderer

**Files:** Create `src/render/markers.ts`, `src/render/svg.ts`; test `tests/render.test.ts` (jsdom environment for this file).

**Interfaces:**
- Consumes: `Diagram`, `Layout`.
- Produces: `interface Overlay { userTags?: Record<string /*classId*/, {pattern: PatternName; instance: number; role: string}[]>; study?: { instanceColors: Record<string /*instanceId*/, string>; showRoleNotes: boolean; showTraps: boolean; focusInstance?: string } }`; `renderDiagram(d: Diagram, l: Layout, overlay?: Overlay): SVGSVGElement`. Each class group has `data-class-id` for click handling.
- Visual rules: spec §6 "Visual spec" verbatim. Marker ids: `m-triangle` (hollow, white fill), `m-diamond-open`, `m-diamond-filled`, `m-arrow-open`. Generalization/realization/dependency/association markers at the `to` end; diamonds at the `from` end. Dashed = `stroke-dasharray: 6 4` for realization, dependency, note anchors. Static members get `text-decoration: underline`; abstract class names and abstract methods `font-style: italic`; interfaces show `«interface»` line above the name. Shadow: offset 4px grey rect behind each box (StarUML look). Multiplicity text 10px placed 10px from the endpoint. Packages: folder-tab rectangle with the name bold at top center, drawn beneath its classes.

- [ ] **Step 1: Failing tests** (inspect the produced SVG DOM): a generalization path has `marker-end="url(#m-triangle)"`; an aggregation path has `marker-start="url(#m-diamond-open)"`; a static attribute's `<text>` has underline; an abstract method's `<text>` is italic; an interface box contains `«interface»`; class name text is bold and centered (`text-anchor="middle"`); study overlay with `showRoleNotes` adds one note per (class, role).
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: starUML-style svg renderer`.

### Task 12: Grading

**Files:** Create `src/quiz/grade.ts`; test `tests/grade.test.ts`.

**Interfaces:**
- Produces: `interface UserTag { classId: string; pattern: PatternName | 'Not a pattern'; instance: number; role: string }`; `interface GradeResult { patternScore: {earned: number; possible: number}; roleScore: {earned: number; possible: number}; percent: number; matched: {instanceId: string; userGroup: number; roles: {classId: string; expected: string; given?: string; ok: boolean}[]}[]; missed: {instanceId: string; clue: string}[]; extras: {pattern: PatternName; classIds: string[]; trap?: Trap}[] }`; `grade(key: AnswerKey, tags: UserTag[], clues: Record<PatternName, string>): GradeResult`.
- Algorithm: group tags by (pattern, instance); per pattern, match key instances to user groups one-to-one greedily by largest class overlap (ties → lower group number); a match needs overlap ≥1. Pattern points: 1 per key instance matched. Role points: 1 per (class, role) pair in the key; correct when the matched group tags that class with the same role. Extras: unmatched user groups (attach the trap if its classes intersect a trap). `percent = round(100 × (pattern + role earned) / (pattern + role possible))`. `'Not a pattern'` tags never count as extras.

- [ ] **Step 1: Failing tests:**
  - Perfect tags → 100%.
  - Two Strategy instances tagged with swapped instance numbers → 100% (Review Focus #2).
  - A class in two key instances, tagged twice correctly → both role points earned (Review Focus #3).
  - Swapping two roles inside one instance → pattern point kept, 2 role points lost.
  - Tagging a trap's classes as its `looksLike` pattern → appears in `extras` with `trap` set, percent < 100.
  - Missing a whole instance → in `missed` with that pattern's clue.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: quiz grading`.

### Task 13: App UI — setup, viewport, quiz tagging, results, persistence

**Files:** Create `src/ui/main.ts` (replace placeholder), `setup.ts`, `viewport.ts`, `tagPanel.ts`, `results.ts`, `storage.ts`, `styles.css`; modify `index.html`; test `tests/storage.test.ts`.

**Interfaces:**
- Consumes: `generateLaidOut`, `renderDiagram`, `grade`, `parseOptions/serializeOptions`, `ROLES`, catalog clues (Task 14 provides `CATALOG[p].clue`; until then use `''`).
- Produces: `storage.ts`: `loadHistory(): Attempt[]`, `saveAttempt(a: Attempt)`, `patternAccuracy(): Record<PatternName, number>`; `interface Attempt { seed: string; options: GenOptions; percent: number; perPattern: Partial<Record<PatternName, {found: number; total: number}>>; at: string }`. Storage errors (quota, disabled) are caught and ignored.
- Behavior:
  - Toolbar: New diagram, Setup, Quiz/Study toggle, Check answers, Fit to screen, zoom ±, Cheat sheet, seed shown and copyable. URL query always mirrors current options (`history.replaceState`).
  - Setup dialog: the GenOptions fields; "Drill weak patterns" button pre-selects the 3 lowest-accuracy patterns from history.
  - Viewport: wheel zoom around cursor (0.1–4×), drag to pan, fit on load.
  - Tag panel opens on class click: pattern select (14 + Not a pattern), instance select (#1…existing + New), role select filtered by `ROLES`; list of current tags with remove buttons. Tags render via `Overlay.userTags`.
  - Check answers: shows results panel (scores, matched/missed/extras with explanations), saves an Attempt, and switches the diagram to Study overlay. Revealing Study before checking marks the attempt "revealed" (not saved to accuracy).
  - Spinner while layout runs; `GenerationError` → message with "Try a new seed".

- [ ] **Step 1: Failing test** for `storage.ts` with a fake `localStorage`: save 3 attempts → `patternAccuracy` averages correctly; a throwing `setItem` doesn't throw.
- [ ] **Step 2:** FAIL. **Step 3:** Implement storage + UI.
- [ ] **Step 4:** Tests PASS; `npm run dev`, open in Playwright (MCP or script), generate a Large diagram, tag two classes, check answers, confirm results panel appears and no console errors.
- [ ] **Step 5:** Commit `feat: quiz UI, setup, viewport, persistence`.

### Task 14: Study mode + cheat sheet

**Files:** Create `src/patterns/catalog.ts`, `src/ui/study.ts`, `src/ui/cheatsheet.ts`; test `tests/catalog.test.ts`.

**Interfaces:**
- Produces: `interface CatalogEntry { intent: string; participants: string[]; encapsulates: string; looseCoupling: string; example: string; clue: string; mistakes: string[]; category: 'Creational'|'Behavioral'|'Structural' }`; `const CATALOG: Record<PatternName, CatalogEntry>` — paraphrased from spec §2/§4 and the course (categories exactly as the spec §2 table). `canonicalDiagram(p: PatternName): Diagram` builds the generic-named canonical form (names like Final Review slides: `Context`, `Strategy`, `ConcreteStrategyA`) via the template's build with a built-in `canonical` theme (excluded from generation and from Task 8's placeholder-name rule).
- Study overlay: per-instance colors from an 8-color palette (distinct in light theme), translucent rounded outline around each instance's class boxes, role notes attached to classes ("Concrete Strategy" etc.), traps as dashed red outlines with explanation tooltips; legend lists instances, clicking one sets `focusInstance` (others at 25% opacity).
- Cheat sheet: one card per pattern grouped by category: canonical diagram (rendered with Task 11 renderer at fit scale), intent, participants, encapsulates, loose coupling, example, "How to spot it" (clue), "Common mistakes".

- [ ] **Step 1: Failing tests:** every pattern has a non-empty CATALOG entry with ≥2 participants matching `ROLES`; `canonicalDiagram(p)` passes `TEMPLATES[p].validate`; categories match spec §2.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: study mode and cheat sheet`.

### Task 15: Visual review, build, publish

**Files:** Create `scripts/snapshots.ts`, `snapshots/README.md`; reference PNGs in `snapshots/ref/`.

- [ ] **Step 1:** `npm i -D playwright tsx` and `npx playwright install chromium`. `scripts/snapshots.ts` builds, opens `dist/index.html` via `file://`, and saves PNGs for seeds `s1..s3` × sizes `medium, exam` × domains `vehicles, restaurant, smarthome`, in Quiz and Study, plus each cheat-sheet card, to `snapshots/out/`.
- [ ] **Step 2:** Run `npx tsx scripts/snapshots.ts`; inspect every PNG against the Final Review pattern UMLs and `vehicleCityVersionWithUtilities.png`: arrowheads/diamonds on the correct ends, italic/underline correct, no overlaps, trunks merged, notes legible. Fix renderer/layout issues found (each fix gets a regression test in the owning test file) and re-run until clean.
- [ ] **Step 3:** Copy the approved PNGs to `snapshots/ref/`; full `npm test` green; `npm run build` yields only `dist/index.html`, which opens via `file://` with no console errors.
- [ ] **Step 4:** Commit `chore: visual snapshots and final build`.
- [ ] **Step 5:** Publish `dist/index.html` as a private Artifact (load the `artifact-design` skill and call Artifact quickstart first) and give the user the link plus the local path.
