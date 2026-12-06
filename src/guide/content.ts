/**
 * Content of the "How to spot patterns" guide.
 *
 * Everything here describes the structures the generator builds and the validators enforce (src/patterns/*.ts,
 * src/traps/traps.ts), in the course's own role names, so what the guide teaches is exactly what gets graded.
 * Plain data: the UI in src/ui/guide.ts lays it out, and tests check it stays in step with the model.
 */
import type { PatternName, TrapKind } from '../model/answer';

/* ---------- reading the UML ---------- */

export type GlyphKind = 'generalization' | 'realization' | 'aggregation' | 'composition' | 'association' | 'dependency';

export interface NotationRow {
  glyph: GlyphKind;
  name: string;
  drawn: string;
  reads: string;
  patterns: string;
}

export const RELATIONS: NotationRow[] = [
  {
    glyph: 'generalization', name: 'Generalization (inheritance)',
    drawn: 'Solid line, hollow triangle at the parent.',
    reads: '“is a”. The child extends the parent class.',
    patterns: 'The spine of almost every pattern: Concrete Strategy → Strategy, Leaf → Component, Concrete Creator → Creator… A triangle with two or more children under it is where you start looking.',
  },
  {
    glyph: 'realization', name: 'Realization (implements)',
    drawn: 'Dashed line, hollow triangle at the interface.',
    reads: '“implements”. The class implements a Java interface (a box marked «interface»).',
    patterns: 'Means the same thing for pattern-spotting as a solid triangle. A Strategy, Observer, Command, Iterator or Target can be drawn as an interface or as an abstract class — both count.',
  },
  {
    glyph: 'aggregation', name: 'Aggregation (has-a)',
    drawn: 'Solid line, hollow diamond at the whole (the owner).',
    reads: '“has a”. The diamond end holds a field of the other type.',
    patterns: 'The most important arrow on the exam. Ask: who has the diamond, and what type does it hold? Context ◇→ Strategy, Invoker ◇→ Command, Director ◇→ Builder, Abstraction ◇→ Implementor, Adapter ◇→ Adaptee, Decorator ◇→ Component, Subject ◇→ Observer (0..*), Composite ◇→ Component (0..*).',
  },
  {
    glyph: 'composition', name: 'Composition (owns)',
    drawn: 'Solid line, filled diamond at the whole.',
    reads: 'Strong “has a”: the part lives and dies with the whole.',
    patterns: 'Read it like aggregation when matching shapes. A whole made of parts (House ◆→ Room) is ordinary modelling, not a pattern by itself.',
  },
  {
    glyph: 'association', name: 'Association',
    drawn: 'Solid line, open arrowhead (or none). May carry multiplicities like 1 and 0..*.',
    reads: '“knows about / uses over time”.',
    patterns: 'Mostly the connective tissue of the system. Multiplicities matter: 0..* on a link back to a parent type is the Composite/Observer signal. A loop from a class back to itself is the Singleton self-association.',
  },
  {
    glyph: 'dependency', name: 'Dependency',
    drawn: 'Dashed line, open arrowhead at the class being used.',
    reads: '“uses / creates”, usually short-lived (a parameter, a local variable, a `new`).',
    patterns: 'Clients point at a pattern’s entry class with one (Client ⇢ Facade, Client ⇢ Target). Factories point at the concrete products they instantiate. A Concrete Aggregate points at the Concrete Iterator it creates.',
  },
];

export interface AnatomyRow { see: string; means: string; why: string }

export const ANATOMY: AnatomyRow[] = [
  { see: '*Italic class name*', means: 'Abstract class', why: 'Abstract types are the “hinges” of patterns: Strategy, Component, Creator, Product, Command, Observer, Builder, Template class…' },
  { see: '«interface» above the name', means: 'Java interface', why: 'Treated exactly like an abstract class when matching patterns. Its methods are abstract even if they aren’t italic.' },
  { see: '*Italic method*', means: 'Abstract method, no body', why: 'Subclasses must supply it: the steps of a Template Method, the algorithm of a Strategy, the factory method of a classic Creator.' },
  { see: 'Underlined member', means: 'static', why: 'Underlined `instance` + `getInstance()` = Singleton. A class where every method is underlined is a static utility class (not a pattern).' },
  { see: '`+` `-` `#` `~`', means: 'public, private, protected, package', why: 'A private constructor (`-Logger()`) is half of Singleton. A protected `#impl` field is a classic Bridge tell.' },
  { see: '`name: Type` / `op(p: Type): Ret`', means: 'Attribute / operation with its types', why: 'The types are the evidence: a field whose type is an abstract class is a held strategy/component/command; a method returning an abstract type is a factory method.' },
  { see: '`List<X>`, `X[]`, `0..*`', means: 'Holds many X', why: 'One vs many is what separates Decorator (one) from Composite and Observer (many).' },
  { see: 'Folded-corner note', means: 'A code snippet attached to a class', why: 'Often the single best clue in the diagram: `return new X()`, `for each observer…update()`, `component.op()`, `step1(); step2()`. Read every one.' },
  { see: 'Small circle on a stick (lollipop)', means: 'Implements a library interface, e.g. Serializable', why: 'Background detail from the course diagrams. Not a pattern.' },
  { see: 'Package frame (tabbed rectangle)', means: 'A group of classes in one package', why: 'A frame of three or more classes that one outside class talks to is the classic Facade subsystem.' },
];

/* ---------- the scan method ---------- */

export interface Step { title: string; body: string; bullets?: string[] }

export const SCAN_METHOD: Step[] = [
  {
    title: 'See the whole thing and list the hinges',
    body: 'Fit the diagram to the screen. Find every italic class name and every «interface» box that has two or more classes under its triangle. Twelve of the fourteen patterns are built around one of these hinges (only Facade and Singleton are not). Roughly, one or two hinges per pattern.',
    bullets: [
      'Ignore the long attribute lists for now. Look at shapes: triangles, diamonds, notes.',
      'Inheritance trees are drawn top-down, parent on top, so hinges are the boxes with a trunk of triangles below them.',
    ],
  },
  {
    title: 'Read every note',
    body: 'Notes are written to explain the code that makes a pattern work, so they point straight at it. A note that shows delegation, a loop over observers, `return new`, or a fixed sequence of calls is a pattern (or a deliberate trap) almost every time.',
  },
  {
    title: 'Take the giveaways',
    body: 'Some patterns announce themselves with method names you can find in seconds. Scan the operations compartments for them (the table below lists them all).',
    bullets: [
      'Underlined `getInstance()` + private constructor → Singleton.',
      '`hasNext()` / `next()` and `createIterator()` → Iterator.',
      '`execute()` (often with `undo()`) → Command.',
      '`update()` on a type held in a 0..* list with add/remove/notify methods → Observer.',
      '`buildX()` steps + a class that calls them in order → Builder.',
    ],
  },
  {
    title: 'Interrogate each remaining hinge',
    body: 'For every hinge you haven’t explained yet, find the class that holds it (the diamond end) and walk down the decision ladder. The holder’s relationship to the hinge decides the pattern.',
  },
  {
    title: 'Look for the patterns that have no hinge of their own',
    body: 'Facade and Singleton have no hierarchy at all, and an Adapter’s key class (the Adaptee) is the outsider. Sweep for these explicitly.',
    bullets: [
      'Facade: one class whose links fan out to three or more unrelated classes (often inside a package frame) and that offers only a few broad methods.',
      'Adapter: a class that implements the client’s interface AND holds a class from outside that hierarchy whose method names don’t match.',
      'Template Method: an abstract class with a normal (non-italic) method whose note calls three or more steps in order.',
    ],
  },
  {
    title: 'Fill in every role',
    body: 'Grading counts the pattern AND the role of each class. Walk the pattern’s role list and tag every class that plays it: all the concrete subclasses, every subsystem class, every receiver, the client. Then check overlaps: one class can play a role in two different patterns.',
  },
  {
    title: 'Trap sweep',
    body: 'Anything whose name contains a pattern word (…Facade, …Adapter, …Strategy, …Factory) or that you tagged on a hunch gets the trap test from the Traps section. Utility classes, entity hierarchies and the Serializable lollipop stay untagged.',
  },
  {
    title: 'Recount',
    body: 'Every hinge should now be explained: a pattern role, a trap, or ordinary inheritance in the domain model. A hinge you can’t explain is usually a pattern you haven’t recognised yet.',
  },
];

/* ---------- giveaways ---------- */

export interface Giveaway { signal: string; pattern: PatternName | 'Trap' | 'Not a pattern'; confirm: string }

export const GIVEAWAYS: Giveaway[] = [
  { signal: 'Underlined `-instance: X` and `+getInstance(): X` in class X, constructor `-X()`', pattern: 'Singleton', confirm: 'All three in the same box. Often a self-association loop and a lazy/`synchronized` note.' },
  { signal: '`hasNext(): boolean` and `next()` / `getNext()`', pattern: 'Iterator', confirm: 'A collection type with `createIterator(): Iterator`; concrete collections with different storage (array vs List).' },
  { signal: '`createIterator(): SomeIterator`', pattern: 'Iterator', confirm: 'It is technically a factory method, but its product has hasNext()/next(): tag it Iterator.' },
  { signal: '`execute()` (and maybe `undo()`) on an abstract type', pattern: 'Command', confirm: 'Concrete commands each hold a receiver field; an invoker holds the Command and calls execute().' },
  { signal: '`update(…)` on an abstract type + `registerObserver/addObserver/subscribe/attach(o)` and `unregisterObserver/removeObserver/unsubscribe/detach(o)` + `notifyObservers()`/`publish()`/`notifyAll()`', pattern: 'Observer', confirm: 'The subject’s link to the observer type is 0..* (a list). Note: `for each observer … update()`.' },
  { signal: '`buildPartA()`, `buildPartB()`… + `getProduct()` / `getResult()`', pattern: 'Builder', confirm: 'A Director holds the Builder; its note calls the build steps in order.' },
  { signal: '`createX(): AbstractX` with `return new ConcreteX()` notes', pattern: 'Factory Method', confirm: 'One product type with 2+ concrete subclasses. Either an abstract Creator with subclasses, or one Creator with a create method per product.' },
  { signal: 'One factory with `createA(): AbstractA` AND `createB(): AbstractB`', pattern: 'Abstract Factory', confirm: 'Two or more concrete factories, each making one product of every type (a family).' },
  { signal: '`-strategy: S` + `setStrategy(s: S)`, and S has exactly one method', pattern: 'Strategy', confirm: '2+ concrete classes implement that one method. A context note `return strategy.algo(…)`.' },
  { signal: 'Protected `#impl: Implementor` in a class that has its own subclasses', pattern: 'Bridge', confirm: 'Two trees side by side; implementors each implement all the primitive operations.' },
  { signal: 'Constructor taking the very type the class extends: `+Milk(beverage: Beverage)`', pattern: 'Decorator', confirm: 'Single field of that type (multiplicity 1). Note delegates then adds: `beverage.cost() + 0.10`.' },
  { signal: '`add(c: Component)`, `remove(c: Component)`, `getChild(i: int): Component`', pattern: 'Composite', confirm: 'The class also inherits from Component and holds `List<Component>` (0..*). Note loops over children.' },
  { signal: '`XAdapter(adaptee: Y)` where Y’s method names differ from the interface XAdapter implements', pattern: 'Adapter', confirm: 'Y is outside the Target hierarchy (often a third-party sounding name).' },
  { signal: 'Package frame of 3+ classes, one outside class linked to all of them', pattern: 'Facade', confirm: 'The outside class has fewer, broader methods; its note calls several subsystem methods in a row.' },
  { signal: 'Abstract class, normal method + italic steps, note calling the steps in order', pattern: 'Template Method', confirm: 'Subclasses override only the steps, never the sequencing method.' },
  { signal: 'Class named …Facade / …Adapter / …Strategy / …Factory', pattern: 'Trap', confirm: 'Names prove nothing. Real pattern classes usually have domain names (TaxCalculator, not TaxStrategy). Run the trap test.' },
  { signal: 'Every method underlined (FileUtils, Validation, TimeHelper, SerializationHelper)', pattern: 'Not a pattern', confirm: 'A static utility class. No instance, no getInstance(): not a Singleton.' },
];

export interface NoteClue { note: string; pattern: PatternName; role: string }

/** Note text (as the generator writes it) → the pattern it belongs to. */
export const NOTE_CLUES: NoteClue[] = [
  { note: 'return new ConcreteProductA()', pattern: 'Factory Method', role: 'on a Concrete Creator (or on the Creator in the one-creator form)' },
  { note: 'createA() {\n  return new ProductA1()\n}', pattern: 'Abstract Factory', role: 'on a Concrete Factory' },
  { note: 'if (instance == null) {\n  instance = new Logger()\n}\nreturn instance', pattern: 'Singleton', role: 'on the Singleton (lazy; `synchronized` = thread-safe)' },
  { note: 'for each observer in observers\n  observer.update()', pattern: 'Observer', role: 'on the Subject' },
  { note: 'operation() {\n  for each child in children\n    child.operation()\n}', pattern: 'Composite', role: 'on the Composite' },
  { note: 'cost() {\n  beverage.cost()\n  addMilk()\n}', pattern: 'Decorator', role: 'on a Concrete Decorator (delegate, then add)' },
  { note: 'new Milk(new Mocha(new Espresso()))', pattern: 'Decorator', role: 'on the Client (nested wrapping)' },
  { note: 'pressButton() {\n  command.execute()\n}', pattern: 'Command', role: 'on the Invoker' },
  { note: 'execute() {\n  light.on()\n}', pattern: 'Command', role: 'on a Concrete Command (calls its Receiver)' },
  { note: 'makeMeal() {\n  builder.buildMain()\n  builder.buildSide()\n  builder.buildDrink()\n}', pattern: 'Builder', role: 'on the Director' },
  { note: 'prepareRecipe() {\n  boilWater()\n  brew()\n  pourInCup()\n  if (customerWantsCondiments())\n    addCondiments()\n}', pattern: 'Template Method', role: 'on the Abstract Class (with a hook)' },
  { note: 'checkout(...) {\n  return taxCalculator.calculate(total)\n}', pattern: 'Strategy', role: 'on the Context' },
  { note: 'draw() {\n  impl.drawCircle(x, y, r)\n}', pattern: 'Bridge', role: 'on the Abstraction / a Refined Abstraction' },
  { note: 'pay(...) {\n  stripeApi.createCharge(amount)\n}', pattern: 'Adapter', role: 'on the Adapter (translating the call)' },
  { note: 'watchMovie() {\n  amp.on()\n  projector.on()\n  lights.dim(10)\n}', pattern: 'Facade', role: 'on the Facade (one call, many subsystem calls)' },
  { note: 'return new DinerMenuIterator(this)', pattern: 'Iterator', role: 'on a Concrete Aggregate' },
];

/* ---------- the decision ladder ---------- */

export interface Rung { q: string; yes: string; pattern?: PatternName }

export const LADDER_INTRO = 'You found a hinge T: an abstract class or interface with 2+ concrete subclasses. Now find H, the class holding a field of type T (the diamond end of an aggregation into T). Go down the questions and stop at the first “yes”.';

export const LADDER: Rung[] = [
  { q: 'Does H ALSO extend/implement T (a triangle up to T and a diamond to T)?', yes: 'Exactly one T (field `-component: T`, multiplicity 1) → Decorator. A list of T (0..*, `add/remove`) → Composite.', pattern: 'Decorator' },
  { q: 'Is H’s link to T a 0..* list, does T declare `update()`, and does H have add/remove/notify methods?', yes: 'Observer. H is the Subject, T the Observer.', pattern: 'Observer' },
  { q: 'Does T declare `execute()`?', yes: 'Command. H is the Invoker; each concrete T holds the Receiver it calls.', pattern: 'Command' },
  { q: 'Does T declare `hasNext()` and `next()`?', yes: 'Iterator. Look for the collection type with `createIterator()`.', pattern: 'Iterator' },
  { q: 'Does T declare several `buildX()` steps, with H calling them in order?', yes: 'Builder. H is the Director.', pattern: 'Builder' },
  { q: 'Does T declare create methods that return other abstract types (one per product type)?', yes: 'Abstract Factory. H is the Client.', pattern: 'Abstract Factory' },
  { q: 'Does H have subclasses of its own, and does every subclass of T implement all of T’s (low-level) operations?', yes: 'Bridge. H is the Abstraction, T the Implementor.', pattern: 'Bridge' },
  { q: 'Does T declare exactly one method, with H offering a setter for the field?', yes: 'Strategy. H is the Context. (Several unrelated methods on T? That’s the multi-algorithm trap.)', pattern: 'Strategy' },
  { q: 'Is H an implementation of some other interface, and is the held class foreign (outside that interface’s hierarchy, with different method names)?', yes: 'Adapter. H is the Adapter, the held class the Adaptee.', pattern: 'Adapter' },
];

export const LADDER_NO_HOLDER: string[] = [
  'T has a normal method that calls three or more of its own steps (shown in a note) → Template Method.',
  'T is what a `create…()` method returns, with `return new` notes → it is the Product of a Factory Method.',
  'T is the collection type with `createIterator()` → the Aggregate of an Iterator.',
  'None of the above → probably plain inheritance in the domain model (or an override “Template” trap). Leave it untagged.',
];

/* ---------- look-alike pairs ---------- */

export interface Pair { a: PatternName; b: PatternName; same: string; aTell: string; bTell: string; test: string; draw?: boolean }

export const PAIRS: Pair[] = [
  {
    a: 'Decorator', b: 'Composite', draw: true,
    same: 'Both have a class that inherits from a type AND aggregates that same type.',
    aTell: 'Holds exactly ONE wrapped object: `-component: Component`, multiplicity 1, constructor takes it. Adds behaviour before or after delegating.',
    bTell: 'Holds MANY children: `-children: List<Component>`, multiplicity 0..*, with `add()`/`remove()`/`getChild()`. The operation loops over children.',
    test: 'Look at the multiplicity and the field type: single field → Decorator, list → Composite.',
  },
  {
    a: 'Strategy', b: 'Bridge', draw: true,
    same: 'A class holds a reference to an abstract type with several implementations.',
    aTell: 'One hierarchy varies. The Context is a single class with no subclasses. The strategy type declares ONE algorithm. Usually a public setter to swap it.',
    bTell: 'TWO hierarchies vary. The holder (Abstraction) has its own Refined Abstraction subclasses. The Implementor declares several primitive operations. Field is typically protected `#impl`.',
    test: 'Does the class holding the reference have subclasses? Yes → Bridge. No → Strategy.',
  },
  {
    a: 'Strategy', b: 'Template Method',
    same: 'Both let an algorithm vary.',
    aTell: 'Composition (has-a): the Context holds a strategy object and can swap it at run time.',
    bTell: 'Inheritance (is-a): the base class fixes the order of steps in one concrete method and subclasses fill in steps.',
    test: 'Is there a diamond to an algorithm object? Strategy. Is there a sequencing method in an abstract base? Template Method.',
  },
  {
    a: 'Strategy', b: 'Command',
    same: 'A held object of an abstract type with one main method.',
    aTell: 'The Context calls the strategy to compute part of its own job. Concrete strategies are self-contained algorithms.',
    bTell: '`execute()` forwards to a Receiver field held by the concrete command. The Invoker doesn’t know what happens. Often `undo()` too.',
    test: 'Do the concrete classes each hold a reference to another class they call (a receiver)? Command.',
  },
  {
    a: 'Factory Method', b: 'Abstract Factory', draw: true,
    same: 'Methods named create… that return abstract products.',
    aTell: 'ONE product type (with several concrete products). An abstract Creator whose subclasses decide, or one Creator with a create method per concrete product.',
    bTell: 'TWO OR MORE product types made together as a family: one create method per product TYPE, 2+ concrete factories, and the client receives the factory as a parameter.',
    test: 'Count the different abstract return types of the create methods: one → Factory Method, several → Abstract Factory.',
  },
  {
    a: 'Abstract Factory', b: 'Builder',
    same: 'Both create complex things without the client naming concrete classes.',
    aTell: 'Each create call returns a finished product right away. Families of related products.',
    bTell: 'ONE complex product assembled step by step (buildX calls) by a Director, then fetched with getProduct().',
    test: 'Is there a Director calling a sequence of build steps? Builder.',
  },
  {
    a: 'Adapter', b: 'Decorator',
    same: 'A class implements an interface and wraps another object.',
    aTell: 'Wraps a DIFFERENT type (the Adaptee, outside the Target hierarchy) to make it fit. Translates calls; adds nothing.',
    bTell: 'Wraps the SAME type it implements (Component). Keeps the interface, adds behaviour, and can be stacked.',
    test: 'Is the wrapped field’s type the same as the type the class implements? Same → Decorator, different → Adapter.',
  },
  {
    a: 'Adapter', b: 'Facade',
    same: 'Both are “wrappers” that sit in front of other code.',
    aTell: 'Wraps one foreign class to match an EXISTING interface the client already expects.',
    bTell: 'Wraps a whole SUBSYSTEM (3+ classes) behind a NEW, simpler interface. Implements nothing in particular.',
    test: 'Does it implement a Target interface? Adapter. Does it fan out to 3+ classes with fewer, broader methods? Facade.',
  },
  {
    a: 'Observer', b: 'Composite',
    same: 'Both hold a 0..* list of an abstract type.',
    aTell: 'The Subject does NOT inherit from Observer. Methods: register/remove/notify. The listed type declares update().',
    bTell: 'The Composite DOES inherit from the listed Component type. Methods: add/remove/getChild. The operation recurses into children.',
    test: 'Does the list holder also extend the listed type? Composite. Otherwise, with update()/notify → Observer.',
  },
  {
    a: 'Template Method', b: 'Factory Method',
    same: 'In the classic Factory Method, Creator.anOperation() calls the abstract createProduct() — a template-like call.',
    aTell: 'The abstract steps do work (brew, addCondiments). There is no product hierarchy.',
    bTell: 'The abstract step RETURNS a product, and there is a product hierarchy with `return new` notes.',
    test: 'Does the abstract method return an abstract product type? Factory Method.',
  },
  {
    a: 'Singleton', b: 'Facade',
    same: 'A single “central” class that others call.',
    aTell: 'Static instance field of its own type, private constructor, static getInstance(). About HOW MANY objects exist.',
    bTell: 'Ordinary class with a few broad methods calling 3+ subsystem classes. About SIMPLIFYING an interface.',
    test: 'Look for the underlined getInstance(). No static accessor → not a Singleton.',
  },
  {
    a: 'Iterator', b: 'Composite',
    same: 'Both are about collections of things.',
    aTell: 'A separate iterator object walks a collection with hasNext()/next(); the collection hides its storage.',
    bTell: 'The collection IS a node in a tree and shares an interface with single items.',
    test: 'hasNext()/next() and createIterator() → Iterator. Inherit + 0..* aggregate the same type → Composite.',
  },
];

/* ---------- per-pattern field guide ---------- */

export interface RoleHint { role: string; find: string }
export interface Variant { name: string; looks: string }

export interface PatternGuide {
  pattern: PatternName;
  /** plain-language purpose */
  oneLiner: string;
  /** the single strongest visual tell */
  fiveSecond: string;
  /** things you will literally see: names, signatures, notes */
  tells: string[];
  /** structural rules the trainer checks (all must hold) */
  checklist: string[];
  /** every graded role, in the course's names */
  roles: RoleHint[];
  /** forms the pattern can take in a generated/exam diagram */
  variants: Variant[];
  /** look-alikes and how to rule them out */
  notIt: string[];
  /** patterns to mix into a drill with this one */
  confusers: PatternName[];
}

export const FIELD_GUIDE: PatternGuide[] = [
  /* ----- Creational ----- */
  {
    pattern: 'Singleton',
    oneLiner: 'A class that guarantees there is exactly one instance of itself and hands it out through a static accessor.',
    fiveSecond: 'Inside ONE box: an underlined `-instance` of the class’s own type, a private constructor (`-Logger()`), and an underlined `+getInstance(): Logger`.',
    tells: [
      'Underline means static. Both the instance field and getInstance() are underlined.',
      'The constructor has a minus sign: nobody outside can call `new`.',
      'A self-association: a line looping from the box back to itself.',
      'Notes: `if (instance == null) instance = new X()` (lazy), `synchronized getInstance()` (thread-safe), or “created when the class loads” / `= new X()` on the field (eager).',
      'Clients have a dashed dependency (sometimes labelled “asks”) and maybe a field of the Singleton’s type.',
      'Typical names: AuditLogger, AppConfig, DatabaseConnection, PrintSpooler, DeviceRegistry, TicketNumberGenerator.',
    ],
    checklist: [
      'A static attribute whose type is the class itself.',
      'Every constructor is private.',
      'A public static getInstance() that returns the class.',
      'Any Client depends on the Singleton.',
    ],
    roles: [
      { role: 'Singleton', find: 'The one class with the static instance and getInstance().' },
      { role: 'Client', find: 'Each class with a dependency to it that asks for the instance. Optional.' },
    ],
    variants: [
      { name: 'Lazy', looks: 'Note with the `if (instance == null)` check inside getInstance().' },
      { name: 'Eager', looks: 'Field initialised on the spot: `-instance: X = new X()`; getInstance() just returns it.' },
      { name: 'Thread-safe', looks: 'Note shows `synchronized getInstance()`.' },
    ],
    notIt: [
      'Static utility classes (FileUtils, Validation, Input, TimeHelper, SerializationHelper, FSConfig): every method underlined, but no instance field and no getInstance(). Not a Singleton.',
      'An underlined `-serialVersionUID: long` is Java serialization boilerplate, not a Singleton instance.',
      'A factory’s create method returns a product, not the factory itself.',
    ],
    confusers: ['Factory Method', 'Facade', 'Builder'],
  },
  {
    pattern: 'Builder',
    oneLiner: 'A Director runs a fixed recipe of build steps on a Builder; different concrete builders produce different results from the same recipe.',
    fiveSecond: 'A class (the Director) holding an abstract Builder that declares several `buildX()` steps plus `getProduct()`/`getResult()`, with a note on the Director calling the steps in order.',
    tells: [
      'Director method such as `makeMeal()`, `construct()`, `assemble()` with a note: `builder.buildMain(); builder.buildSide(); builder.buildDrink()`.',
      'The Builder’s steps are italic (abstract) and named build…/set… for the parts.',
      'A Product class with a setter per part (`setMain`, `setSide`…) and `display()`.',
      'Each Concrete Builder holds or creates the Product and implements every step.',
      'Client note: `Builder b = new KidsMealBuilder(); Director d = new Director(b); d.makeMeal()`.',
    ],
    checklist: [
      'Exactly one Director, and it aggregates the Builder.',
      'The Builder is abstract or an interface with at least 2 construction steps.',
      'At least 2 Concrete Builders, each implementing every step.',
      'The Builder creates/holds the Product and has a method returning it.',
    ],
    roles: [
      { role: 'Director', find: 'Holds the Builder and sequences the steps (the note with several builder.build… calls).' },
      { role: 'Builder', find: 'The abstract type with the build steps.' },
      { role: 'Concrete Builder', find: 'Every subclass implementing the steps.' },
      { role: 'Product', find: 'The complex object being assembled (returned by getProduct()).' },
      { role: 'Client', find: 'Creates a concrete builder, hands it to the Director, asks for the result (often has main()).' },
    ],
    variants: [
      { name: 'Standard', looks: 'One Director, one abstract Builder, 2+ concrete builders, one Product. The Director’s step order is the recipe.' },
    ],
    notIt: [
      'A constructor with many parameters is not Builder: look for the Director and the step methods.',
      'Abstract Factory returns finished products in one call each, with no Director and no steps.',
      'Template Method also fixes a sequence of steps, but inside the base class itself, not in a separate Director object.',
    ],
    confusers: ['Abstract Factory', 'Template Method', 'Factory Method'],
  },
  {
    pattern: 'Factory Method',
    oneLiner: 'Object creation is pushed into a method (create…) that returns an abstract product, so code using the product never says `new ConcreteProduct()`.',
    fiveSecond: 'A method named create…/make… whose return type is an abstract product with 2+ concrete subclasses, plus notes reading `return new ConcreteProductA()`.',
    tells: [
      '`+createProduct(): Product` (italic in an abstract Creator, normal in each Concrete Creator).',
      'Notes on the creators: `return new Vanilla()`.',
      'Dashed dependency arrows from creators to the concrete products they instantiate.',
      'The Client holds the Creator (`-creator: Creator`) and never touches concrete products.',
      'The creator often also has an ordinary method (`anOperation()`, `orderIceCream()`) that uses the product.',
    ],
    checklist: [
      'One Creator with factory method(s) that return products.',
      'An abstract Product with at least 2 Concrete Products (a real hierarchy).',
      'Classic form: the Creator is abstract and has at least 2 Concrete Creators, each overriding the factory method.',
      'The Client holds the Creator.',
    ],
    roles: [
      { role: 'Creator', find: 'The class that declares the create method(s).' },
      { role: 'Concrete Creator', find: 'Each subclass overriding create… (classic form only; absent in the one-creator form).' },
      { role: 'Product', find: 'The abstract return type of the create method.' },
      { role: 'Concrete Product', find: 'Every subclass of the Product.' },
      { role: 'Client', find: 'The class holding the Creator.' },
    ],
    variants: [
      { name: 'Classic (GoF)', looks: 'Abstract Creator with italic `createProduct(): Product`; ConcreteCreatorA/B each override it and `return new` their own product. The subclass decides.' },
      { name: 'Course “variation”', looks: 'One concrete Creator with a separate create method per product (`createVanilla(): Vanilla`, `createChocolate(): Chocolate`) and dashed arrows to each. Still Factory Method; there’s simply no Concrete Creator role.' },
    ],
    notIt: [
      'A class called …Factory with only a constructor and getters, and no product hierarchy, is the constructor “factory” trap.',
      'If the factory has one create method per product TYPE and makes families, it is Abstract Factory.',
      'getInstance() returns the class itself: that’s Singleton, not a factory.',
    ],
    confusers: ['Abstract Factory', 'Builder', 'Template Method'],
  },
  {
    pattern: 'Abstract Factory',
    oneLiner: 'One factory interface creates a whole matching family of products; swap the factory and you swap the family.',
    fiveSecond: 'An abstract factory with 2+ create methods returning DIFFERENT abstract product types, 2+ concrete factories, and product classes whose names pair up by family (HighRes…/LowRes…, ProductA1/ProductB1).',
    tells: [
      'A grid of products: rows are product types (A, B), columns are families (1, 2). Concrete names share a family prefix or suffix.',
      'Each Concrete Factory has dashed arrows to one product of EACH type.',
      'Notes on factories: `createA() { return new ProductA1() }`.',
      'Client has `-factory: AbstractFactory` and an operation that takes the factory as a parameter: `+operation(factory: AbstractFactory)`.',
    ],
    checklist: [
      'One Abstract Factory (abstract or interface).',
      'At least 2 Abstract Products, each with at least 2 Concrete Products.',
      'At least 2 Concrete Factories deriving from the Abstract Factory.',
      'Every Concrete Factory creates one of each product: a complete family.',
      'The Client aggregates the Abstract Factory and receives it as a parameter.',
    ],
    roles: [
      { role: 'Abstract Factory', find: 'The abstract type with one create method per product type.' },
      { role: 'Concrete Factory', find: 'Each family’s factory.' },
      { role: 'Abstract Product', find: 'Each abstract product type (there are 2+; tag them all).' },
      { role: 'Concrete Product', find: 'Every concrete product in the grid.' },
      { role: 'Client', find: 'Holds the factory and receives it as a parameter.' },
    ],
    variants: [
      { name: 'Two or three families', looks: 'Two or three concrete factories, so two or three columns in the product grid.' },
    ],
    notIt: [
      'Only one product type (just with several variants) → Factory Method.',
      'A Director assembling one product in steps → Builder.',
      'Two hierarchies joined by an aggregation (not creation arrows) → look at Bridge instead.',
    ],
    confusers: ['Factory Method', 'Builder', 'Bridge'],
  },

  /* ----- Structural ----- */
  {
    pattern: 'Adapter',
    oneLiner: 'A translator class that lets the client use a class whose method names or signatures don’t match what the client expects.',
    fiveSecond: 'A class that implements/extends the client’s interface (Target) AND aggregates an unrelated class with differently named methods. The adaptee often has a third-party name (StripeAPI, HutteseSpellChecker…).',
    tells: [
      'Field and constructor for the wrapped object: `-stripeApi: StripeAPI`, `+StripeAdapter(stripeApi: StripeAPI)`.',
      'The Adapter lists the Target’s method names. The Adaptee lists DIFFERENT names for the same idea (`createCharge` vs `pay`).',
      'Note translating the call: `pay(…) { stripeApi.createCharge(…) }`.',
      'The Adaptee has no triangle into the Target hierarchy.',
      'Client depends on (or holds) the Target, never the Adapter itself.',
    ],
    checklist: [
      'The Target is an interface or abstract class.',
      'Each Adapter implements/extends the Target and aggregates the Adaptee it wraps.',
      'The Adaptee is outside the Target hierarchy.',
      'The Adaptee does NOT already have the Target’s methods (otherwise there is nothing to adapt).',
      'Any Client depends on the Target.',
    ],
    roles: [
      { role: 'Target', find: 'The interface the client codes against (the triangle the Adapter points to).' },
      { role: 'Adapter', find: 'The class with both a triangle up to Target and a diamond to the foreign class. With several adapters, tag them all Adapter.' },
      { role: 'Adaptee', find: 'The wrapped foreign class. In the adaptee-hierarchy form, the abstract adaptee and its subclasses are all Adaptee.' },
      { role: 'Client', find: 'The class that holds or depends on the Target. Optional.' },
    ],
    variants: [
      { name: 'Single', looks: 'One Adapter, one Adaptee.' },
      { name: 'Several adapters', looks: 'Two or three Adapter + Adaptee pairs under the same Target: still ONE Adapter instance.' },
      { name: 'Adaptee hierarchy', looks: 'The Adapter wraps an abstract foreign base that has its own subclasses.' },
      { name: '“Native” implementation', looks: 'A class that implements the Target directly (it already fits) may sit beside the adapters. It plays no role: leave it untagged.' },
    ],
    notIt: [
      'Own-code “Adapter” trap: the wrapped class is already in the Target hierarchy with the same methods, so nothing is being adapted.',
      'Decorator wraps the SAME type it implements; Adapter wraps a DIFFERENT one.',
      'Facade wraps many classes and implements no particular interface.',
    ],
    confusers: ['Decorator', 'Facade', 'Bridge'],
  },
  {
    pattern: 'Bridge',
    oneLiner: 'Two hierarchies — “what” (the abstraction) and “how” (the implementation) — joined by one reference so each side can grow independently.',
    fiveSecond: 'Two inheritance trees side by side, joined by ONE aggregation from the TOP of the left tree (`#impl: Implementor`) to the TOP of the right tree.',
    tells: [
      'Protected field `#impl: …` (the # lets the refined subclasses use it).',
      'Left tree (Abstraction → Refined Abstractions) has high-level operations: `draw()`, `send(msg)`.',
      'Right tree (Implementor → Concrete Implementors) has low-level primitives: `drawCircle(x, y, r)`, `sendBytes(b)`.',
      'Note on the abstraction side: `draw() { impl.drawCircle(…) }`.',
      'Concrete Implementors never point back at the Abstraction side.',
    ],
    checklist: [
      'Exactly one Abstraction, and it aggregates the Implementor.',
      'The Implementor is abstract or an interface and declares the primitive operations.',
      'At least 2 Refined Abstractions extend the Abstraction.',
      'At least 2 Concrete Implementors, EACH implementing ALL of the Implementor’s operations.',
      'Implementors hold no reference back to the abstraction side.',
    ],
    roles: [
      { role: 'Abstraction', find: 'Top of the left tree, the class holding `impl`.' },
      { role: 'Refined Abstraction', find: 'Each subclass of the Abstraction.' },
      { role: 'Implementor', find: 'Top of the right tree (abstract/interface).' },
      { role: 'Concrete Implementor', find: 'Each subclass of the Implementor.' },
      { role: 'Client', find: 'Uses the Abstraction. Optional.' },
    ],
    variants: [
      { name: 'With or without a Client', looks: 'Same two-tree shape; a Client depending on the Abstraction may or may not be drawn.' },
    ],
    notIt: [
      'Composed-of “Bridge” trap: a Whole aggregates 1..* parts (Book → Page, Cover, Spine). No single part can implement the whole abstraction, so it is not a Bridge.',
      'Strategy has only one varying hierarchy, and its Context has no subclasses.',
      'Adapter wraps one foreign class; there are no two parallel trees.',
    ],
    confusers: ['Strategy', 'Adapter', 'Decorator'],
  },
  {
    pattern: 'Composite',
    oneLiner: 'A tree in which a group (Composite) and a single item (Leaf) share one interface, so clients treat them the same.',
    fiveSecond: 'A class that inherits from the Component AND aggregates it with 0..* (a children list), with `add()`/`remove()`/`getChild()` taking or returning Component.',
    tells: [
      '`-children: List<Component>`; the diamond end reads `1`, the far end `0..*`.',
      'Note: `operation() { for each child in children child.operation() }`.',
      'Leaf classes inherit from Component but have no diamond.',
      'Typical pairs: Menu/SubMenu + MenuItem, Directory + File, Department + Employee, Flock + Duck.',
      'The Client holds a `-root: Component`.',
    ],
    checklist: [
      'One Component, abstract or an interface.',
      'At least one Leaf deriving from Component, with no children.',
      'At least one Composite deriving from Component and aggregating 0..* Components.',
      'The Composite has child-management methods that take a Component.',
      'Any Client works through the Component.',
    ],
    roles: [
      { role: 'Component', find: 'The shared abstract type at the top.' },
      { role: 'Leaf', find: 'Each subclass without children.' },
      { role: 'Composite', find: 'The subclass with the 0..* diamond back to Component.' },
      { role: 'Client', find: 'Holds/depends on the Component.' },
    ],
    variants: [
      { name: 'Tree', looks: 'Abstract Component; Composite has add/remove/getChild.' },
      { name: 'Flock style', looks: 'Component is an interface the leaves already implement (dashed triangles); the Composite (Flock) implements it too and only has add(). Like the duck simulator’s Flock of Quackables.' },
    ],
    notIt: [
      'Decorator has the same inherit + aggregate shape but holds exactly ONE object.',
      'Observer also has a 0..* list, but the Subject does not inherit from Observer.',
      'MacroCommand (a Command holding a list of Commands) sits inside a Command pattern: tag it Concrete Command.',
    ],
    confusers: ['Decorator', 'Observer', 'Iterator'],
  },
  {
    pattern: 'Decorator',
    oneLiner: 'Wrap an object in layers that each add one behaviour, while still looking like the original type.',
    fiveSecond: 'One class with BOTH a triangle up to the Component AND a diamond back to that same Component (multiplicity 1): it “is a” and “has a” the same type.',
    tells: [
      'Single field `-beverage: Beverage` (not a list) and a constructor that takes it.',
      'Concrete decorators have constructors taking the Component too: `+Mocha(beverage: Beverage)`.',
      'Note: delegate then add: `cost() { beverage.cost() … }` plus an extra method of the decorator.',
      'Client note that nests constructors: `new Whip(new Mocha(new Espresso()))`.',
      'Concrete Components inherit from Component and have no diamond.',
    ],
    checklist: [
      'One Component, abstract or an interface.',
      'At least one Concrete Component deriving from it (something to wrap).',
      'The Decorator BOTH inherits from AND aggregates the Component.',
      'At least 2 Concrete Decorators derive from the Decorator and override the operation.',
    ],
    roles: [
      { role: 'Component', find: 'The shared abstract type.' },
      { role: 'Concrete Component', find: 'Plain classes under Component with no diamond (the things that get wrapped).' },
      { role: 'Decorator', find: 'The abstract wrapper with both the triangle and the diamond.' },
      { role: 'Concrete Decorator', find: 'Each subclass of the Decorator.' },
      { role: 'Client', find: 'Works through the Component (often the nesting note). Optional.' },
    ],
    variants: [
      { name: 'Abstract Component', looks: 'Solid triangles everywhere.' },
      { name: 'Interface Component', looks: 'Dashed realization triangles to an «interface», like Quackable/QuackCounter in the duck simulator.' },
    ],
    notIt: [
      'Inheritance alone, or aggregation alone, is not a Decorator: it needs BOTH, to the same type.',
      'A 0..* list of children plus add/remove → Composite.',
      'Wrapping a different type to fit an interface → Adapter.',
    ],
    confusers: ['Composite', 'Adapter', 'Strategy'],
  },
  {
    pattern: 'Facade',
    oneLiner: 'One “front desk” class with a few simple, high-level methods that does its work by calling many subsystem classes.',
    fiveSecond: 'A single class whose links fan out to three or more unrelated concrete classes (often drawn inside a package frame), offering only a couple of broad methods like `watchMovie()` or `startTrip()`.',
    tells: [
      'Package frame named something like “Complex System” or “Home Theater” around the subsystem classes.',
      'The facade’s methods are whole tasks; the subsystem classes have many small, specific methods.',
      'Note: one facade call → several subsystem calls in a row: `watchMovie() { amp.on(); projector.on(); lights.dim() }`.',
      'The Client has a single link — to the Facade.',
      'Subsystem classes never point back to the Facade.',
    ],
    checklist: [
      'Exactly one Facade class.',
      'It uses at least 3 subsystem classes.',
      'Subsystem classes do not depend on the Facade.',
      'The Facade has fewer, higher-level operations than the subsystem exposes in total.',
      'Any Client uses the Facade and does not use subsystem classes directly.',
    ],
    roles: [
      { role: 'Facade', find: 'The class in the middle with the broad methods.' },
      { role: 'Subsystem', find: 'EVERY class the facade drives. Tag each one Subsystem, not just one.' },
      { role: 'Client', find: 'The class with a dependency to the Facade.' },
    ],
    variants: [
      { name: 'Packaged', looks: 'Subsystem classes sit inside a package frame. The frame itself is not a class and gets no tag.' },
      { name: 'Loose', looks: 'No frame: find the class whose outgoing links fan out to 3+ unrelated classes.' },
    ],
    notIt: [
      'Wrapper “Facade” trap: …Facade wrapping ONE class and re-exposing the same methods. No subsystem, nothing simplified.',
      'Adapter makes one class fit an existing interface; Facade invents a new, simpler one over many classes.',
    ],
    confusers: ['Adapter', 'Decorator', 'Singleton'],
  },

  /* ----- Behavioral ----- */
  {
    pattern: 'Strategy',
    oneLiner: 'A Context holds a swappable algorithm object; each concrete strategy is one interchangeable way of doing the same job.',
    fiveSecond: 'A Context with `-x: SomeStrategy` and `setSomeStrategy(…)` aggregating an abstract type that declares exactly ONE method, implemented by 2+ concrete classes.',
    tells: [
      'Setter and/or constructor parameter for the strategy field.',
      'Note on the Context: `checkout(…) { return taxCalculator.calculate(total) }`.',
      'Concrete names are variants of the same idea (FlatTax / ProgressiveTax / NoTax; Cash / Card / Wallet payment).',
      'The strategy type has a single (italic) method; every concrete class implements just that.',
      'The base is usually named for its job (TaxCalculator), not “Strategy”.',
    ],
    checklist: [
      'Exactly one Context, and it aggregates each Strategy.',
      'Each Strategy is abstract or an interface.',
      'Each Strategy declares a SINGLE algorithm method.',
      'Each Strategy has at least 2 Concrete Strategies implementing that method.',
      'Any Client uses the Context.',
    ],
    roles: [
      { role: 'Context', find: 'The class holding the strategy field and setter.' },
      { role: 'Strategy', find: 'The abstract type with the one algorithm method.' },
      { role: 'Concrete Strategy', find: 'Every implementation of it.' },
      { role: 'Client', find: 'Uses the Context (and usually chooses the strategy). Optional.' },
    ],
    variants: [
      { name: 'Single hierarchy', looks: 'One strategy field, one family of algorithms.' },
      { name: 'Several hierarchies on one Context', looks: 'The Context holds 2–3 strategy fields (e.g. `-taxCalculator`, `-shippingPolicy`), each its own one-method family. That is the CORRECT form from the Mistakes deck and it is ONE Strategy instance: tag every base Strategy and every implementation Concrete Strategy under the same number.' },
    ],
    notIt: [
      'Multi-algorithm “Strategy” trap: one strategy type bundling several unrelated methods (assignSpot, computeFee, openGate). That is aggregation abuse, not Strategy.',
      'If the holder has subclasses of its own and the held type has several primitive operations → Bridge.',
      'If each concrete class holds a receiver and is triggered by an invoker → Command.',
      'Varying steps by subclassing an abstract base → Template Method.',
    ],
    confusers: ['Bridge', 'Template Method', 'Command'],
  },
  {
    pattern: 'Template Method',
    oneLiner: 'An abstract class fixes the order of steps in one concrete method; subclasses fill in some steps but never change the order.',
    fiveSecond: 'An abstract class with one NON-italic (concrete) method plus several step methods, some italic (abstract), and a note showing that method calling the steps in order.',
    tells: [
      'Note: `prepareRecipe() { boilWater(); brew(); pourInCup(); addCondiments() }`.',
      'Steps in the base are a mix: italic ones subclasses must supply, normal ones shared by all.',
      'Subclasses list ONLY the abstract steps (and maybe the hook). They never list the template method.',
      'Hook: a boolean method such as `customerWantsCondiments(): boolean`, used in the note as `if (hook()) step()`.',
      'Typical names: CaffeineBeverage → Tea/Coffee, DataImporter, GameLevel, VehicleInspection, TestScorer.',
    ],
    checklist: [
      'Exactly one abstract class.',
      'It defines a concrete template method that sequences the steps.',
      'The template method calls at least 3 steps defined in the abstract class.',
      'At least one step is abstract.',
      'At least 2 Concrete Classes implement every abstract step and do NOT override the template method.',
    ],
    roles: [
      { role: 'Abstract Class', find: 'The base holding the template method.' },
      { role: 'Concrete Class', find: 'Every subclass filling in steps.' },
    ],
    variants: [
      { name: 'Plain', looks: 'Template calls steps in a straight line.' },
      { name: 'Hook', looks: 'A boolean hook guards one step; a subclass may override the hook.' },
    ],
    notIt: [
      'Override “Template” trap: abstract base with independent abstract methods (clockIn, takeBreak, clockOut), all overridden, and no method sequencing them. Plain inheritance.',
      'Domain hierarchies such as Vehicle with one abstract `#moveVehicle(…)`: one overridable method is not a template unless a concrete method calls 3+ steps (look for the note).',
      'Swapping an algorithm by holding an object → Strategy.',
      'A separate Director calling build steps → Builder.',
    ],
    confusers: ['Strategy', 'Builder', 'Factory Method'],
  },
  {
    pattern: 'Observer',
    oneLiner: 'A subject keeps a list of listeners and calls update() on all of them when its state changes.',
    fiveSecond: 'A class with a 0..* aggregation to an abstract type that declares `update()`, plus methods taking that type (register/add/subscribe/attach and their opposites) and a notify/publish method.',
    tells: [
      '`-observers: List<Observer>` and multiplicity 0..* at the observer end.',
      'Method sets you will see: registerObserver / unregisterObserver / notifyObservers, addObserver / removeObserver / notifyObservers, subscribe / unsubscribe / publish, attach / detach / notifyAll.',
      'Every add/remove method takes the Observer type as its parameter: that is how you know which type is the Observer.',
      'Note: `for each observer in observers observer.update(…)`.',
      'Concrete observers implement `update(…)` and often `display()`; some keep a `-subject: Subject` back-reference.',
    ],
    checklist: [
      'Exactly one Subject, aggregating the Observer with multiplicity 0..*.',
      'The Subject has at least 2 methods taking an Observer (add and remove) and a notify/publish method.',
      'The Observer is abstract or an interface and declares update().',
      'At least 2 Concrete Observers implement update().',
      'A Concrete Subject, if drawn, derives from the Subject.',
    ],
    roles: [
      { role: 'Subject', find: 'The class with the list and add/remove/notify (the abstract base in the two-level form).' },
      { role: 'Concrete Subject', find: 'The subclass holding the actual state (`getState()`) when there is an abstract Subject. Optional.' },
      { role: 'Observer', find: 'The abstract type declaring update().' },
      { role: 'Concrete Observer', find: 'Each implementation of update().' },
      { role: 'Client', find: 'Uses the Subject. Optional.' },
    ],
    variants: [
      { name: 'Simple', looks: 'One concrete Subject owns the list and the state.' },
      { name: 'Abstract subject', looks: 'Abstract Subject holds the list and methods; a Concrete Subject extends it with the state.' },
    ],
    notIt: [
      'A one-to-one call is not Observer: look for the 0..* collection and the notify loop.',
      'A list holder that also inherits from the listed type → Composite.',
      'A list of Commands executed in a loop → MacroCommand (Command pattern).',
    ],
    confusers: ['Composite', 'Command', 'Iterator'],
  },
  {
    pattern: 'Iterator',
    oneLiner: 'Walk any collection with hasNext()/next() without knowing whether it stores an array, a List or a Map inside.',
    fiveSecond: 'An abstract type with `hasNext()` and `next()` (or `getNext()`), plus a collection type with `createIterator(): Iterator`.',
    tells: [
      'Concrete collections store their items DIFFERENTLY: `-items: MenuItem[]` vs `-items: ArrayList<MenuItem>` vs `HashMap<…>`. That difference is the whole point.',
      'Note on a collection: `return new DinerMenuIterator(this)`.',
      'Concrete iterators keep `-position: int` and a reference to their collection.',
      'Dashed arrow from each concrete collection to its own concrete iterator.',
      'Client (e.g. Waitress) depends on the Iterator and the collection interface only.',
    ],
    checklist: [
      'One Iterator, abstract or an interface, with hasNext() and next()/getNext().',
      'One Aggregate, abstract or an interface, with createIterator() returning the Iterator.',
      'Each Concrete Aggregate derives from the Aggregate and creates its own Concrete Iterator.',
      'Each Concrete Iterator derives from the Iterator.',
      'Concrete collections use different internal storage.',
      'Any Client traverses through the Iterator.',
    ],
    roles: [
      { role: 'Iterator', find: 'The abstract type with hasNext()/next().' },
      { role: 'Concrete Iterator', find: 'Each implementation (one per collection).' },
      { role: 'Aggregate', find: 'The collection interface with createIterator() (also called IterableCollection; the graded role name is Aggregate).' },
      { role: 'Concrete Aggregate', find: 'Each concrete collection.' },
      { role: 'Client', find: 'Walks the collections through the Iterator.' },
    ],
    variants: [
      { name: 'One or two collections', looks: 'One or two concrete collections, each with its own concrete iterator.' },
    ],
    notIt: [
      'A class that merely has a List field is not an Iterator pattern.',
      'createIterator() is a factory method in disguise, but its product has hasNext()/next(): tag it Iterator, not Factory Method.',
      'A tree of parts sharing one interface → Composite.',
    ],
    confusers: ['Composite', 'Factory Method', 'Observer'],
  },
  {
    pattern: 'Command',
    oneLiner: 'Turn a request into an object with execute(), so an invoker (a button, a waiter, a remote) can trigger it without knowing who does the work.',
    fiveSecond: 'An abstract type with `execute()` (maybe `undo()`); each concrete command holds a Receiver field and calls one action on it; an Invoker holds a Command.',
    tells: [
      'Concrete names read like actions: LightOnCommand, GarageDoorOpenCommand, PlaceOrderCommand.',
      'Receiver field in each concrete command: `-light: Light`.',
      'Notes: `execute() { light.on() }`, `undo() { light.off() }`.',
      'Invoker with `setCommand(c: Command)` and a trigger method whose note is `command.execute()`.',
      'MacroCommand holding `-commands: List<Command>` with note `for each c in commands c.execute()`.',
      'Client (often with `main()`) wires everything: depends on Invoker, Command and Receiver.',
    ],
    checklist: [
      'One Command, abstract or an interface, declaring execute().',
      'The Invoker aggregates the Command.',
      'At least 2 Concrete Commands implement execute() (and undo() if declared).',
      'Each Concrete Command references the Receiver it calls (a MacroCommand references Commands instead).',
      'Any Client configures the Invoker.',
    ],
    roles: [
      { role: 'Command', find: 'The abstract type with execute().' },
      { role: 'Concrete Command', find: 'Each implementation, including a MacroCommand.' },
      { role: 'Invoker', find: 'Holds a Command and calls execute() (remote, button, waiter).' },
      { role: 'Receiver', find: 'The class that actually does the work — the type of the field inside a concrete command. Tag every receiver.' },
      { role: 'Client', find: 'Creates the commands and configures the invoker.' },
    ],
    variants: [
      { name: 'Basic', looks: 'execute() only.' },
      { name: 'Undo', looks: 'execute() and undo(); notes show both.' },
      { name: 'Macro', looks: 'A MacroCommand holding a list of Commands and executing each.' },
    ],
    notIt: [
      'A plain method call between two classes is not Command: look for execute() objects held by an invoker.',
      'If the held object computes something for its holder and has no receiver → Strategy.',
      'MacroCommand looks like a Composite, but it belongs to the Command instance.',
    ],
    confusers: ['Strategy', 'Observer', 'Composite'],
  },
];

/* ---------- traps and noise ---------- */

export interface TrapGuide { kind: TrapKind; name: string; looksLike: PatternName; see: string; tempting: string; test: string; real: string }

export const TRAP_GUIDE: TrapGuide[] = [
  {
    kind: 'wrapperFacade', name: 'Wrapper “Facade”', looksLike: 'Facade',
    see: 'A class named …Facade with a diamond to ONE class and the same method names as that class.',
    tempting: 'The name says Facade and it sits in front of another class.',
    test: 'Count what it drives: a Facade needs a subsystem of 3+ classes. Compare methods: a Facade offers fewer, broader ones. One class + same methods = just a wrapper.',
    real: 'One class over 3+ subsystem classes with simplified, task-level methods.',
  },
  {
    kind: 'ownCodeAdapter', name: 'Own-code “Adapter”', looksLike: 'Adapter',
    see: 'XAdapter implements base B and wraps X — but X is itself a subclass of B, with the same methods.',
    tempting: 'Adapter name, implements an interface, aggregates a class: the silhouette matches perfectly.',
    test: 'Follow the wrapped class’s triangle. If it leads into the same Target hierarchy, or the class already has the Target’s method names, there is nothing to adapt.',
    real: 'The Adaptee sits outside the Target hierarchy and has a mismatched API (often a third-party name).',
  },
  {
    kind: 'multiAlgorithmStrategy', name: 'Multi-algorithm “Strategy”', looksLike: 'Strategy',
    see: 'A Context with `-strategy` + `setStrategy()`; the strategy type declares 3 unrelated methods (assignSpot, computeFee, openGate) and 2 subclasses implement them all.',
    tempting: 'Every surface marker of Strategy is present, including the name.',
    test: 'Count the abstract methods on the strategy type. Exactly one algorithm → Strategy. Several unrelated ones → “aggregation abuse”. Ask: could I swap the fee rule without swapping the gate rule? If not, it isn’t a Strategy.',
    real: 'One strategy hierarchy per algorithm (the several-hierarchies form).',
  },
  {
    kind: 'composedOfBridge', name: 'Composed-of “Bridge”', looksLike: 'Bridge',
    see: 'An abstract Whole (Book) with `#parts: List<…>` and a 1..* aggregation to a part hierarchy (Page, Cover, Spine); the Whole has refined subclasses (EBook, Newspaper).',
    tempting: 'Two trees joined by an aggregation from the top of one to the top of the other: exactly the Bridge silhouette.',
    test: 'Could ONE implementor implement the whole abstraction by itself? A Page can’t be a Book; each part overrides only one operation. Also the multiplicity: 1..* parts vs Bridge’s single `impl`.',
    real: 'Every Concrete Implementor implements all the Implementor’s operations (any drawing API can draw every shape).',
  },
  {
    kind: 'constructorFactory', name: 'Constructor “Factory”', looksLike: 'Factory Method',
    see: 'A class named …Factory with only a constructor and a getter, and a dashed arrow to one concrete class.',
    tempting: '“Factory” in the name and an arrow to the thing it supposedly makes.',
    test: 'Look for a create…() method returning an abstract product with 2+ concrete subclasses. Constructor only, or a single concrete product with no hierarchy → not a factory.',
    real: 'Factory methods that return abstract products, and several product classes.',
  },
  {
    kind: 'overrideTemplate', name: 'Override “Template”', looksLike: 'Template Method',
    see: 'An abstract base with 3 italic methods (clockIn, takeBreak, clockOut); 2 subclasses override all 3. No note.',
    tempting: 'Abstract class + subclasses filling in abstract methods looks like “fill in the steps”.',
    test: 'Find the template method: a concrete method in the base that CALLS the steps in a fixed order (usually shown in a note). None → plain inheritance.',
    real: 'A concrete template method calling 3+ steps, at least one abstract; subclasses never override the template.',
  },
];

export const NOISE: { what: string; why: string }[] = [
  { what: 'Static utility classes: FileUtils, Validation, Input, TimeHelper, SerializationHelper, FSConfig', why: 'Every method underlined (static), no instance, no getInstance(). Helpers, not Singletons and not Facades.' },
  { what: 'Generic value holders: Triple<T>, Pair, Output', why: 'Fields, a constructor, getters, equals(). Data, not behaviour.' },
  { what: 'The Serializable lollipop and `static -serialVersionUID: long`', why: 'Java serialization, copied from the course’s StudentRepo diagrams. Not a pattern.' },
  { what: 'Domain hierarchies such as Vehicle → EnginePoweredVehicle → Car', why: 'Ordinary inheritance. An abstract method that subclasses override does not make a Template Method unless a concrete method sequences 3+ steps.' },
  { what: 'Plain associations with multiplicities (City 1 — 0..* Vehicle)', why: 'A 0..* link alone is not Observer or Composite. Those need the matching methods and the abstract type.' },
  { what: 'The application class (…App, …System with main())', why: 'Often the Client of one or more patterns — tag it Client only where it actually uses the pattern’s entry class, once per instance.' },
];

/* ---------- tagging & grading ---------- */

export const ROLE_TIPS: Step[] = [
  {
    title: 'Pattern AND role, for every class',
    body: 'Each instance scores for being found and for the role of each of its classes. A correct pattern with half the classes tagged still loses half the role points, so tag every Concrete Strategy, every Subsystem class, every Receiver, and the Client.',
  },
  {
    title: 'Use the course’s role names',
    body: 'The roles are graded by name: Aggregate (not IterableCollection), Abstract Class / Concrete Class (Template Method), Subsystem (each class behind a Facade), Abstract Product (each product base in Abstract Factory). Several concrete classes share the same role name.',
  },
  {
    title: 'Number repeated patterns',
    body: 'If the same pattern appears twice, tag the first set #1 and the second #2, and keep every class of one instance on the same number. Exam-size diagrams sometimes repeat a pattern on purpose.',
  },
  {
    title: 'One class, two patterns',
    body: 'Exam diagrams overlap patterns: one class can play a role in two instances. Common overlaps: a domain entity is the Context of a Strategy and also the Abstraction of a Bridge; a Concrete Product of a factory is also the Concrete Component of a Decorator (the duck simulator); the App class is the Client of several patterns. Add a tag for each.',
  },
  {
    title: 'Optional roles',
    body: 'Client, Concrete Subject and Concrete Creator may be missing. Don’t invent them: only tag a Client that really depends on or holds the pattern’s entry class.',
  },
  {
    title: 'Who is the Client?',
    body: 'The class that uses the pattern’s front door: the Context (Strategy), Facade, Target (Adapter), Component (Decorator, Composite), Invoker (Command), Subject (Observer), Creator (Factory Method), Abstract Factory, Director (Builder), Iterator + Aggregate, Abstraction (Bridge), or the Singleton.',
  },
  {
    title: 'Leave traps and noise alone',
    body: 'Tagging a trap or a backbone class as a pattern counts against you. When you have ruled a class out, either leave it untagged or mark it “Not a pattern”.',
  },
];

/* ---------- self-test ---------- */

export interface Scenario { q: string; answer: PatternName | 'Trap' | 'Not a pattern'; why: string }

export const SELF_TEST: Scenario[] = [
  { q: '`Order` has `-pricing: PricingPolicy` and `setPricing(p: PricingPolicy)`. `PricingPolicy` declares only `price(o: Order): double`; `RegularPricing`, `HolidayPricing` and `ClearancePricing` implement it.', answer: 'Strategy', why: 'Context with a setter, holding a one-method abstract type with 3 interchangeable implementations. Order = Context, PricingPolicy = Strategy, the three = Concrete Strategy.' },
  { q: '`Beverage` (italic) has subclasses `Espresso` and `CondimentDecorator`. `CondimentDecorator` has `-beverage: Beverage` (multiplicity 1); `Milk` and `Mocha` extend it.', answer: 'Decorator', why: 'CondimentDecorator both extends and holds ONE Beverage. Espresso = Concrete Component; Milk, Mocha = Concrete Decorator.' },
  { q: '`MenuComponent` (italic) has subclasses `MenuItem` and `Menu`. `Menu` has `-children: List<MenuComponent>` (0..*) and `add(c: MenuComponent)`.', answer: 'Composite', why: 'Menu inherits from AND holds many MenuComponents. MenuItem = Leaf, Menu = Composite.' },
  { q: '`RemoteControl` (italic) has `#device: Device` and subclasses `BasicRemote`, `AdvancedRemote`. `Device` declares `on()`, `off()`, `setVolume(v)`; `Tv` and `Radio` implement all three.', answer: 'Bridge', why: 'Two hierarchies joined at the top by a protected impl field; the holder has its own subclasses; each device implements every primitive.' },
  { q: '`ReportFacade` has `-report: Report` and the same three methods as `Report`: `open()`, `edit()`, `print()`.', answer: 'Trap', why: 'Wrapper “Facade”: one class, same methods. No subsystem, nothing simplified.' },
  { q: '`TicketFactory` has `+TicketFactory()` and `+getCount(): int`, and a dashed arrow to `Ticket`. `Ticket` has no subclasses.', answer: 'Trap', why: 'Constructor “Factory”: no create method returning an abstract product, no product hierarchy.' },
  { q: '`WeatherData` has `-displays: List<Display>` (0..*), `registerDisplay(d: Display)`, `removeDisplay(d: Display)`, `notifyDisplays()`. `Display` declares `update(temp: double)`; three displays implement it.', answer: 'Observer', why: '0..* list of an abstract type with update(), plus add/remove/notify. WeatherData = Subject, Display = Observer.' },
  { q: '`AuditLogger` has an underlined `-instance: AuditLogger`, a constructor `-AuditLogger()` and an underlined `+getInstance(): AuditLogger`.', answer: 'Singleton', why: 'All three Singleton markers in one box.' },
  { q: '`FileUtils` has only underlined methods: `appendToFile(…)`, `readLineByLine(…)`, `createDirectory(…)`.', answer: 'Not a pattern', why: 'A static utility class: no instance field and no getInstance().' },
  { q: '`RemoteControl` has `-slot: Command`, `setCommand(c: Command)` and `pressButton()`. `LightOnCommand` has `-light: Light` and a note `execute() { light.on() }`.', answer: 'Command', why: 'RemoteControl = Invoker, LightOnCommand = Concrete Command, Light = Receiver.' },
  { q: '`GuiFactory` declares `createButton(): Button` and `createCheckbox(): Checkbox`; `WinFactory` and `MacFactory` implement both; `WinButton`, `MacButton`, `WinCheckbox`, `MacCheckbox` exist.', answer: 'Abstract Factory', why: 'Two product TYPES made together as families by 2 concrete factories.' },
  { q: '`CaffeineBeverage` (italic) has `prepareRecipe()` in normal font and italic `brew()`, `addCondiments()`. Its note shows `prepareRecipe()` calling `boilWater()`, `brew()`, `pourInCup()`, `addCondiments()`. `Tea` and `Coffee` override `brew()` and `addCondiments()`.', answer: 'Template Method', why: 'A concrete method sequencing 4 steps, 2 of them abstract; subclasses fill in steps only.' },
  { q: '`Staff` (italic) declares italic `clockIn()`, `takeBreak()`, `clockOut()`. `Server` and `Busser` override all three. There is no note.', answer: 'Trap', why: 'Override “Template”: no method that sequences the steps. Plain inheritance.' },
  { q: '`Cashier` has `-builder: MealBuilder` and `makeMeal()` whose note calls `builder.buildMain()`, `builder.buildSide()`, `builder.buildDrink()`. `MealBuilder` also declares `getMeal(): Meal`.', answer: 'Builder', why: 'Cashier = Director sequencing build steps; MealBuilder = Builder; Meal = Product.' },
  { q: '`LegacyPrinterAdapter` implements `Printer` and holds `-legacy: OldDotMatrix`. `Printer` declares `print(doc: Document)`; `OldDotMatrix` has `printLine(s: String)` and no triangle to `Printer`.', answer: 'Adapter', why: 'Implements the Target and wraps a foreign class with a mismatched method.' },
  { q: '`DinerMenu` (`-items: MenuItem[]`) and `PancakeMenu` (`-items: ArrayList<MenuItem>`) implement `Menu`, which declares `createIterator(): MenuIterator`. `MenuIterator` declares `hasNext()` and `next()`.', answer: 'Iterator', why: 'Different storage hidden behind hasNext()/next(). Menu = Aggregate, DinerMenu/PancakeMenu = Concrete Aggregate.' },
  { q: '`ParkingGarage` has `-strategy: GarageStrategy` and `setStrategy()`. `GarageStrategy` declares `assignSpot()`, `computeFee()` and `openGate()`.', answer: 'Trap', why: 'Multi-algorithm “Strategy”: three unrelated algorithms in one strategy type (aggregation abuse).' },
  { q: '`IceCreamShop` has `createVanilla(): Vanilla`, `createChocolate(): Chocolate` and `orderCone()`, with a note `return new Vanilla()`. `Vanilla` and `Chocolate` extend italic `IceCream`; `Customer` holds `-shop: IceCreamShop`.', answer: 'Factory Method', why: 'The course “variation”: one Creator with a create method per product, returning members of one product hierarchy.' },
];

/* ---------- exam-day checklist ---------- */

export const CHECKLIST: string[] = [
  'Fit the whole diagram. List every italic class and «interface» with 2+ children.',
  'Read every note.',
  'Take the giveaways: getInstance, hasNext/next, execute, update + 0..*, buildX + Director, create…(): Abstract.',
  'Run the decision ladder on every remaining hinge.',
  'Double-link check: triangle AND diamond to the same type → Decorator (1) or Composite (0..*).',
  'Sweep for the hinge-less ones: Facade fan-out, Adapter + foreign class, Template note.',
  'Tag every role of every instance; check overlaps; number repeated patterns #1, #2.',
  'Trap sweep on anything named …Facade/…Adapter/…Strategy/…Factory; leave utilities and entities untagged.',
  'Recount: every hinge is a pattern role, a trap, or plain inheritance.',
];
