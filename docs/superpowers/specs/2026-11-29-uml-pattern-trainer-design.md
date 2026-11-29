# SE310 UML Pattern Trainer — Design Spec

Date: 2026-11-29
Status: Draft for review

## 1. Purpose

Study tool for the SE310 (Drexel, Fall 2026) final exam: a large UML class diagram, structured like the
StudentRepo diagrams (e.g. `VehicleCityVersionWithUtilities`), in which the student must find every design
pattern and label each participating class with its role.

The app generates an unlimited supply of such diagrams, each with an exact answer key, and lets the
student practice identifying patterns (Quiz mode) or review them labeled (Study mode).

### Success criteria

- Generated diagrams look like the course's StarUML diagrams and are visually correct UML (Section 6).
- Every generated pattern instance satisfies that pattern's structural rules as taught in the course (Section 4).
- Quiz grading matches the exam: the pattern name **and** the role of every participating class.
- Includes near-miss "traps" taken from the instructor's *Common Design Pattern Mistakes* deck.
- Works offline as a single HTML file and as a private published Artifact.

### Non-goals

- Editing diagrams by hand / a general UML editor.
- Sequence diagrams or other UML diagram types.
- Code generation or exporting to StarUML `.mdj`.
- Multi-user accounts or a server; progress may be stored only in `localStorage`.

## 2. Source material (what the course teaches)

Collected from all lecture video scripts, the weekly "Review of Patterns before lab" decks, the Midterm and Final
Review decks, the Recap, *Common Design Pattern Mistakes* (PatternReviewV10_11 + script), the UML cheatsheet,
StudentRepo UML images, and all lab/homework write-ups.

Patterns in scope (14): Facade, Adapter, Strategy, Bridge, Factory Method, Abstract Factory, Decorator,
Observer, Singleton, Iterator, Command, Builder, Template Method, Composite. (Composite only appears in the
Recap and "Putting It All Together"; it is included by user decision.)

Classification used by the course (shown in Study mode):

| Creational | Behavioral | Structural |
|---|---|---|
| Singleton, Builder, Factory Method, Abstract Factory | Template, Iterator, Command, Strategy, Observer | Decorator, Adapter, Bridge, Facade, Composite |

## 3. Architecture

TypeScript + Vite, built to **one self-contained HTML file** (vite-plugin-singlefile). Rendering is hand-written
SVG; layout uses **elkjs** (layered algorithm, orthogonal edge routing). Tests run with Vitest; visual checks use
Playwright screenshots.

```
src/
  model/        uml.ts            – data types: ClassNode, Member, Relation, Note, Diagram
                answer.ts         – PatternInstance, RoleAssignment, AnswerKey
  patterns/     <pattern>.ts × 14 – one template per pattern: build() + validate()
                catalog.ts        – intent, participants, encapsulates, example (for Study/cheat sheet)
  traps/        <trap>.ts         – near-miss generators + why-it's-not explanations
  domains/      <domain>.ts       – themed vocab banks (names, fields, methods, types)
  generator/    rng.ts            – seeded PRNG (seed in URL)
                backbone.ts       – StudentRepo-style filler classes (utils, entities, Serializable)
                weave.ts          – composes pattern instances + backbone + traps into one Diagram
  layout/       elk.ts            – Diagram → ELK graph → positioned boxes + routed edges
                measure.ts        – text width measurement for box sizing
  render/       svg.ts            – class boxes, notes, edges, markers, lollipops, highlights
  quiz/         tagging.ts        – user tags (class → pattern, instance #, role)
                grade.ts          – matches user tags to answer key, produces feedback
  ui/           app.ts, panels    – toolbar, setup dialog, tag panel, results, study legend, cheat sheet
tests/          pattern rules, trap rules, weave invariants, layout geometry, grading
```

Every unit is pure and testable apart from `ui/` and `render/` (render is also checked via snapshots and
Playwright).

### Data model (summary)

- `ClassNode { id, name, kind: 'class'|'abstract'|'interface', stereotype?, attributes: Member[], methods: Member[] }`
- `Member { visibility: '+'|'-'|'#'|'~', name, params?: {name,type}[], type, isStatic, isAbstract }`
- `Relation { kind: 'generalization'|'realization'|'aggregation'|'composition'|'association'|'dependency', from, to, fromMult?, toMult?, label? }`
  (for aggregation/composition, `from` is the whole, i.e. the diamond end)
- `Note { id, text, attachedTo?: classId }` — code notes like `return new ConcreteProductA()`
- `PatternInstance { id, pattern, variant, roles: Map<classId, Role> }` — a class may appear in several instances.
- `Trap { id, kind, classIds, looksLike: Pattern, explanation }`
- `Diagram { classes, relations, notes, lollipops, answerKey: { instances, traps } }`

## 4. Pattern templates

Each template takes `(domain vocab, rng, options)` and returns classes, relations, notes and a `PatternInstance`.
It also exports `validate(diagram, instance)`, which checks the structural rules below. Tests run `validate` over
thousands of seeds. The canonical shapes match the Final Review slide UMLs.

Role names are the ones used in the course and are what the quiz asks for.

| Pattern | Roles | Required structure (validated) | Variants |
|---|---|---|---|
| Facade | Client, Facade, Subsystem | Client → Facade dependency; Facade aggregates/uses ≥3 subsystem classes; Facade exposes fewer, higher-level methods than the subsystem combined; notes show simplified method calling subsystem methods | subsystem inside a package frame or loose |
| Adapter | Client, Target, Adapter, Adaptee | Adapter realizes/extends Target; Adapter aggregates Adaptee (`-adaptee: Adaptee`); Adaptee has an incompatible method name/signature and is **not** in the Target hierarchy (third-party flavor name, e.g. `StripeAPI`, `HutteseSpellChecker`); Client depends on Target | Adaptee hierarchy (abstract Adaptee + concretes); several adapters for one Target |
| Strategy | Context, Strategy, Concrete Strategy | Context aggregates abstract Strategy (`-strategy: Strategy`, `setStrategy`); ≥2 concrete strategies each implementing **one** algorithm method; optional Client | several independent Strategy hierarchies in one Context (correct form from the Mistakes deck) |
| Bridge | Abstraction, Refined Abstraction, Implementor, Concrete Implementor | Abstraction holds `#impl: Implementor` (aggregation); ≥2 refined abstractions; ≥2 concrete implementors, each implementing **all** implementor methods; implementors have no reference to abstraction | Client present/absent |
| Factory Method | Creator, Concrete Creator, Product, Concrete Product | creator method(s) return Product; concrete creators override and `return new …` (note); products are separate classes in a hierarchy | course "variation" layout (Creator with one `createX()` per product, Client aggregates Creator); classic subclass-per-product layout |
| Abstract Factory | Client, Abstract Factory, Concrete Factory, Abstract Product, Concrete Product | ≥2 abstract products, each with ≥2 concrete products; every concrete factory creates one of each product (a family); Client holds factory and receives it as a method parameter (`+operation(factory: AbstractFactory)`) | 2–3 families |
| Decorator | Component, Concrete Component, Decorator, Concrete Decorator | Decorator **both** extends Component and aggregates Component (`-component: Component`); ≥1 concrete component; ≥2 concrete decorators adding behavior; note shows `component.operation()` delegation | Client present; QuackCounter-style decorator directly on interface |
| Observer | Subject, Observer, Concrete Observer, (Concrete Subject) | Subject has a collection of Observer (aggregation, multiplicity `0..*`) and register/unregister/notify methods; Observer has `update(...)`; ≥2 concrete observers; note `for observer in … observer.update()` | abstract subject + concrete subject; method names add/remove, subscribe/unsubscribe, attach/detach |
| Singleton | Singleton, Client | static `-instance: Singleton` (underlined), private constructor, static `+getInstance(): Singleton` (underlined); self-association; Client dependency | lazy (note with null check), eager, thread-safe (`synchronized` in note) |
| Iterator | Client, Iterator, Concrete Iterator, Aggregate (IterableCollection), Concrete Aggregate | abstract iterator with `hasNext()`/`getNext()`; collection with `createIterator(): Iterator`; each concrete collection creates its own concrete iterator (dependency + note); concrete collections use **different** internal storage (array vs `List<T>`) | 1–2 concrete collections |
| Command | Client, Invoker, Command, Concrete Command, Receiver | Invoker aggregates Command (`setCommand`, `executeCommand`); Command has `execute()` (+ `undo()` variant); concrete commands hold a Receiver and call its action (note); Client depends on Invoker and Command | undo; MacroCommand (aggregates list of Command); multiple receivers |
| Builder | Client, Director, Builder, Concrete Builder, Product | Director aggregates Builder and calls `buildPartX()` in order (note); Builder aggregates/creates Product; ≥2 concrete builders; `getProduct()` | Director `makeProduct()` sequences differ |
| Template Method | Abstract Class (template), Concrete Class | abstract class with a non-abstract `templateMethod()` calling ≥3 steps (note shows order), ≥1 abstract step, ≥2 concrete subclasses overriding steps but **not** the template method | hook method (`customerWantsX(): boolean`) |
| Composite | Client, Component, Leaf, Composite | Composite extends Component and aggregates `0..*` Component (`add/remove/getChild`); ≥1 leaf; operation note iterates children | Flock-style (Composite implements the leaf interface) |

General drawing conventions used by templates (from the course diagrams): abstract roles are italic abstract
classes; Java interfaces are shown either as `«interface»` boxes with dashed realization or, for library
interfaces such as `Serializable`/`Iterable`, as a lollipop.

## 5. Generator

### Options (setup dialog, also encoded in URL with the seed)

- Size: Small (3 patterns, ~20 classes), Medium (5, ~35), Large (7, ~50), Exam (8–9, 55–70). Default: Large.
- Traps: 0 / 1–2 / 3–4. Default 1–2.
- Pattern pool: all 14 (checkboxes to narrow for focused drills).
- Domain: random or chosen.
- Overlap: allow a class to play roles in two patterns (default on).

### Domains

Themed vocab banks, each able to fill every pattern template: Vehicles & City (extends the StudentRepo classes:
Vehicle, Car, Engine, FuelTank, City…), Restaurant, Smart Home / Remote Control, Publishing, Maze Game,
Survey & Test, Online Shopping & Payments, Document Processing, Weather Station, Coffee Shop. Each bank supplies
class names, field names/types, method names and signatures per pattern slot, so generated names read like a real
system rather than `ConcreteStrategyA`.

### Weaving

1. Pick patterns (no duplicates unless pool is small; Exam size may repeat one pattern with a second instance).
2. Build each instance from the domain bank.
3. Merge where natural, if overlap is on: e.g. a backbone entity becomes the Context of a Strategy and the
   Abstraction of a Bridge (as in the Vehicle Messaging lab); a Concrete Product is also a Decorator's Concrete
   Component (as in the duck simulator). Merges only happen when every affected `validate()` still passes.
4. Add backbone filler: domain entities with fields, getters, `equals/hashCode/toString`; `serialVersionUID`;
   utility classes with static methods (`FileUtils`, `Validation`, `TimeHelper`, `SerializationHelper`, `Triple<T>`);
   a `Serializable` lollipop several classes realize; associations/aggregations between entities with multiplicities.
5. Add traps.
6. Connect to the whole: plain associations/dependencies so the diagram is one connected system.
7. Run all validators and the trap checks; if any fail, regenerate with the next seed (bounded retries).

### Traps (from *Common Design Pattern Mistakes*)

Each trap is a structure that looks like a pattern but is not, with the explanation shown after grading:

- **Wrapper "Facade"** — `XFacade` aggregates one class and re-exposes the same methods (no subsystem, nothing simplified).
- **Own-code "Adapter"** — wrapper around a class that is already in your own hierarchy.
- **Multi-algorithm "Strategy"** — one strategy hierarchy whose classes each implement several unrelated algorithms.
- **Composed-of "Bridge"** — abstraction aggregates part classes (Page, Cover, Spine), none of which implements the whole abstraction.
- **Constructor "Factory"** — a class that only has constructors, or a "factory" with no product hierarchy.
- **Override "Template"** — subclass overrides independent methods; there's no template method sequencing steps.
- **Plain inheritance/aggregation** — ordinary hierarchies that match no pattern (always present as backbone; not scored as traps unless tagged).

A trap must fail the validator of the pattern it imitates. Tests assert this.

## 6. Rendering and visual correctness

### Visual spec (StarUML/course style)

- Class box: three compartments (name / attributes / operations), 1px black stroke, white fill, light drop shadow
  like StarUML. Name bold and centered; abstract class name and abstract methods in *italics*; `«interface»`
  stereotype above the name for interfaces.
- Members: `+name: Type`, `-name(p: Type, q: Type): Ret`; static members underlined; visibility symbols `+ - # ~`.
- Box width fits the longest member line (measured with canvas text metrics using the same font as the SVG).
- Edges and markers:
  - Generalization: solid line, hollow triangle at parent.
  - Realization: dashed line, hollow triangle at interface.
  - Aggregation: solid line, hollow diamond at the whole.
  - Composition: solid line, filled diamond at the whole.
  - Association: solid line, open arrowhead when one-way; optional multiplicities near ends.
  - Dependency: dashed line, open arrowhead at the used class.
  - Lollipop: small circle labeled with the interface name; realizing classes connect with solid lines.
  - Notes: folded-corner rectangle, dashed anchor line to the class; monospace-ish code text.
- Inheritance hierarchies lay out top-down (parent above children), like the course diagrams. Generalizations
  sharing a parent merge into one tree-style trunk.

### Layout

elkjs `layered`, direction DOWN, `edgeRouting: ORTHOGONAL`, generalization/realization edges prioritized for
vertical direction, other edges routed around nodes; node sizes come from measured text. Notes are laid out as
nodes attached to their class. Pan and zoom (wheel, drag, fit-to-screen); diagrams can be larger than the screen,
like the exam.

### Automated geometry checks (tests over many seeds)

- No two boxes or notes overlap (with padding).
- No edge segment passes through a box other than its endpoints.
- Every edge ends on its box border; the marker sits on the correct end for its relation kind.
- No text overflows its box; no label overlaps a box.
- Every class is reachable (one connected diagram).

### Visual review

Playwright screenshots of a fixed set of seeds (each size × several domains) plus the cheat-sheet diagrams, compared
by eye against the Final Review slide UMLs and the StudentRepo PNGs before completion. Kept as reference PNGs for
later regression checks.

## 7. Modes and grading

### Quiz mode (default)

- The diagram is shown without any pattern hints.
- Clicking a class opens the tag panel: Pattern (14 + "Not a pattern"), Instance (#1, #2… so two Strategies can be
  told apart; "New instance" button) and Role (filtered to that pattern's roles). A class can carry several tags.
- Tagged classes show a small colored role badge (the user's answer, not the key).
- Check answers → results panel:
  - **Patterns:** found / missed / extra (false positives, including tagged traps).
  - **Roles:** for each found instance, correct / wrong / missing per class.
  - **Score:** pattern points + role points (shown separately) and a percentage.
  - **Feedback:** for missed patterns, the clue to look for (e.g. "Decorator both inherits from and aggregates
    Component"); for traps, the instructor's explanation.
- Grading matches each answer instance to the user's tag group of the same pattern with the largest overlap
  (one-to-one); unmatched groups are false positives.

### Study mode

Toggle at any time (in Quiz it counts as "revealed"). Draws a colored translucent outline around each instance's
classes, and attaches instructor-style role notes ("Concrete Strategy", "Refined Abstraction") to each class like
the Common Mistakes deck. The legend lists instances; clicking one highlights it and dims the rest. Traps are shown
with a dashed red outline and their explanation.

### Cheat sheet

One page per pattern: canonical UML (drawn by the same renderer), intent, participants, "encapsulates",
"promotes loose coupling by", course example, the clues for spotting it in a big diagram, and the related
mistakes. Content is paraphrased (not copied) from the Final Review deck and the lecture scripts.

### Persistence

`localStorage`: last options, history of attempts (seed, size, score), per-pattern accuracy so the setup dialog can
suggest "weak patterns" for a focused drill.

## 8. Error handling

- Generation failures (validator or geometry) retry with derived seeds up to N times, then show a message and
  offer a new seed — never show an invalid diagram. N = 20.
- ELK runs in a Web Worker if needed for large diagrams; a spinner shows while it lays out.
- Bad URL parameters fall back to defaults.

## 9. Testing

- Unit: each pattern template's `validate` passes on its own output for 1,000 seeds × every domain × every variant,
  and fails on the matching trap.
- Unit: grading — exact answers score 100%; swapped roles, merged instances, missed patterns and tagged traps are
  scored as specified.
- Integration: generate + layout for 200 seeds per size; all geometry checks pass.
- Visual: Playwright screenshots reviewed against the course images (Section 6).

## 10. Delivery

- Source: `SE310Final/uml-trainer/` (git repository).
- `npm run build` → `dist/index.html`, a single file that opens offline by double-click.
- Published as a private Artifact so it can be opened from claude.ai.
- The course materials are not copied into the repo; the app ships only its own generated content and short
  paraphrased pattern descriptions.
