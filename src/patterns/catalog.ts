import { ROLES, type Diagram, type PatternName } from '../model/answer';
import { DiagramBuilder } from '../model/diagram';
import { Rng } from '../generator/rng';
import { TEMPLATES } from './index';

export interface CatalogEntry {
  category: 'Creational' | 'Behavioral' | 'Structural';
  intent: string;
  participants: string[];
  encapsulates: string;
  looseCoupling: string;
  example: string;
  /** What to look for in a big diagram. */
  clue: string;
  mistakes: string[];
}

/** Paraphrased summaries of the SE310 lectures (not copied course text). */
export const CATALOG: Record<PatternName, CatalogEntry> = {
  'Facade': {
    category: 'Structural',
    intent: 'Give a complicated subsystem one simpler, higher-level interface so clients don’t have to talk to every part.',
    participants: ['Client', 'Facade', 'Subsystem'],
    encapsulates: 'The complex subsystem behind it.',
    looseCoupling: 'Separates the client from the subsystem classes.',
    example: 'A home-theater remote with one “watch movie” button that drives the amp, projector, screen and lights.',
    clue: 'One class with a few broad methods that holds/uses three or more subsystem classes; the client only talks to that one class.',
    mistakes: ['A class that wraps just one other class and re-exposes the same methods is a wrapper, not a Facade.'],
  },
  'Adapter': {
    category: 'Structural',
    intent: 'Make a class with an incompatible interface usable where the client expects a different interface.',
    participants: ['Client', 'Target', 'Adapter', 'Adaptee'],
    encapsulates: 'The foreign class being adapted (the adaptee).',
    looseCoupling: 'Separates the client from the adaptee’s API.',
    example: 'A plug adapter that lets a US plug fit a UK outlet.',
    clue: 'A class that implements/extends the client’s interface AND aggregates an unrelated (often third-party) class whose method names don’t match.',
    mistakes: ['Wrapping a class you wrote that is already in the target hierarchy is not an Adapter — the adaptee must be outside it.'],
  },
  'Strategy': {
    category: 'Behavioral',
    intent: 'Define a family of interchangeable algorithms and let the context swap them without changing its own code.',
    participants: ['Context', 'Strategy', 'Concrete Strategy'],
    encapsulates: 'A family of algorithms.',
    looseCoupling: 'Separates choosing the algorithm from implementing it.',
    example: 'A sales order that computes tax with whichever country’s tax calculator it is given.',
    clue: 'A class aggregates an abstract type that declares ONE algorithm method, with 2+ subclasses implementing it, plus a setter to swap it.',
    mistakes: ['A “strategy” interface holding several unrelated algorithms (aggregation abuse) — each algorithm needs its own Strategy.'],
  },
  'Bridge': {
    category: 'Structural',
    intent: 'Split an abstraction from its implementation into two hierarchies so both can vary independently.',
    participants: ['Abstraction', 'Refined Abstraction', 'Implementor', 'Concrete Implementor'],
    encapsulates: 'Variation in both abstractions and implementations.',
    looseCoupling: 'Separates the abstraction from how it is implemented.',
    example: 'Shapes (circle, rectangle) drawn through different drawing APIs.',
    clue: 'Two parallel hierarchies joined by one aggregation from the top of the abstraction side to the top of the implementor side.',
    mistakes: ['A whole made of parts (Book → Page, Cover, Spine) is not a Bridge: each implementor must be able to implement the whole abstraction by itself.'],
  },
  'Factory Method': {
    category: 'Creational',
    intent: 'Define a method for creating an object and let subclasses (or a creator class) decide which concrete product to instantiate.',
    participants: ['Creator', 'Concrete Creator', 'Product', 'Concrete Product'],
    encapsulates: 'Object creation.',
    looseCoupling: 'Separates using a product from building it.',
    example: 'An ice-cream factory that creates each flavor.',
    clue: 'Creator methods named create…/make… that RETURN an abstract product type, with a product hierarchy beside it (often notes saying “return new X()”).',
    mistakes: ['A class with just a constructor is not a factory.', 'There must be multiple products, each its own class.'],
  },
  'Abstract Factory': {
    category: 'Creational',
    intent: 'Create families of related objects through one interface without naming their concrete classes.',
    participants: ['Client', 'Abstract Factory', 'Concrete Factory', 'Abstract Product', 'Concrete Product'],
    encapsulates: 'Object creation for whole product families.',
    looseCoupling: 'Separates a product family’s implementation from the client using it.',
    example: 'High-resolution vs low-resolution printer and display drivers.',
    clue: 'An abstract factory with one create method PER product type, 2+ concrete factories (one per family), and a client that receives the factory as a parameter.',
    mistakes: ['If there is only one product type and subclasses pick it, that is Factory Method, not Abstract Factory.'],
  },
  'Decorator': {
    category: 'Structural',
    intent: 'Attach extra responsibilities to an object at run time by wrapping it, instead of subclassing.',
    participants: ['Component', 'Concrete Component', 'Decorator', 'Concrete Decorator'],
    encapsulates: 'Which optional behaviors exist and in what order.',
    looseCoupling: 'Separates the optional behaviors from the core object.',
    example: 'Adding headers and footers to a sales receipt.',
    clue: 'A class that BOTH inherits from the component type AND aggregates that same component type, with several subclasses that add behavior.',
    mistakes: ['Inheritance alone, or aggregation alone, is not a Decorator — it needs both to the same Component.'],
  },
  'Observer': {
    category: 'Behavioral',
    intent: 'When one object changes, automatically notify every object that depends on it.',
    participants: ['Subject', 'Concrete Subject', 'Observer', 'Concrete Observer'],
    encapsulates: 'Who depends on the event.',
    looseCoupling: 'Separates the subject (sender) from the observers (receivers) through an update interface.',
    example: 'Followers getting notified when a celebrity posts.',
    clue: 'A class holding a 0..* collection of an abstract listener type with register/remove/notify methods; the listener type has update().',
    mistakes: ['A one-to-one call is not Observer — look for the collection and the notify loop.'],
  },
  'Singleton': {
    category: 'Creational',
    intent: 'Guarantee a class has exactly one instance and give everyone a global way to reach it.',
    participants: ['Singleton', 'Client'],
    encapsulates: 'A shared resource kept in one instance.',
    looseCoupling: 'Clients reach the shared instance without constructing it.',
    example: 'Java’s Runtime class; a single logger or configuration.',
    clue: 'Underlined static attribute of its own type, a private constructor (“-ClassName()”), and an underlined static getInstance(): ClassName; often a self-association.',
    mistakes: ['A class with only static utility methods (like FileUtils) is a utility class, not a Singleton.'],
  },
  'Iterator': {
    category: 'Behavioral',
    intent: 'Traverse different collections the same way without exposing how each stores its elements.',
    participants: ['Client', 'Iterator', 'Concrete Iterator', 'Aggregate', 'Concrete Aggregate'],
    encapsulates: 'How a collection is stored.',
    looseCoupling: 'Separates the collection from the client walking it.',
    example: 'Merging a diner menu stored in an array with a pancake menu stored in an ArrayList.',
    clue: 'An abstract iterator with hasNext()/next() and a collection type with createIterator(); each concrete collection makes its own concrete iterator.',
    mistakes: ['A class that simply has a List field is not an Iterator pattern.'],
  },
  'Command': {
    category: 'Behavioral',
    intent: 'Wrap a request in an object so it can be passed around, queued, logged, or undone.',
    participants: ['Client', 'Invoker', 'Command', 'Concrete Command', 'Receiver'],
    encapsulates: 'A request, as an object.',
    looseCoupling: 'Separates the invoker from the object that does the work.',
    example: 'A diner: customer orders, waiter writes the check, cook prepares it.',
    clue: 'An invoker holding an abstract Command with execute() (maybe undo()); concrete commands each hold a receiver and call its action.',
    mistakes: ['A plain method call is not Command — look for execute() objects held by an invoker.'],
  },
  'Builder': {
    category: 'Creational',
    intent: 'Separate building a complex object step by step from its representation, so one process can build different results.',
    participants: ['Director', 'Builder', 'Concrete Builder', 'Product', 'Client'],
    encapsulates: 'The rules for assembling a complex object.',
    looseCoupling: 'Separates the construction algorithm from the parts being built.',
    example: 'Putting together a kids’ meal: main item, side, drink, toy.',
    clue: 'A Director that aggregates an abstract Builder and calls buildX() steps in order; concrete builders implement the steps and return the product.',
    mistakes: ['A constructor with many parameters is not Builder — look for the Director and the build steps.'],
  },
  'Template Method': {
    category: 'Behavioral',
    intent: 'Fix the skeleton of an algorithm in a base class and let subclasses fill in some steps.',
    participants: ['Abstract Class', 'Concrete Class'],
    encapsulates: 'The varying implementations of individual steps.',
    looseCoupling: 'Separates the algorithm’s order from the step implementations.',
    example: 'Preparing a caffeinated drink: boil water, brew, pour, add condiments.',
    clue: 'An abstract class with one concrete method (often shown in a note) that calls several step methods, some abstract; subclasses override only the steps.',
    mistakes: ['Subclasses overriding a few independent methods is plain inheritance — there must be a template method sequencing the steps.'],
  },
  'Composite': {
    category: 'Structural',
    intent: 'Build tree structures so clients treat a single object and a group of objects the same way.',
    participants: ['Client', 'Component', 'Leaf', 'Composite'],
    encapsulates: 'Whether you are dealing with one object or a group.',
    looseCoupling: 'Clients work through the Component interface only.',
    example: 'An organization chart: managers and developers all answer getSalary().',
    clue: 'A class that inherits from the component type and aggregates 0..* of that same type (add/remove), next to leaf classes.',
    mistakes: ['Decorator also inherits+aggregates, but holds exactly ONE component; Composite holds MANY children.'],
  },
};

export const CLUES: Record<PatternName, string> = Object.fromEntries(
  Object.entries(CATALOG).map(([p, e]) => [p, e.clue]),
) as Record<PatternName, string>;

/** The textbook-named form of a pattern, built by its template's canonical theme (with a Client when the pattern has one). */
export function canonicalDiagram(p: PatternName): Diagram {
  const t = TEMPLATES[p];
  const theme = t.themes.find((x) => x.id === 'canonical')!;
  const variant = t.variantsFor(theme)[0];
  const wantsClient = ROLES[p].includes('Client');
  let last: Diagram | undefined;
  for (let i = 0; i < 8; i++) {
    const b = new DiagramBuilder();
    const { instance } = t.build(b, theme, new Rng(`canon${i}`), variant);
    last = b.toDiagram({ seed: `canon${i}`, answerKey: { instances: [instance], traps: [] } });
    if (!wantsClient || Object.values(instance.roles).includes('Client')) return last;
  }
  return last!;
}
