/**
 * Content of the study guide page (guide.html): one hand-laid-out smart-home class diagram that hides all
 * 13 patterns on the final, plus the reference text for each pattern.
 *
 * Role names follow the course's Final Review deck ("Abstract Component", "Abstract Collection"…). The trainer's
 * quiz uses the shorter names from the course spec (src/model/answer.ts); both name the same roles.
 */

/** Member strings: a leading `_` marks a static member (underlined), a leading `~` an abstract one (italic). */
export type GuideKind = 'interface' | 'abstract' | 'class' | 'note';

export interface GuideClass {
  id: string;
  name: string;
  kind: GuideKind;
  x: number;
  y: number;
  /** minimum width; the page widens a box if its text needs more room */
  w: number;
  members: string[];
}

/** inh = generalization, real = realization, agg = aggregation (diamond at `from`), link = note anchor */
export type EdgeKind = 'inh' | 'real' | 'assoc' | 'agg' | 'dep' | 'link';
export type Pt = readonly [number, number];
/** tree = child up to parent through a shared bend; h = straight across between facing sides; or explicit points */
export type Route = 'tree' | 'h' | readonly Pt[];

export interface GuideEdge {
  from: string;
  to: string;
  kind: EdgeKind;
  route: Route;
  label?: string;
  mult?: string;
}

export interface RoleRow {
  role: string;
  /** class ids that play the role */
  classes?: string[];
  /** a role that isn't a class box (a method name, or a note that the class isn't drawn) */
  text?: string;
  /** label for one class when `role` is plural ("Concrete Builders" → "Concrete Builder") */
  singular?: string;
  /** optional role: shown on the card, left out of the written answer */
  ifShown?: boolean;
}

export interface GuidePattern {
  id: string;
  name: string;
  pts: number;
  def: string;
  roles: RoleRow[];
  spot: string[];
  not: string;
  confuse: string;
}

export interface LookAlike { see: string; is: string; because: string }

export const CANVAS = { w: 1760, h: 1420 } as const;

const c = (id: string, name: string, kind: GuideKind, x: number, y: number, w: number, members: string[]): GuideClass =>
  ({ id, name, kind, x, y, w, members });

export const CLASSES: readonly GuideClass[] = [
  // Builder (the Week 9 "Building Houses" lab) + Iterator over the finished Home
  c('dir', 'HomeDirector', 'class', 20, 40, 205, ['-builder: HomeBuilder', '+HomeDirector(b: HomeBuilder)', '+construct(): Home']),
  c('hb', 'HomeBuilder', 'abstract', 270, 40, 200, ['#home: Home', '+buildWalls(): void', '+buildDoors(): void', '+buildWindows(): void', '+buildRoof(): void', '~+buildExtras(): void', '+getHome(): Home']),
  c('bb', 'BasicHomeBuilder', 'class', 20, 260, 145, ['+buildExtras(): void']),
  c('pb', 'PoolHomeBuilder', 'class', 175, 260, 145, ['+buildExtras(): void']),
  c('gb', 'GarageHomeBuilder', 'class', 330, 260, 145, ['+buildExtras(): void']),
  c('db', 'DeckHomeBuilder', 'class', 485, 260, 145, ['+buildExtras(): void']),
  c('home', 'Home', 'class', 520, 40, 225, ['-walls: String', '-roof: String', '-extras: List<String>', '-rooms: List<Room>', '+createIterator(): RoomIterator']),
  c('rc', 'RoomCollection', 'interface', 800, 40, 220, ['+createIterator(): RoomIterator']),
  c('ri', 'RoomIterator', 'interface', 1070, 40, 170, ['+hasNext(): boolean', '+next(): Room']),
  c('hri', 'HomeRoomIterator', 'class', 1070, 180, 170, ['-rooms: List<Room>', '-index: int', '+hasNext(): boolean', '+next(): Room']),
  c('room', 'Room', 'class', 830, 200, 150, ['-name: String', '-sqft: int']),
  // Template Method
  c('hc', 'HouseConstruction', 'abstract', 1300, 40, 230, ['+build(): void {final}', '~#pourFoundation(): void', '~#frameWalls(): void', '~#installRoof(): void']),
  c('wood', 'WoodFrameHouse', 'class', 1270, 210, 175, ['#pourFoundation(): void', '#frameWalls(): void', '#installRoof(): void']),
  c('brick', 'BrickHouse', 'class', 1460, 210, 175, ['#pourFoundation(): void', '#frameWalls(): void', '#installRoof(): void']),
  c('note', '', 'note', 1565, 40, 170, ['build() {', '  pourFoundation();', '  frameWalls();', '  installRoof();', '}']),
  // Abstract Factory
  c('lrd', 'LivingRoomDesigner', 'class', 20, 360, 205, ['-factory: FurnitureFactory', '+furnish(): void']),
  c('ff', 'FurnitureFactory', 'interface', 270, 360, 200, ['+createChair(): Chair', '+createSofa(): Sofa']),
  c('mff', 'ModernFurnitureFactory', 'class', 165, 500, 190, ['+createChair(): Chair', '+createSofa(): Sofa']),
  c('vff', 'VictorianFurnitureFactory', 'class', 370, 500, 205, ['+createChair(): Chair', '+createSofa(): Sofa']),
  c('chair', 'Chair', 'interface', 620, 360, 150, ['+getStyle(): String']),
  c('sofa', 'Sofa', 'interface', 820, 360, 150, ['+getStyle(): String']),
  c('mc', 'ModernChair', 'class', 585, 480, 110, ['+getStyle()']),
  c('vc', 'VictorianChair', 'class', 705, 480, 120, ['+getStyle()']),
  c('ms', 'ModernSofa', 'class', 790, 570, 110, ['+getStyle()']),
  c('vs', 'VictorianSofa', 'class', 910, 570, 120, ['+getStyle()']),
  // Factory Method
  c('con', 'Contractor', 'abstract', 1090, 360, 230, ['+installFixture(): void', '~#createFixture(): Fixture']),
  c('fix', 'Fixture', 'interface', 1450, 360, 160, ['+install(): void']),
  c('plb', 'Plumber', 'class', 1070, 500, 180, ['#createFixture(): Fixture']),
  c('ele', 'Electrician', 'class', 1270, 500, 180, ['#createFixture(): Fixture']),
  c('out', 'Outlet', 'class', 1480, 500, 100, ['+install()']),
  c('fau', 'Faucet', 'class', 1600, 500, 100, ['+install()']),
  // Strategy, Façade + Singleton, Adapter, Command
  c('cs', 'ClimateStrategy', 'interface', 40, 720, 220, ['+targetTemp(outside: int): int']),
  c('th', 'Thermostat', 'class', 330, 720, 210, ['-mode: ClimateStrategy', '+setMode(m: ClimateStrategy)', '+regulate(): void']),
  c('eco', 'EcoMode', 'class', 20, 850, 110, ['+targetTemp()']),
  c('comf', 'ComfortMode', 'class', 145, 850, 120, ['+targetTemp()']),
  c('vac', 'VacationMode', 'class', 280, 850, 125, ['+targetTemp()']),
  c('hub', 'HomeHub', 'class', 620, 700, 240, ['_-instance: HomeHub', '-devices: List<SmartDevice>', '-HomeHub()', '_+getInstance(): HomeHub', '+leaveHome(): void', '+movieNight(): void', '+goodNight(): void']),
  c('lock', 'DoorLock', 'class', 640, 890, 180, ['+lock(): void', '+unlock(): void']),
  c('sd', 'SmartDevice', 'interface', 940, 720, 170, ['+turnOn(): void', '+turnOff(): void']),
  c('sa', 'SprinklerAdapter', 'class', 925, 870, 200, ['-sprinkler: LegacySprinkler', '+turnOn(): void', '+turnOff(): void']),
  c('ls', 'LegacySprinkler', 'class', 1175, 870, 195, ['+startWater(min: int): void', '+stopWater(): void']),
  c('light', 'Light', 'class', 1175, 720, 160, ['+turnOn(): void', '+turnOff(): void', '+dim(level: int): void']),
  c('sr', 'SmartRemote', 'class', 1400, 700, 150, ['-slots: Command[]', '+press(slot: int): void', '+undoLast(): void']),
  c('cmd', 'Command', 'interface', 1590, 700, 130, ['+execute(): void', '+undo(): void']),
  c('lon', 'LightsOnCommand', 'class', 1420, 840, 150, ['-light: Light', '+execute(): void', '+undo(): void']),
  c('loff', 'LightsOffCommand', 'class', 1585, 840, 155, ['-light: Light', '+execute(): void', '+undo(): void']),
  // Decorator, Observer, Bridge
  c('win', 'Window', 'interface', 150, 1040, 180, ['+describe(): String', '+cost(): double']),
  c('bw', 'BasicWindow', 'class', 20, 1180, 145, ['+describe(): String', '+cost(): double']),
  c('wd', 'WindowDecorator', 'abstract', 215, 1180, 190, ['#inner: Window', '+describe(): String', '+cost(): double']),
  c('blinds', 'Blinds', 'class', 180, 1320, 140, ['+describe(): String', '+cost(): double']),
  c('curt', 'Curtains', 'class', 330, 1320, 140, ['+describe(): String', '+cost(): double']),
  c('sen', 'Sensor', 'abstract', 540, 1040, 230, ['-observers: List<AlarmObserver>', '+attach(o: AlarmObserver)', '+detach(o: AlarmObserver)', '+notifyObservers(): void']),
  c('ds', 'DoorSensor', 'class', 570, 1210, 170, ['-isOpen: boolean', '+getState(): boolean']),
  c('ao', 'AlarmObserver', 'interface', 860, 1040, 200, ['+update(s: Sensor): void']),
  c('phone', 'PhoneApp', 'class', 790, 1180, 110, ['+update()']),
  c('siren', 'Siren', 'class', 915, 1180, 110, ['+update()']),
  c('porch', 'PorchLight', 'class', 1040, 1180, 110, ['+update()']),
  c('lsw', 'LightSwitch', 'abstract', 1200, 1040, 180, ['#bulb: Bulb', '+toggle(): void']),
  c('bulb', 'Bulb', 'interface', 1490, 1040, 200, ['+powerOn(): void', '+powerOff(): void', '+setLevel(pct: int): void']),
  c('dim', 'DimmerSwitch', 'class', 1180, 1200, 115, ['+toggle()']),
  c('mot', 'MotionSwitch', 'class', 1320, 1200, 115, ['+toggle()']),
  c('led', 'LedBulb', 'class', 1450, 1200, 115, ['+setLevel()']),
  c('halo', 'HalogenBulb', 'class', 1600, 1200, 125, ['+setLevel()']),
];

/** The note belongs to Template Method for highlighting, but plays no role. */
export const NOTE_PATTERN: Record<string, string> = { note: 'template' };

const e = (from: string, to: string, kind: EdgeKind, route: Route, label?: string, mult?: string): GuideEdge =>
  ({ from, to, kind, route, label, mult });

export const EDGES: readonly GuideEdge[] = [
  e('dir', 'hb', 'agg', 'h'), e('hb', 'home', 'assoc', 'h', 'builds'),
  e('bb', 'hb', 'inh', 'tree'), e('pb', 'hb', 'inh', 'tree'), e('gb', 'hb', 'inh', 'tree'), e('db', 'hb', 'inh', 'tree'),
  e('home', 'rc', 'real', 'h'), e('rc', 'ri', 'dep', 'h', 'creates'), e('hri', 'ri', 'real', 'tree'), e('hri', 'room', 'assoc', 'h'),
  e('home', 'room', 'agg', [[700, 146], [700, 232], [830, 232]], undefined, '*'),
  e('wood', 'hc', 'inh', 'tree'), e('brick', 'hc', 'inh', 'tree'), e('note', 'hc', 'link', 'h'),
  e('lrd', 'ff', 'agg', 'h'), e('mff', 'ff', 'real', 'tree'), e('vff', 'ff', 'real', 'tree'), e('ff', 'chair', 'dep', 'h', 'creates'),
  e('mc', 'chair', 'real', 'tree'), e('vc', 'chair', 'real', 'tree'), e('ms', 'sofa', 'real', 'tree'), e('vs', 'sofa', 'real', 'tree'),
  e('con', 'fix', 'dep', 'h', 'uses'), e('plb', 'con', 'inh', 'tree'), e('ele', 'con', 'inh', 'tree'),
  e('out', 'fix', 'real', 'tree'), e('fau', 'fix', 'real', 'tree'),
  e('ele', 'out', 'dep', [[1360, 550], [1360, 580], [1530, 580], [1530, 550]], 'creates'),
  e('plb', 'fau', 'dep', [[1160, 550], [1160, 605], [1650, 605], [1650, 550]], 'creates'),
  e('th', 'cs', 'agg', 'h'), e('eco', 'cs', 'real', 'tree'), e('comf', 'cs', 'real', 'tree'), e('vac', 'cs', 'real', 'tree'),
  e('hub', 'th', 'assoc', 'h'), e('hub', 'lock', 'assoc', [[730, 834], [730, 890]]), e('hub', 'sd', 'assoc', 'h', 'devices', '*'),
  e('sa', 'sd', 'real', 'tree'), e('sa', 'ls', 'assoc', 'h', 'wraps'), e('light', 'sd', 'real', 'h'),
  e('sr', 'cmd', 'agg', 'h', undefined, '*'), e('lon', 'cmd', 'real', 'tree'), e('loff', 'cmd', 'real', 'tree'),
  e('lon', 'light', 'assoc', [[1420, 880], [1385, 880], [1385, 759], [1335, 759]]),
  e('loff', 'light', 'assoc', [[1662, 918], [1662, 962], [1385, 962], [1385, 759], [1335, 759]]),
  e('bw', 'win', 'real', 'tree'), e('wd', 'win', 'real', 'tree'),
  e('wd', 'win', 'agg', [[405, 1200], [440, 1200], [440, 1079], [330, 1079]], 'wraps one'),
  e('blinds', 'wd', 'inh', 'tree'), e('curt', 'wd', 'inh', 'tree'),
  e('ds', 'sen', 'inh', 'tree'), e('sen', 'ao', 'agg', 'h', 'notifies', '*'),
  e('phone', 'ao', 'real', 'tree'), e('siren', 'ao', 'real', 'tree'), e('porch', 'ao', 'real', 'tree'),
  e('lsw', 'bulb', 'agg', 'h', 'bridge'), e('dim', 'lsw', 'inh', 'tree'), e('mot', 'lsw', 'inh', 'tree'),
  e('led', 'bulb', 'real', 'tree'), e('halo', 'bulb', 'real', 'tree'),
];

/** In the order the exam lists them. */
export const GUIDE_PATTERNS: readonly GuidePattern[] = [
  {
    id: 'facade', name: 'Façade', pts: 10,
    def: 'One higher-level interface that makes a whole subsystem easier to use, and limits what the client can reach.',
    roles: [{ role: 'Façade', classes: ['hub'] }, { role: 'Complex subsystem', classes: ['th', 'lock', 'sd'], singular: 'Subsystem class' },
      { role: 'Client', text: 'not drawn here (whoever calls leaveHome())', ifShown: true }],
    spot: ['One class with a few do-everything methods (leaveHome(), movieNight()) that holds references to three or more unrelated classes.',
      'Arrows go out from it to the subsystem; nothing in the subsystem points back.',
      'It is often a Singleton too, so check for getInstance().'],
    not: 'A class that wraps just one other class is a wrapper, not a façade. The course rule: there must be a subsystem, and the façade must limit its functionality.',
    confuse: 'Adapter converts one class to the interface a client expects. Façade simplifies many classes behind a new, smaller interface.',
  },
  {
    id: 'adapter', name: 'Adapter', pts: 10,
    def: 'Converts the interface of an existing class into the interface the client expects.',
    roles: [{ role: 'Target', classes: ['sd'] }, { role: 'Adapter', classes: ['sa'] }, { role: 'Adaptee', classes: ['ls'] }, { role: 'Client', classes: ['hub'] }],
    spot: ['A class implements interface T and holds a field of a class that does not implement T.',
      'Its methods only translate: turnOn() calls startWater().',
      'The adaptee has different method names and sits outside your hierarchy (legacy or third-party code).'],
    not: "Wrapping a class you wrote that is already in your own hierarchy is not an adapter. The adaptee must be something you can't change.",
    confuse: 'Decorator also wraps, but it wraps the same type it implements. Light implements SmartDevice directly, so Light is not an adapter.',
  },
  {
    id: 'strategy', name: 'Strategy', pts: 20,
    def: 'A family of interchangeable algorithms, each in its own class, chosen at run time by the context.',
    roles: [{ role: 'Context', classes: ['th'] }, { role: 'Abstract Strategy', classes: ['cs'] },
      { role: 'Concrete Strategies', classes: ['eco', 'comf', 'vac'], singular: 'Concrete Strategy' }],
    spot: ['A plain class holds a reference to an interface, usually with a setter (setMode()).',
      'The interface has one algorithm method, and two or more classes implement it.',
      'The holder has no subclasses of its own.'],
    not: '"Aggregation abuse": one strategy interface bundling several unrelated algorithms. Each algorithm that varies gets its own strategy hierarchy.',
    confuse: 'Bridge looks the same on the right-hand side. In Bridge the holder is abstract and has its own subclasses, so you see two hierarchies.',
  },
  {
    id: 'bridge', name: 'Bridge', pts: 25,
    def: 'Decouples an abstraction from its implementation so the two can vary independently.',
    roles: [{ role: 'Abstraction', classes: ['lsw'] }, { role: 'Refined Abstractions', classes: ['dim', 'mot'], singular: 'Refined Abstraction' },
      { role: 'Implementor', classes: ['bulb'] }, { role: 'Concrete Implementors', classes: ['led', 'halo'], singular: 'Concrete Implementor' }],
    spot: ['Two inheritance trees side by side.',
      'One aggregation joins the top of the left tree (an abstract class) to the top of the right tree (an interface). That line is the bridge.',
      'Every concrete implementor implements all the implementor operations, and implementors never point back at the abstraction.'],
    not: 'A class made of parts (Book has Page, Cover, Spine) is not a bridge. Each implementor must be able to implement the whole abstraction on its own.',
    confuse: 'Strategy has one concrete context. In Bridge the context side is itself a hierarchy (LightSwitch → DimmerSwitch, MotionSwitch).',
  },
  {
    id: 'fm', name: 'Factory Method', pts: 25,
    def: 'Defines a method for creating an object, but lets subclasses decide which class to instantiate.',
    roles: [{ role: 'Creator', classes: ['con'] }, { role: 'Concrete Creators', classes: ['plb', 'ele'], singular: 'Concrete Creator' },
      { role: 'Product', classes: ['fix'] }, { role: 'Concrete Products', classes: ['out', 'fau'], singular: 'Concrete Product' },
      { role: 'Factory method', text: 'createFixture()' }],
    spot: ['An abstract class with an abstract method that returns an interface type: createFixture(): Fixture.',
      'Each subclass overrides that one method and returns a different concrete product.',
      'The creator usually calls the factory method inside its own logic (installFixture()).'],
    not: 'A constructor is not a factory. A factory has methods that return new objects, and the concrete products exist as classes.',
    confuse: 'Abstract Factory is a whole family of create methods in one object that gets passed into a client. Factory Method is one creation method, overridden by subclasses and used directly.',
  },
  {
    id: 'af', name: 'Abstract Factory', pts: 25,
    def: 'An interface for creating families of related objects without naming their concrete classes.',
    roles: [{ role: 'Abstract Factory', classes: ['ff'] }, { role: 'Concrete Factories', classes: ['mff', 'vff'], singular: 'Concrete Factory' },
      { role: 'Abstract Products', classes: ['chair', 'sofa'], singular: 'Abstract Product' },
      { role: 'Concrete Products', classes: ['mc', 'vc', 'ms', 'vs'], singular: 'Concrete Product' }, { role: 'Client', classes: ['lrd'] }],
    spot: ['An interface with two or more createX() methods, each returning a different product interface.',
      'One concrete factory per family (Modern, Victorian), and parallel product trees with matching prefixes.',
      'A client holds the factory as a field or takes it as a parameter (aggregation).'],
    not: 'Each concrete factory must create every product in the family. A single create method is Factory Method.',
    confuse: 'Builder assembles one complex product step by step. Abstract Factory returns a finished product from each call.',
  },
  {
    id: 'observer', name: 'Observer', pts: 25,
    def: 'A one-to-many dependency: when the subject changes state, all its observers are notified and updated automatically.',
    roles: [{ role: 'Subject', classes: ['sen'] }, { role: 'Concrete Subject', classes: ['ds'] }, { role: 'Abstract Observer', classes: ['ao'] },
      { role: 'Concrete Observers', classes: ['phone', 'siren', 'porch'], singular: 'Concrete Observer' }],
    spot: ['A collection of an interface type (List<AlarmObserver>) with attach, detach and notifyObservers().',
      'That interface has one update() method, and several classes implement it.',
      'Multiplicity * on the subject-to-observer line.'],
    not: 'One object calling one other object is just delegation. Observer needs the registration list and the notify loop.',
    confuse: 'Command also decouples sender from receiver, but it wraps one request as an object (execute()) and has no subscriber list.',
  },
  {
    id: 'decorator', name: 'Decorator', pts: 25,
    def: 'Attaches extra responsibilities to an object at run time; a flexible alternative to subclassing.',
    roles: [{ role: 'Abstract Component', classes: ['win'] }, { role: 'Concrete Component', classes: ['bw'] }, { role: 'Abstract Decorator', classes: ['wd'] },
      { role: 'Concrete Decorators', classes: ['blinds', 'curt'], singular: 'Concrete Decorator' }],
    spot: ['One class both implements Window and holds a Window: an inheritance arrow and an aggregation arrow point at the same interface. That loop is the giveaway.',
      'Every class repeats the same signatures (describe(), cost()).',
      'Concrete decorators extend the abstract decorator, not the component.'],
    not: 'Composite also loops back, but holds a list of children. Decorator holds exactly one.',
    confuse: 'Adapter wraps a different type. Decorator wraps the same type and adds behavior.',
  },
  {
    id: 'singleton', name: 'Singleton', pts: 10,
    def: 'Ensures a class has only one instance and provides a global point of access to it.',
    roles: [{ role: 'Singleton', classes: ['hub'] }],
    spot: ['An underlined (static) private field of its own type: -instance: HomeHub.', 'A private constructor: -HomeHub().',
      'An underlined public static getInstance(): HomeHub.'],
    not: 'A class with only static utility methods is not a Singleton. You need the single instance and the access method.',
    confuse: 'It is often stacked on a Façade or a factory. Name both patterns; each earns its own credit.',
  },
  {
    id: 'template', name: 'Template', pts: 10,
    def: 'The parent class fixes the steps of an algorithm; subclasses supply one or more of the steps.',
    roles: [{ role: 'Abstract Class', classes: ['hc'] }, { role: 'Template method', text: 'build() {final}' },
      { role: 'Concrete Classes', classes: ['wood', 'brick'], singular: 'Concrete Class' }],
    spot: ['An abstract class with one public, often {final}, concrete method plus several protected abstract step methods.',
      'Subclasses override only the steps, never the template method.', 'A UML note often spells out the order of the steps.'],
    not: 'Plain inheritance with overridden methods is not a template. The steps must be ordered parts of one algorithm that the parent itself calls.',
    confuse: 'In Builder a separate Director object calls the steps (composition). In Template the parent class calls them (inheritance).',
  },
  {
    id: 'command', name: 'Command', pts: 25,
    def: 'Wraps a request as an object, so an invoker can store, queue, log or undo it without knowing what it does.',
    roles: [{ role: 'Command', classes: ['cmd'] }, { role: 'Concrete Commands', classes: ['lon', 'loff'], singular: 'Concrete Command' },
      { role: 'Invoker', classes: ['sr'] }, { role: 'Receiver', classes: ['light'] },
      { role: 'Client', text: 'not drawn here (whoever creates commands and loads the remote)', ifShown: true }],
    spot: ['An interface with execute() and often undo().',
      'An invoker holds Command objects (an array, slots or a queue) and only ever calls execute().',
      'Each concrete command holds a receiver and calls its real method (light.turnOn()).'],
    not: "An interface with execute() alone isn't enough. Look for the invoker holding commands and the receiver behind them.",
    confuse: 'Strategy is how to do one task. Command is a stored request for what to do, and when.',
  },
  {
    id: 'builder', name: 'Builder', pts: 25,
    def: 'Separates building a complex object from its representation, so one construction process can make different products.',
    roles: [{ role: 'Director', classes: ['dir'] }, { role: 'Abstract Builder', classes: ['hb'] },
      { role: 'Concrete Builders', classes: ['bb', 'pb', 'gb', 'db'], singular: 'Concrete Builder' }, { role: 'Product', classes: ['home'] }],
    spot: ['buildPart() methods (buildWalls(), buildRoof()) plus one getResult() method (getHome()).',
      'A Director that holds a builder and has construct(), which calls the steps in order.',
      'One complex product with many parts. This is the Week 9 "Building Houses" lab: Home, Home with Pool, Garage, Deck.'],
    not: 'A class with a big constructor is not a builder. You need a builder hierarchy and a product it hands back at the end.',
    confuse: 'Template Method fixes the steps by inheritance in the parent. Abstract Factory makes families of separate products.',
  },
  {
    id: 'iterator', name: 'Iterator', pts: 25,
    def: 'A uniform way to walk through a collection without exposing how it stores its items.',
    roles: [{ role: 'Abstract Collection', classes: ['rc'] }, { role: 'Concrete Collection', classes: ['home'] },
      { role: 'Abstract Iterator', classes: ['ri'] }, { role: 'Concrete Iterator', classes: ['hri'] }],
    spot: ['hasNext() and next() on an interface.', 'A createIterator() method that returns that interface.',
      "The concrete iterator keeps the collection's items plus a position index."],
    not: 'A class that just has a List field is not an iterator. You need the iterator interface and the method that creates one.',
    confuse: "A Flock that loops over its children (the duck lecture) is Composite plus Iterator. Composite isn't on this exam.",
  },
];

export const LOOKALIKES: readonly LookAlike[] = [
  { see: 'A class holds a reference to an interface', is: 'Strategy, if the holder is one plain class', because: 'Bridge needs the holder to be abstract with its own subclasses: two hierarchies joined by one line.' },
  { see: 'A class holds a reference to an interface, and the holder has subclasses', is: 'Bridge', because: "Strategy's context does not vary; Bridge's abstraction does." },
  { see: 'A class wraps one object of the same interface it implements', is: 'Decorator', because: 'Adapter wraps a different, outside type with different method names.' },
  { see: 'A class wraps an outside class and renames its methods', is: 'Adapter', because: 'Façade wraps a whole subsystem and simplifies it; Adapter converts one class.' },
  { see: 'A class with simple methods that call 3+ other classes', is: 'Façade', because: 'A one-class wrapper is not a façade (course mistakes deck).' },
  { see: 'One abstract create method, overridden in subclasses', is: 'Factory Method', because: 'Abstract Factory has a create method per product and is passed into a client.' },
  { see: 'An interface of createChair(), createSofa()… plus families', is: 'Abstract Factory', because: 'Builder builds one product in steps and returns it at the end.' },
  { see: 'buildWalls(), buildRoof(), getHome(), plus a Director', is: 'Builder', because: 'Template calls its steps from the parent class itself.' },
  { see: 'A {final} method calling protected abstract steps', is: 'Template', because: "Overriding methods by itself isn't a template; the parent must call the steps in order." },
  { see: 'A list of listeners plus notifyObservers()', is: 'Observer', because: 'Command wraps one request; it has no subscriber list.' },
  { see: 'execute()/undo() objects held by a remote or queue', is: 'Command', because: 'Strategy objects are swapped to change how work is done, not stored and replayed.' },
  { see: 'Private constructor plus static getInstance()', is: 'Singleton', because: 'A class of static helper methods has no instance to share.' },
];
