/**
 * Content of the walkthrough page (walkthrough.html): the smart-home blueprint from the study guide, solved one
 * step at a time the way you would on exam day. Each step says which classes the diagram should frame and
 * highlight, then explains what you see, what it means, what it can't be, and what could trip you up.
 *
 * Text uses `code` for class and member names and **bold** for emphasis.
 */

export interface WalkTable { head: string[]; rows: string[][] }

export interface WalkStep {
  id: string;
  part: string;
  title: string;
  /** classes outlined on the diagram (everything else fades); omit to draw the whole diagram plainly */
  show?: string[];
  /** classes drawn normally (neither outlined nor faded), e.g. a decoy worth looking at */
  context?: string[];
  /** what the camera frames: these classes, or the whole sheet; defaults to show + context */
  frame?: string[] | 'all';
  /** only these edges are lit ("from>to", or "from>to:kind" when two edges join the same classes) */
  edges?: string[];
  /** labels drawn on edges, keyed like `edges` */
  edgeTags?: Record<string, string>;
  /** member text (without the static/abstract markers) to highlight, by substring */
  marks?: Record<string, string[]>;
  /** labels above classes; a pattern step labels its roles automatically */
  tags?: Record<string, string>;
  /** the GUIDE_PATTERNS id this step confirms: adds role labels, the written answer and the scoreboard tick */
  pattern?: string;
  /** label every class with the patterns it belongs to */
  tagAll?: boolean;
  /** show every answer at once */
  answerKey?: boolean;
  intro: string;
  /** an ordered plan */
  plan?: string[];
  see?: string[];
  infer?: string[];
  ruleOut?: string[];
  watch?: string[];
  table?: WalkTable;
  /** text after the table */
  after?: string;
}

export const PARTS = ['Before you start', 'Pass 1 · Free points', 'Pass 2 · Interface census', 'Pass 3 · Cluster by cluster', 'Pass 4 · Check your work'] as const;

const ABSTRACT_TYPES = ['hb', 'rc', 'ri', 'hc', 'ff', 'chair', 'sofa', 'con', 'fix', 'cs', 'sd', 'cmd', 'win', 'wd', 'sen', 'ao', 'lsw', 'bulb'];
const CENSUS_ORDER = ['hb', 'ff', 'chair', 'sofa', 'con', 'fix', 'cs', 'sd', 'cmd', 'win', 'wd', 'sen', 'ao', 'lsw', 'bulb'];

export const STEPS: readonly WalkStep[] = [
  /* ---------------- before you start ---------------- */
  {
    id: 'start', part: PARTS[0], title: 'Get the lay of the land', frame: 'all',
    intro: 'This page solves the study guide\'s practice blueprint the way you would solve the real diagram: one pass at a time, saying what you see, what it means and what it can\'t be. As you scroll, the diagram on the right (on top, on a phone) zooms to the classes each step is about.',
    see: [
      'About sixty boxes and sixty lines. That\'s the scale of an exam diagram. Reading it class by class, from the top left to the bottom right, is the slowest way through it, because you don\'t know what you\'re looking for yet.',
      'The classes come in clusters. Most are a small hierarchy (one interface or abstract class with a few implementers) plus one class that holds a reference to it. Each cluster is usually one pattern, sometimes two.',
      'Most classes have friendly, themed names: houses, furniture, lights. Names tell you the **topic**. The **pattern** comes from the shape: what extends what, and who holds what.',
    ],
    plan: [
      '**Free points (≈5 min).** Sweep for notation that only one pattern uses: underlines (Singleton), notes and `{final}` (Template), `hasNext()`/`next()` (Iterator).',
      '**Interface census (≈5 min).** Circle every `«interface»` and `«abstract»` class. Nearly every pattern hangs off one.',
      '**Holder question.** For each one, ask who implements it and, more importantly, **who holds a reference to it**. The holder\'s shape names the suspect.',
      '**Cluster by cluster.** Confirm each suspect against its rules, rule out its look-alike, and write the answer down straight away.',
      '**Check your work.** Account for every class: it\'s in an answer, it plays a second role, or it\'s filler.',
    ],
    watch: [
      'This practice diagram uses honest names like `SprinklerAdapter` and `ClimateStrategy`. The exam may not. Every conclusion below is checked against the structure, so the reasoning still works when the names don\'t help.',
      'Credit is once per pattern. When you\'ve written Strategy, stop looking for Strategy.',
      'Budget your time: thirteen patterns means a few minutes each. If one cluster has taken ten minutes, write what you have, mark it and come back.',
    ],
  },
  {
    id: 'anatomy', part: PARTS[0], title: 'Read a class box', show: ['dir', 'hb', 'home'],
    marks: { hb: ['#home', 'buildExtras'], dir: ['-builder', 'HomeDirector(b'], home: ['createIterator'] },
    intro: 'Every inference later in this page comes from a handful of details inside a box. Make them automatic before you look at a single line.',
    see: [
      '**Stereotype.** `«interface»` or `«abstract»` above the name. `HomeBuilder` is `«abstract»`, and its name is in italics, the other way UML marks an abstract class.',
      '**Italic member = abstract method**, with no body; a subclass must supply it. In `HomeBuilder` only `buildExtras()` is italic, so every builder overrides that one and inherits the rest.',
      '**Visibility.** `+` public, `-` private, `#` protected. `#home: Home` is protected so the subclasses can work on the same Home. Protected members are the parent saying "my children use this". You\'ll see that in Template, Decorator and Bridge.',
      '**Fields are relationships.** `-builder: HomeBuilder` in `HomeDirector` is the same fact as the diamond line from HomeDirector to HomeBuilder. If a line is missing, the field still counts, and if a field is missing, the line still counts.',
      '**Signatures.** `name(params): ReturnType`. A method named after the class (`HomeDirector(b: HomeBuilder)`) is a constructor; taking an abstract type means the object is configured from outside. Return types are the biggest clue for the creational patterns: `createIterator(): RoomIterator` hands back an interface.',
      '**Underline = static.** It belongs to the class, not to each object. There are hardly any on a diagram, which is why the next pass starts there.',
    ],
    watch: [
      'Small concrete classes are often trimmed. `ModernChair` shows `+getStyle()` with no return type, and the bulbs show only `setLevel()`. Don\'t reject a pattern because a subclass doesn\'t repeat every inherited method.',
    ],
  },
  {
    id: 'lines', part: PARTS[0], title: 'Read the lines', show: ['pb', 'hb', 'mff', 'ff', 'lrd', 'home', 'chair'],
    edges: ['pb>hb', 'mff>ff', 'lrd>ff', 'hb>home', 'ff>chair'],
    edgeTags: { 'pb>hb': 'extends', 'mff>ff': 'implements', 'lrd>ff': 'holds (aggregation)', 'hb>home': 'association', 'ff>chair': 'dependency' },
    intro: 'Five kinds of line, all visible in this corner of the diagram. Each one answers either "is it a…?" or "does it have a…?"',
    see: [
      '**Solid line, hollow triangle** (`PoolHomeBuilder` → `HomeBuilder`): generalization, Java `extends`. Read it as "is a". The triangle points at the parent.',
      '**Dashed line, hollow triangle** (`ModernFurnitureFactory` → `FurnitureFactory`): realization, Java `implements`. Also "is a", of an interface.',
      '**Hollow diamond** (`LivingRoomDesigner` ◇— `FurnitureFactory`): aggregation, "has a" kept as a field. The diamond sits on the **holder**. A filled diamond (composition) is stronger ownership; for spotting patterns, treat both as "holds a".',
      '**Solid line, open arrowhead** (`HomeBuilder` → `Home`, "builds"): association, a long-lived reference. Also "has a" or "knows a".',
      '**Dashed line, open arrowhead** (`FurnitureFactory` ⇢ `Chair`, "creates"): dependency, a short-lived use such as a parameter, a local variable or a return value. From a factory, it points at what it makes.',
      '**Dashed line, no head**, to a folded-corner box: a note explaining the class it touches. One appears in the Template step.',
    ],
    infer: [
      'Every pattern is built from two ingredients. **Is-a** lines (triangles) make the hierarchies, and **has-a** lines (diamonds, arrows, fields) connect them. For any cluster, trace the triangles first to find the hierarchies, then find the has-a line between them. The pattern is almost always named by **who holds what**.',
      'Multiplicity on a has-a line (`*`, `0..*`, `1..*`), or a field like `List<X>` or `X[]`, means "holds many". One versus many separates Decorator from Composite, and "many" is a strong hint for Observer and Command.',
    ],
    watch: [
      'Direction matters. The triangle points at the parent and the diamond sits at the holder. Read a diamond backwards and you\'ll swap roles, for example calling the Context the Strategy.',
      'Drawing tools and instructors use association and aggregation loosely. Don\'t argue with the line style; ask "does A keep a B as a field?"',
    ],
  },

  /* ---------------- pass 1: free points ---------------- */
  {
    id: 'singleton', part: PARTS[1], title: 'Singleton: sweep for underlines', show: ['hub'], pattern: 'singleton',
    marks: { hub: ['instance: HomeHub', '-HomeHub()', 'getInstance()'] },
    intro: 'Start with the pattern you can confirm in ten seconds. Sweep the whole diagram for underlined text: UML underlines static members, and a diagram has very few of them.',
    see: [
      'Only one class has underlined members: `HomeHub`.',
      '`-instance: HomeHub` is underlined: a **private static field whose type is the class itself**.',
      '`-HomeHub()` is a **private constructor** (the `-`), so nobody outside can write `new HomeHub()`.',
      '`+getInstance(): HomeHub` is underlined: a **public static method returning the class\'s own type**.',
    ],
    infer: [
      'Private constructor, static field of its own type and a static accessor: the class controls its one and only instance. Those are all three Singleton conditions, and one or two of them on their own isn\'t enough.',
      '`HomeHub` has much more going on: a list of devices, three scenario methods and lines out to `Thermostat` and `DoorLock`. A Singleton is often **also** something else. Bookmark `HomeHub`; it comes back in the Adapter and Façade steps.',
    ],
    ruleOut: [
      '**A static utility class** (say `MathHelper` with underlined `max()` and `min()`) has static methods but no field of its own type and no private constructor. Not a Singleton.',
      '**Any underlined field** isn\'t enough: `-count: int` underlined is just a shared counter. The static field must hold the class\'s own type.',
    ],
    watch: [
      'Underlines are easy to miss in a screenshot. Zoom in on any class named like a manager, hub, registry, config, logger or controller, and check for a private constructor.',
    ],
  },
  {
    id: 'template', part: PARTS[1], title: 'Template: notes and {final}', show: ['hc', 'wood', 'brick', 'note'], pattern: 'template',
    marks: { hc: ['build(): void {final}', 'pourFoundation', 'frameWalls', 'installRoof'] },
    intro: 'Second free signal: UML notes and `{final}`. A note is the diagram\'s author explaining an algorithm, and on an exam they only explain what matters.',
    see: [
      'A note (the folded corner) is attached to `HouseConstruction` and spells out `build()` calling `pourFoundation()`, `frameWalls()` and `installRoof()`, in that order.',
      '`HouseConstruction` is `«abstract»`. `+build(): void {final}` is public, **not** italic (it has a body) and `{final}` (no subclass may override it).',
      'The three step methods are `#` protected and *italic*: abstract steps, meant for subclasses only.',
      '`WoodFrameHouse` and `BrickHouse` override the three steps, and **not** `build()`.',
    ],
    infer: [
      'The parent owns the order of the algorithm and calls the steps itself; the children only fill the steps in. That is the definition of Template Method.',
      'Every role is visible: Abstract Class `HouseConstruction`, template method `build()`, Concrete Classes `WoodFrameHouse` and `BrickHouse`. Write the template method\'s name too; the answer format asks for it.',
    ],
    ruleOut: [
      '**Builder** also builds a house in steps. Ask **who calls the steps**. Here the parent calls them on itself (inheritance). In Builder a separate Director object calls them on a builder it holds (composition), and there\'s no Director here.',
      '**Plain inheritance.** Two subclasses overriding methods isn\'t enough. Without a parent method that calls those steps in a fixed order, it\'s just polymorphism.',
      '**Factory Method** is also a concrete parent method calling a protected abstract one. The difference is the return type: a factory method returns a new product object, and these steps return `void`.',
    ],
    watch: [
      'No note and no `{final}`? Look for the shape alone: one concrete public method in an abstract class, next to several protected abstract methods.',
      'The whole diagram is about houses. Don\'t let "House" in a name pull you toward Builder; Builder and Template both live in this diagram, in different corners.',
    ],
  },
  {
    id: 'iterator', part: PARTS[1], title: 'Iterator: names that give it away', show: ['rc', 'ri', 'hri', 'home'], context: ['room'], pattern: 'iterator',
    marks: { ri: ['hasNext', 'next()'], rc: ['createIterator'], home: ['createIterator', 'rooms: List<Room>'], hri: ['-rooms', '-index'] },
    tags: { room: 'the element: no role' },
    intro: 'Third free signal: method names fixed by the pattern. `hasNext()` and `next()` only ever mean one thing.',
    see: [
      '`RoomIterator` `«interface»`: `hasNext(): boolean` and `next(): Room`.',
      '`HomeRoomIterator` implements it and keeps `-rooms: List<Room>` and `-index: int`: the items plus a cursor.',
      '`RoomCollection` `«interface»`: `createIterator(): RoomIterator`, with a dashed "creates" arrow to RoomIterator.',
      '`Home` realizes `RoomCollection`, holds `rooms: List<Room>` and implements `createIterator()`.',
    ],
    infer: [
      'A collection that hands out an iterator object, and an iterator interface with `hasNext()` and `next()`: Iterator.',
      'Map the four roles with two questions, "interface or class?" and "collection or cursor?": Abstract Collection `RoomCollection`, Concrete Collection `Home`, Abstract Iterator `RoomIterator`, Concrete Iterator `HomeRoomIterator`.',
      '`Home` is the Concrete Collection even though it\'s also what the Builder builds. Classes wearing two hats are normal; list it in both answers.',
    ],
    ruleOut: [
      '**Just a list field.** `Home` holding `List<Room>` on its own wouldn\'t be Iterator. You need the iterator interface and the method that creates one.',
      '**Composite** is a class holding a list of its own interface type. A Room isn\'t a Home, so no.',
    ],
    watch: [
      '**`Room` plays no role.** It\'s the element being walked over. Don\'t write it under Concrete Collection or Concrete Iterator. Element classes, plain data classes and enums are the commonest filler on exam diagrams.',
      'Watch for other spellings of the same thing: `first()`, `isDone()`, `currentItem()` (the textbook\'s), or classes called `Cursor`, `Walker` or `Enumerator`.',
    ],
  },

  /* ---------------- pass 2: census ---------------- */
  {
    id: 'census', part: PARTS[2], title: 'Circle every interface and abstract class', show: ABSTRACT_TYPES, frame: 'all',
    tags: Object.fromEntries([
      ...CENSUS_ORDER.map((id, i) => [id, `#${i + 1}`]),
      ['rc', '✓ Iterator'], ['ri', '✓ Iterator'], ['hc', '✓ Template'],
    ]),
    intro: 'Three patterns are down by notation. The other ten hide in structure, and nearly every pattern hangs off an interface or an abstract class. So the next pass lists them all, with two facts about each.',
    see: [
      'Eighteen abstract types in all. Three are already explained (`RoomCollection`, `RoomIterator`, `HouseConstruction`), which leaves the fifteen numbered on the diagram.',
      'For each one, note who **implements or extends** it (follow the triangles pointing at it) and who **holds** it (follow diamonds and arrows pointing at it, and check field types).',
    ],
    table: {
      head: ['#', 'Abstract type', 'Implemented / extended by', 'Held by', 'First guess'],
      rows: [
        ['1', '`HomeBuilder` «abstract»', 'Basic-, Pool-, Garage-, DeckHomeBuilder', '`HomeDirector` (◇)', 'Builder'],
        ['2', '`FurnitureFactory`', 'Modern-, VictorianFurnitureFactory', '`LivingRoomDesigner` (◇)', 'Abstract Factory'],
        ['3', '`Chair`', 'ModernChair, VictorianChair', 'returned by `createChair()`', 'a product of #2'],
        ['4', '`Sofa`', 'ModernSofa, VictorianSofa', 'returned by `createSofa()`', 'a product of #2'],
        ['5', '`Contractor` «abstract»', 'Plumber, Electrician', 'nobody', 'a creator?'],
        ['6', '`Fixture`', 'Outlet, Faucet', 'returned by `createFixture()`', 'a product of #5'],
        ['7', '`ClimateStrategy`', 'EcoMode, ComfortMode, VacationMode', '`Thermostat` (◇)', 'Strategy or Bridge'],
        ['8', '`SmartDevice`', 'Light, SprinklerAdapter', '`HomeHub` (list, *)', 'Adapter?'],
        ['9', '`Command`', 'LightsOnCommand, LightsOffCommand', '`SmartRemote` (array, *)', 'Command'],
        ['10', '`Window`', 'BasicWindow, WindowDecorator', '`WindowDecorator` (!)', 'Decorator'],
        ['11', '`WindowDecorator` «abstract»', 'Blinds, Curtains', 'nobody', 'part of #10'],
        ['12', '`Sensor` «abstract»', 'DoorSensor', 'nobody; it holds a list of #13', 'Observer'],
        ['13', '`AlarmObserver`', 'PhoneApp, Siren, PorchLight', '`Sensor` (list, *)', 'Observer'],
        ['14', '`LightSwitch` «abstract»', 'DimmerSwitch, MotionSwitch', 'nobody; it holds #15', 'Strategy or Bridge'],
        ['15', '`Bulb`', 'LedBulb, HalogenBulb', '`LightSwitch` (◇)', 'Strategy or Bridge'],
      ],
    },
    infer: [
      'Fifteen rows but only ten patterns left, so some rows belong together. Chair and Sofa are both made by #2, Fixture is made by #5, WindowDecorator implements Window, and Sensor holds AlarmObserver. Grouping them that way gives exactly ten clusters.',
    ],
    watch: [
      'Include abstract classes, not just interfaces. `Sensor`, `LightSwitch`, `Contractor` and `WindowDecorator` are abstract classes, and each anchors a pattern.',
      'Jot this list down (in the margin or the answer box) as you go. It\'s your checklist: by the end, every row must sit inside some answer.',
    ],
  },
  {
    id: 'holders', part: PARTS[2], title: 'Ask who holds each one', frame: 'all',
    show: ['dir', 'hb', 'lrd', 'ff', 'th', 'cs', 'lsw', 'bulb', 'sen', 'ao', 'sr', 'cmd', 'wd', 'win', 'hub', 'sd', 'sa', 'ls', 'con', 'fix'],
    edges: ['dir>hb', 'lrd>ff', 'th>cs', 'lsw>bulb', 'sen>ao', 'sr>cmd', 'wd>win:agg', 'hub>sd', 'sa>ls', 'con>fix'],
    edgeTags: {
      'dir>hb': 'Director → Builder', 'lrd>ff': 'client → Abstract Factory', 'th>cs': 'plain class → Strategy', 'lsw>bulb': 'abstract + subclasses → Bridge',
      'sen>ao': 'list + notify → Observer', 'sr>cmd': 'array of commands → Command', 'wd>win:agg': 'its own type → Decorator',
      'hub>sd': 'many subsystems → Façade', 'sa>ls': 'outside class → Adapter', 'con>fix': 'abstract create() → Factory Method',
    },
    intro: 'Implementers only tell you there\'s a hierarchy. The most telling fact about an interface is **what holds a reference to it**, because the holder is where the patterns differ.',
    table: {
      head: ['Who holds the interface?', 'Suspect', 'In this diagram'],
      rows: [
        ['One of its own implementers, one field', 'Decorator', '`WindowDecorator` holds a `Window`'],
        ['One of its own implementers, a list', 'Composite (not on the exam)', '—'],
        ['A class with a list plus attach / detach / notify', 'Observer', '`Sensor` holds `List<AlarmObserver>`'],
        ['A class storing many, calling only `execute()`', 'Command', '`SmartRemote` holds `Command[]`'],
        ['One plain class, often with a setter', 'Strategy', '`Thermostat` holds `ClimateStrategy`'],
        ['An abstract class that has its own subclasses', 'Bridge', '`LightSwitch` holds `Bulb`'],
        ['A Director with `construct()`', 'Builder', '`HomeDirector` holds `HomeBuilder`'],
        ['A client, and the interface is all `createX()` methods', 'Abstract Factory', '`LivingRoomDesigner` holds `FurnitureFactory`'],
        ['A class implementing a **different** interface, wrapping outside code', 'Adapter', '`SprinklerAdapter` holds `LegacySprinkler`'],
        ['Nobody; an abstract method returns it', 'Factory Method', '`Contractor.createFixture(): Fixture`'],
        ['One class holding several unrelated classes', 'Façade', '`HomeHub` uses Thermostat, DoorLock, SmartDevice'],
      ],
    },
    infer: [
      'Now every cluster has a suspect. The next ten steps confirm each one against its rules and rule out the pattern it\'s most often confused with.',
    ],
    watch: [
      '"Holds" includes a field with no line drawn, a constructor parameter that gets stored, and a setter. Check the member list, not only the lines.',
      'Strategy and Bridge both look like "class holds interface". Don\'t decide between them until you check whether the holder has subclasses.',
    ],
  },

  /* ---------------- pass 3: clusters ---------------- */
  {
    id: 'decorator', part: PARTS[3], title: 'Decorator: the loop', show: ['win', 'bw', 'wd', 'blinds', 'curt'], pattern: 'decorator',
    marks: { wd: ['#inner: Window'], win: ['describe', 'cost'] },
    intro: 'Start with the most distinctive shape on any diagram: a class that both **is** a Window and **has** a Window.',
    see: [
      '`Window` `«interface»`: `describe()` and `cost()`.',
      '`BasicWindow` implements Window and holds nothing.',
      '`WindowDecorator` `«abstract»` implements Window (dashed triangle) **and** has `#inner: Window` (the diamond line, "wraps one"). Two lines between the same pair of boxes, going opposite ways: that loop is the giveaway.',
      '`Blinds` and `Curtains` extend WindowDecorator, not Window.',
      'Every class repeats exactly the interface\'s methods, `describe()` and `cost()`.',
    ],
    infer: [
      'A wrapper of its own type adds something and forwards the call: `Blinds.cost()` returns `inner.cost()` plus the price of the blinds. Wrappers stack, so Curtains can wrap Blinds wrapping a BasicWindow. That\'s Decorator.',
      'Roles by position: the interface at the top is the Abstract Component; the implementer that holds nothing is the Concrete Component; the abstract class in the loop is the Abstract Decorator; its subclasses are the Concrete Decorators.',
    ],
    ruleOut: [
      '**Composite** also loops back, but holds a **collection** (`List<Window>`, `*`). One `inner` means Decorator.',
      '**Adapter** wraps something of a **different** type with different method names. Here the wrapped type is the very interface the wrapper implements.',
      '**Proxy** (not on the exam) wraps the same type to control access, not to add features.',
    ],
    watch: [
      'Some diagrams have no abstract decorator: each concrete decorator implements Window and holds a Window itself. Still Decorator; the loop is drawn from each of them instead.',
      'Don\'t list `BasicWindow` as a decorator just because it implements Window. A decorator must also hold one.',
      '`#inner` is protected so the concrete decorators can call it. Protected plus the same type is the wrapped object.',
    ],
  },
  {
    id: 'observer', part: PARTS[3], title: 'Observer: a list and a broadcast', show: ['sen', 'ds', 'ao', 'phone', 'siren', 'porch'], pattern: 'observer',
    marks: { sen: ['observers: List<AlarmObserver>', 'attach', 'detach', 'notifyObservers'], ao: ['update(s: Sensor)'], ds: ['isOpen', 'getState'] },
    intro: 'Next, the other cluster you can confirm from one class\'s member list.',
    see: [
      '`Sensor` `«abstract»` holds `-observers: List<AlarmObserver>` and has `attach()`, `detach()` and `notifyObservers()`. A list, register, unregister, broadcast: the whole subject contract.',
      'The line from Sensor to AlarmObserver has multiplicity `*`: one subject, many observers.',
      '`AlarmObserver` `«interface»` has one method, `update(s: Sensor)`. Three unrelated classes implement it: `PhoneApp`, `Siren`, `PorchLight`.',
      '`DoorSensor` extends Sensor and adds state: `-isOpen` and `getState()`.',
    ],
    infer: [
      'When the door opens, DoorSensor calls `notifyObservers()`, which loops over the list calling `update(this)` on each. Each observer reacts in its own way. That\'s Observer.',
      '`update(s: Sensor)` passes the subject in, so observers call `s.getState()` to pull the details (the "pull" model). `update(isOpen: boolean)` would be "push". Both are Observer.',
      'Roles: Subject is the abstract class with the list (`Sensor`); Concrete Subject is the subclass with the state (`DoorSensor`); Abstract Observer is `AlarmObserver`; Concrete Observers are the three implementers.',
    ],
    ruleOut: [
      '**Command** is also an interface with one method, several implementers and a holder. But the holder stores requests to run later, and there\'s no attach or detach.',
      '**Plain delegation.** One object calling one other object isn\'t Observer. You need the list and the notify loop.',
    ],
    watch: [
      '`PorchLight` sounds like it belongs with `Light`, `Bulb` or `LightSwitch`. It doesn\'t: it only implements AlarmObserver. Names group classes by topic; patterns group them by structure.',
      'Sometimes the subject is an interface (`Subject` with `registerObserver()`, `removeObserver()`, `notifyObservers()`) and the list lives in the concrete subject. Same roles, one level lower.',
      'Other spellings: `subscribe`/`unsubscribe`/`publish`, `addListener()`, `onEvent()`, `PropertyChangeListener`.',
    ],
  },
  {
    id: 'command', part: PARTS[3], title: 'Command: requests as objects', show: ['sr', 'cmd', 'lon', 'loff', 'light'], pattern: 'command',
    marks: { sr: ['slots: Command[]', 'press', 'undoLast'], cmd: ['execute', 'undo'], lon: ['-light: Light'], loff: ['-light: Light'] },
    intro: '`execute()` and `undo()` put Command at the top of the list for this cluster. Confirming it means finding all four roles.',
    see: [
      '`Command` `«interface»`: `execute()` and `undo()`.',
      '`LightsOnCommand` and `LightsOffCommand` implement it, and each holds `-light: Light`.',
      '`SmartRemote` holds `-slots: Command[]` (an array, `*` on the line) and has `press(slot)` and `undoLast()`. It never mentions Light.',
    ],
    infer: [
      'Each action is an object: "turn the lights on" is a LightsOnCommand that knows its Light. The remote stores commands in slots and calls `execute()` without knowing what any of them does, and it can undo the last one. That\'s Command.',
      'Map the roles by who does what. The interface is the Command; its implementers are Concrete Commands; the holder that calls `execute()` is the Invoker (`SmartRemote`); the class that does the real work is the Receiver (`Light`, whose `turnOn()` the command calls).',
      'The Client (whoever creates the commands and loads them into the remote) isn\'t drawn, so leave it out.',
    ],
    ruleOut: [
      '**Adapter.** LightsOnCommand implements one interface and wraps a class that doesn\'t implement it, which is the Adapter shape. Two tests split them. Adapter translates a whole interface method for method (`turnOn()` → `startWater()`), while a command packs one action into `execute()`, which is why there are two commands for one Light. And Adapter has no invoker storing objects to call later.',
      '**Strategy** objects are swapped to change **how** a task is done. Commands are stored requests: **what** to do, executed or undone later.',
      '**Observer.** No attach or detach and no broadcast; the remote calls one chosen command.',
    ],
    watch: [
      '`undo()`, a history stack, a queue or a log are strong Command hints. `execute()` alone isn\'t enough, so find the invoker.',
      '`Light` also implements `SmartDevice`, so it shows up in the Adapter cluster too. It\'s a trap there, handled in that step.',
    ],
  },
  {
    id: 'builder', part: PARTS[3], title: 'Builder: a Director and its steps', show: ['dir', 'hb', 'bb', 'pb', 'gb', 'db', 'home'], pattern: 'builder',
    marks: { dir: ['-builder', 'construct'], hb: ['buildWalls', 'buildDoors', 'buildWindows', 'buildRoof', 'buildExtras', 'getHome'] },
    intro: 'Back to the top left. Census row #1 was an abstract class held by something called a Director.',
    see: [
      '`HomeBuilder` `«abstract»` has four step methods (`buildWalls()`, `buildDoors()`, `buildWindows()`, `buildRoof()`), one abstract step (`buildExtras()`) and `getHome(): Home`, the result getter.',
      'Four subclasses: Basic-, Pool-, Garage- and DeckHomeBuilder. Each overrides only `buildExtras()`.',
      '`HomeDirector` holds a HomeBuilder (the diamond), takes one in its constructor, and has `construct(): Home`.',
      '`HomeBuilder` → `Home`, "builds". Home is one object with many parts: walls, roof, extras, rooms.',
    ],
    infer: [
      'The Director knows the **order** (walls, doors, windows, roof, extras), the builder knows **how** to make each part, and `getHome()` hands back the finished product. Swap the builder and the same `construct()` makes a different house. That\'s Builder.',
      'Roles: Director `HomeDirector`, Abstract Builder `HomeBuilder`, Concrete Builders (all four), Product `Home`.',
    ],
    ruleOut: [
      '**Template** has ordered steps too. In Template the parent calls its own steps; here a separate Director calls them on a builder it holds. Composition, not inheritance.',
      '**Abstract Factory** is also creational, with a hierarchy of makers. But each `createX()` returns a finished, separate product. Builder\'s steps return `void` and add to one product, which you fetch at the end.',
      '**Factory Method.** There\'s no single abstract `create…()` returning an interface.',
    ],
    watch: [
      'The concrete builders look thin, one method each. That\'s still Builder: they inherit the common steps and change the part that differs.',
      'This is the Week 9 "Building Houses" lab. If the exam reuses it, the four houses will look like this.',
      'Some Builders have no Director, and the client calls the steps itself. The step methods plus a `getResult()`-style method still identify it. If a Director is drawn, include it.',
    ],
  },
  {
    id: 'af', part: PARTS[3], title: 'Abstract Factory: families of products', show: ['lrd', 'ff', 'mff', 'vff', 'chair', 'sofa', 'mc', 'vc', 'ms', 'vs'], pattern: 'af',
    marks: { ff: ['createChair', 'createSofa'], lrd: ['-factory'] },
    intro: 'Census rows #2, #3 and #4: one factory interface and two product interfaces.',
    see: [
      '`FurnitureFactory` `«interface»` has **two** creation methods, `createChair(): Chair` and `createSofa(): Sofa`, each returning a different interface.',
      'Two factories implement both: `ModernFurnitureFactory` and `VictorianFurnitureFactory`.',
      'Two product interfaces, `Chair` and `Sofa`, each with a Modern and a Victorian implementation. The prefixes line up with the factories.',
      '`LivingRoomDesigner` holds `-factory: FurnitureFactory` and has `furnish()`.',
    ],
    infer: [
      'Each factory makes a whole matching **family** (all Modern or all Victorian), and the designer never names a concrete class. That\'s Abstract Factory.',
      'To list the concrete products, cross the families with the product types: Modern × {Chair, Sofa} and Victorian × {Chair, Sofa}, four classes.',
      'Roles: Abstract Factory `FurnitureFactory`; Concrete Factories (2); Abstract Products `Chair` and `Sofa`; Concrete Products (4); Client `LivingRoomDesigner`.',
    ],
    ruleOut: [
      '**Factory Method** has one create method, overridden by subclasses of a creator that uses the product itself. Here there are two create methods on an interface, and the factory is handed to a separate client.',
      '**Builder** makes one product in steps. Each `createX()` here returns a complete, separate object.',
    ],
    watch: [
      'The diagram draws a "creates" arrow only to Chair, not to Sofa. Lines get left out to reduce clutter, but **signatures don\'t lie**: `createSofa(): Sofa` makes Sofa a product.',
      'Don\'t forget the Client. It\'s a role, and it\'s drawn.',
      'Two parallel trees with matching prefixes (Modern/Victorian, Win/Mac, Light/Dark) are the visual giveaway, even before you read a method.',
    ],
  },
  {
    id: 'fm', part: PARTS[3], title: 'Factory Method: one overridable create', show: ['con', 'plb', 'ele', 'fix', 'out', 'fau'], pattern: 'fm',
    marks: { con: ['installFixture', 'createFixture'], plb: ['createFixture'], ele: ['createFixture'] },
    intro: 'Census rows #5 and #6: an abstract class that nothing holds, and an interface that only gets returned.',
    see: [
      '`Contractor` `«abstract»` has a concrete `installFixture()` and an abstract protected `#createFixture(): Fixture`, which returns an interface.',
      '`Plumber` and `Electrician` extend it and override only `createFixture()`.',
      '`Fixture` `«interface»` has `install()`; `Outlet` and `Faucet` implement it. Dashed "creates" arrows run Electrician → Outlet and Plumber → Faucet.',
      'Nothing holds a Contractor or a Fixture as a field.',
    ],
    infer: [
      '`installFixture()` presumably does `Fixture f = createFixture(); f.install();`. The parent uses a product but leaves the choice of class to its subclasses. That\'s Factory Method.',
      'Roles: Creator `Contractor`; Concrete Creators `Plumber`, `Electrician`; Product `Fixture`; Concrete Products `Outlet`, `Faucet`. Name the factory method as well: `createFixture()`.',
    ],
    ruleOut: [
      '**Template** has the same skeleton: a concrete method calling a protected abstract one. The tie-breaker is what the abstract method does. It **returns a new object** of an interface type, so it\'s Factory Method (a Template Method specialised for creation, and the exam wants Factory Method).',
      '**Abstract Factory** would have a family of create methods and a separate client holding the factory. Here there\'s one product type, one create method, and the creator uses the product itself.',
    ],
    watch: [
      'A static `create(type)` with a switch inside (`if type is "outlet" return new Outlet()`) is a "simple factory", not Factory Method. Look for the **abstract** method that subclasses override.',
      'A constructor isn\'t a factory, and `new Outlet()` inside some method doesn\'t count unless that method is the overridable one.',
    ],
  },
  {
    id: 'strategy', part: PARTS[3], title: 'Strategy: one context, swappable algorithms', show: ['th', 'cs', 'eco', 'comf', 'vac'], pattern: 'strategy',
    marks: { th: ['-mode: ClimateStrategy', 'setMode', 'regulate'], cs: ['targetTemp'] },
    intro: 'Census row #7 was "Strategy or Bridge". This step and the next settle both.',
    see: [
      '`ClimateStrategy` `«interface»` has **one** method, `targetTemp(outside: int): int`: an algorithm, input in and answer out.',
      '`EcoMode`, `ComfortMode` and `VacationMode` implement it: three versions of the same calculation.',
      '`Thermostat` holds `-mode: ClimateStrategy`, has `setMode(m)` to swap it, and `regulate()`, which uses it.',
      '`Thermostat` is a plain concrete class with **no subclasses**.',
    ],
    infer: [
      'The thermostat hands "what temperature should I aim for?" to whichever mode is plugged in, and `setMode()` changes it at run time. Interchangeable algorithms behind one interface, chosen by the holder: Strategy.',
      'Roles: Context `Thermostat`, Abstract Strategy `ClimateStrategy`, Concrete Strategies (3).',
    ],
    ruleOut: [
      '**Bridge** has the same right-hand side, an interface with implementations held by something. The difference is the holder. A Strategy Context is one concrete class; a Bridge Abstraction is abstract with its own subclasses. Thermostat has none, so this is Strategy.',
      '**State** (not on the exam) looks identical, but each state object switches the context to the next state itself. Nothing here points back at Thermostat.',
      '**Command** objects are stored and invoked later; strategies are swapped to change how something is done.',
    ],
    watch: [
      'Here the interface literally says "Strategy". On the exam it may be `Mode`, `Policy`, `Plan`, `Behavior` or `Algorithm`, or a duck-style name like `FlyBehavior`.',
      'A setter for the interface field is a strong hint, but a constructor parameter works too.',
      'HomeHub also uses Thermostat. That\'s a separate pattern (Façade) and doesn\'t change this answer.',
      'The course\'s "aggregation abuse" mistake: one interface bundling unrelated algorithms. Each algorithm that varies gets its own Strategy interface.',
    ],
  },
  {
    id: 'bridge', part: PARTS[3], title: 'Bridge: two hierarchies, one link', show: ['lsw', 'dim', 'mot', 'bulb', 'led', 'halo'], pattern: 'bridge',
    marks: { lsw: ['#bulb: Bulb', 'toggle'], bulb: ['powerOn', 'powerOff', 'setLevel'] },
    intro: 'Census rows #14 and #15: the same "class holds interface" shape as Strategy, with one difference that changes the answer.',
    see: [
      '**Two** hierarchies side by side: `LightSwitch` `«abstract»` with `DimmerSwitch` and `MotionSwitch`, and `Bulb` `«interface»` with `LedBulb` and `HalogenBulb`.',
      'One aggregation joins the **tops** of the two trees: `LightSwitch` holds `#bulb: Bulb`. (The diagram labels it "bridge"; the exam won\'t.)',
      'The field is protected, so the switch subclasses use the bulb directly.',
      'Bulbs never point back at switches.',
    ],
    infer: [
      'Switch type (dimmer, motion) and bulb type (LED, halogen) vary independently. Any switch works with any bulb, so 2 + 2 classes cover 4 combinations instead of 4 subclasses. That\'s Bridge.',
      'Roles: Abstraction is the abstract holder (`LightSwitch`); Refined Abstractions are its subclasses; Implementor is the interface on the other side (`Bulb`); Concrete Implementors are its implementations.',
    ],
    ruleOut: [
      '**Strategy**, from the last step. Thermostat had no subclasses; LightSwitch is abstract and has two. Two hierarchies means Bridge.',
      '**Adapter.** Nothing is being converted; Bulb was designed for LightSwitch to use.',
      '**Parts, not implementations.** If `LightSwitch` held a `Cover`, a `Spring` and a `Plate`, those would be pieces it\'s made of. A Bridge implementor must be able to do the whole job on its own.',
    ],
    watch: [
      'Check where the holder sits: at the **top** of its tree. If only a concrete class holds the interface, think Strategy again.',
      '`LedBulb` and `HalogenBulb` show only `setLevel()`. Diagrams trim repeated methods; it doesn\'t mean they skip `powerOn()`.',
      'Bridge is worth 25 points and is the one most often written down as Strategy. When you see two hierarchies, slow down.',
    ],
  },
  {
    id: 'adapter', part: PARTS[3], title: 'Adapter: translating outside code', show: ['hub', 'sd', 'sa', 'ls'], context: ['light'], pattern: 'adapter',
    marks: { sa: ['-sprinkler', 'turnOn', 'turnOff'], ls: ['startWater', 'stopWater'], sd: ['turnOn', 'turnOff'], hub: ['devices'] },
    tags: { light: 'decoy: not an adapter' },
    intro: 'Census row #8: `SmartDevice`, held in a list by HomeHub, with two very different implementers.',
    see: [
      '`SmartDevice` `«interface»`: `turnOn()` and `turnOff()`. HomeHub holds `-devices: List<SmartDevice>`.',
      '`LegacySprinkler` has `startWater(min)` and `stopWater()`. It does **not** implement SmartDevice, and its name says it\'s old code you can\'t edit.',
      '`SprinklerAdapter` implements SmartDevice **and** holds `-sprinkler: LegacySprinkler` ("wraps").',
      '`Light` also implements SmartDevice, directly.',
    ],
    infer: [
      'The hub wants SmartDevices, and the sprinkler speaks a different language. SprinklerAdapter translates: `turnOn()` calls `sprinkler.startWater(10)` and `turnOff()` calls `stopWater()`. That\'s Adapter.',
      'Roles: Target `SmartDevice` (what the client expects), Adapter `SprinklerAdapter`, Adaptee `LegacySprinkler`, Client `HomeHub` (it uses the Target).',
    ],
    ruleOut: [
      '**Light is not an adapter.** It implements SmartDevice itself and wraps nothing. It\'s the decoy, and listing it would cost you.',
      '**Decorator** wraps the **same** interface it implements. LegacySprinkler isn\'t a SmartDevice.',
      '**Façade** simplifies many classes behind a new interface. Adapter converts one class to an interface that already exists.',
      '**Command** (from earlier) packs one action into `execute()`. An adapter maps every Target method onto an Adaptee method.',
    ],
    watch: [
      'Without "Adapter" in the name, the test is: it implements interface T, holds a field of a type that is **not** T, and every T method just calls a differently named method on that field.',
      'The Client is drawn here (HomeHub), so include it.',
      'In the class-adapter variant, the adapter **extends** the adaptee instead of holding it. Same roles.',
    ],
  },
  {
    id: 'facade', part: PARTS[3], title: 'Façade: one door to the subsystem', show: ['hub', 'th', 'lock', 'sd'], pattern: 'facade',
    marks: { hub: ['leaveHome', 'movieNight', 'goodNight', 'devices'] },
    intro: 'Last pattern, and the one you find by stepping back. Return to the class bookmarked in the Singleton step.',
    see: [
      '`HomeHub` has lines out to three unrelated things: `Thermostat`, `DoorLock` and the `SmartDevice` list.',
      'Its public methods are scenarios, not mechanisms: `leaveHome()`, `movieNight()`, `goodNight()`.',
      'None of those classes points back at HomeHub.',
      '`DoorLock` belongs to no other cluster; it hangs off HomeHub alone.',
    ],
    infer: [
      '`leaveHome()` presumably sets the thermostat to EcoMode, locks the door and turns the devices off: one call standing in for a dozen across three subsystems. A simpler interface over a subsystem, so the client doesn\'t need to know it: Façade.',
      'Roles: Façade `HomeHub`; Complex subsystem `Thermostat`, `DoorLock`, `SmartDevice`. The Client (whoever calls `leaveHome()`) isn\'t drawn.',
      'HomeHub now has three roles: Singleton, Façade and the Adapter\'s Client. That\'s typical; a façade is often a singleton.',
    ],
    ruleOut: [
      '**Adapter** converts one class to an interface someone expects. HomeHub implements no interface and coordinates many classes.',
      '**A one-class wrapper** is not a façade, per the course\'s mistakes lecture: there must be a subsystem, and the façade must limit it.',
      '**Mediator** (not on the exam): the subsystem classes would talk back through the hub. Here the arrows only go out.',
    ],
    watch: [
      'Façade usually comes last, because you need to see that its neighbours belong to other patterns or to nothing. The shape: a class with arrows to three or more unrelated classes and only high-level methods.',
      'For the subsystem, list the classes the façade uses directly. Here that\'s the `SmartDevice` interface, not each device behind it.',
    ],
  },

  /* ---------------- pass 4: check ---------------- */
  {
    id: 'leftovers', part: PARTS[4], title: 'Sweep the leftovers', show: ['room'], frame: 'all', tags: { room: 'no role' },
    intro: 'All thirteen are written down. Before you hand in, make sure nothing is unaccounted for.',
    see: [
      'Every class except `Room` now sits in at least one answer, and every census row belongs to a pattern.',
      '`Room` has two fields and no methods. Home and HomeRoomIterator refer to it, and it implements nothing.',
    ],
    infer: [
      'Room is the element type of the collection. It has no role in Iterator or anywhere else, so leave it out.',
      'Expect several of these on the exam: data classes, enums, exceptions, `Main` or `App`, and helpers. If a class can\'t be placed after the sweep, it\'s most likely filler.',
    ],
    watch: [
      'Don\'t force a filler class into an answer. Extra wrong classes can cost points the way missing ones do.',
      'If a census row is still unexplained, a pattern is probably hiding there. Go back to that interface and ask the holder question again.',
      'If you find a second copy of a pattern you\'ve already written, one answer is enough: credit is once per pattern.',
    ],
  },
  {
    id: 'hats', part: PARTS[4], title: 'Classes that wear two hats', show: ['hub', 'home', 'sd', 'th', 'light'], frame: 'all', tagAll: true,
    intro: 'Some classes belong in more than one answer. That\'s by design, and you should list them each time.',
    table: {
      head: ['Class', 'Roles', 'Why each is right'],
      rows: [
        ['`HomeHub`', 'Singleton · Façade · Adapter Client', 'static instance and private constructor; scenario methods over three subsystems; holds `List<SmartDevice>`, the Target'],
        ['`Home`', 'Builder Product · Iterator Concrete Collection', 'what `getHome()` returns; implements `RoomCollection.createIterator()`'],
        ['`SmartDevice`', 'Adapter Target · Façade subsystem', 'the interface SprinklerAdapter implements; what HomeHub controls'],
        ['`Thermostat`', 'Strategy Context · Façade subsystem', 'holds `ClimateStrategy`; used by HomeHub'],
        ['`Light`', 'Command Receiver only', 'the commands call `light.turnOn()`; it implements SmartDevice but plays no Adapter role'],
      ],
    },
    after: 'The course\'s duck lecture did the same with `Quackable`: Adapter Target, Decorator Component, Abstract Factory Product and Observer Subject at once. Whenever a class fits a role, write it in every answer it fits.',
  },
  {
    id: 'answers', part: PARTS[4], title: 'Write it all down', frame: 'all', tagAll: true, answerKey: true,
    intro: 'Here\'s the full answer key, in the order you found the patterns. Each answer follows the exam\'s format: the pattern name, then every role with its classes.',
    watch: [
      'Spell class names exactly as drawn.',
      'Write each answer as soon as you\'ve confirmed it, not all at the end. If time runs out, finished answers are what count.',
      'Ready to try it yourself? The study guide\'s Quiz mode hides every label on this same blueprint, and the trainer draws a fresh diagram each time.',
    ],
  },
];

/** Order in which the walkthrough confirms each pattern. */
export const FOUND_ORDER = STEPS.filter((s) => s.pattern).map((s) => s.pattern!);

/** Edge key used by `edges` and `edgeTags`. */
export const edgeKey = (from: string, to: string, kind?: string): string[] => [`${from}>${to}`, `${from}>${to}:${kind}`];
