import type { Domain } from '../domains/domains';
import type { PatternName, Trap, TrapKind } from '../model/answer';
import type { DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';

/**
 * Near-miss structures from the instructor's "Common Design Pattern Mistakes" deck.
 * Each looks like a pattern by name or shape, but fails that pattern's rules.
 */

export interface TrapBuild { trap: Trap; guess: Record<string, string> }
export interface TrapGenerator { looksLike: PatternName; build(b: DiagramBuilder, domain: Domain, rng: Rng): TrapBuild }

interface Nouns {
  /** wrapperFacade: one ordinary class + its methods */
  single: [string, string[]];
  /** ownCodeAdapter: your own hierarchy [base, kidA, kidB], ops, owner */
  own: [string, string, string, string[], string];
  /** multiAlgorithmStrategy: [context, strategyBase, kidA, kidB], 3 ops */
  multi: [string, string, string, string, string[]];
  /** composedOfBridge: [whole, refinedA, refinedB, partBase, partA, partB, partC] */
  composed: [string, string, string, string, string, string, string];
  /** constructorFactory: product noun */
  product: string;
  /** overrideTemplate: [base, kidA, kidB], 3 independent ops */
  override: [string, string, string, string[]];
}

const N: Record<Domain, Nouns> = {
  vehicles: {
    single: ['CarRadio', ['+on(): void', '+off(): void', '+tune(freq: double): void']],
    own: ['GpsUnit', 'BuiltInGps', 'PortableGps', ['+locate(): Location', '+recalculate(): void'], 'Truck'],
    multi: ['ParkingGarage', 'GarageStrategy', 'CompactGarageStrategy', 'ValetGarageStrategy', ['+assignSpot(v: Vehicle): int', '+computeFee(hours: int): double', '+openGate(): void']],
    composed: ['Bus', 'CityBus', 'SchoolBus', 'BusComponent', 'Cab', 'Chassis', 'Seating'],
    product: 'Tire',
    override: ['Trailer', 'FlatbedTrailer', 'CampingTrailer', ['+hitch(): void', '+load(kg: int): void', '+unhitch(): void']],
  },
  restaurant: {
    single: ['ReservationBook', ['+reserve(name: String, time: Date): int', '+cancel(id: int): void', '+lookup(name: String): int']],
    own: ['Oven', 'GasOven', 'ConvectionOven', ['+preheat(temp: int): void', '+bake(minutes: int): void'], 'BakeryStation'],
    multi: ['DiningRoom', 'ServiceStrategy', 'BuffetService', 'TableService', ['+seat(party: int): void', '+bill(table: int): double', '+cleanTable(table: int): void']],
    composed: ['Meal', 'Lunch', 'Dinner', 'MealComponent', 'Appetizer', 'MainCourse', 'Dessert'],
    product: 'Napkin',
    override: ['Staff', 'Server', 'Busser', ['+clockIn(): void', '+takeBreak(): void', '+clockOut(): void']],
  },
  smarthome: {
    single: ['Thermostat', ['+setTemp(t: double): void', '+getTemp(): double', '+setMode(m: String): void']],
    own: ['DoorLock', 'KeypadLock', 'FingerprintLock', ['+lock(): void', '+unlock(code: String): boolean'], 'FrontDoor'],
    multi: ['HomeAssistant', 'AssistantStrategy', 'QuietAssistant', 'ChattyAssistant', ['+greet(): String', '+scheduleTask(t: String): void', '+readNews(): String']],
    composed: ['House', 'Townhouse', 'Bungalow', 'HouseComponent', 'Kitchen', 'Bedroom', 'Garage'],
    product: 'LightBulb',
    override: ['Appliance', 'Washer', 'Dryer', ['+start(): void', '+pause(): void', '+finish(): void']],
  },
  publishing: {
    single: ['Email', ['+read(): void', '+write(): void', '+delete(): void']],
    own: ['SpellCheck', 'EnglishSpellChecker', 'FrenchSpellChecker', ['+checkWord(w: String): boolean', '+checkParagraph(p: String): boolean'], 'EmailDraft'],
    multi: ['PublicationReader', 'PublicationStrategy', 'AudioPublication', 'PaperPublication', ['+readPage(): void', '+writePage(): void', '+turnPage(): void']],
    composed: ['Book', 'EBook', 'Newspaper', 'PubComponent', 'Page', 'Cover', 'Spine'],
    product: 'Bookmark',
    override: ['Publication', 'Magazine', 'Pamphlet', ['+read(): void', '+write(): void', '+turnPage(): void']],
  },
  maze: {
    single: ['Torch', ['+light(): void', '+extinguish(): void', '+fuelLeft(): int']],
    own: ['Weapon', 'Sword', 'Bow', ['+damage(): int', '+durability(): int'], 'Knight'],
    multi: ['Npc', 'NpcStrategy', 'FriendlyNpc', 'HostileNpc', ['+talk(): String', '+walk(maze: Maze): void', '+trade(p: Player): boolean']],
    composed: ['Castle', 'StoneCastle', 'IceCastle', 'CastleComponent', 'Tower', 'Moat', 'Gate'],
    product: 'Coin',
    override: ['Trap', 'SpikeTrap', 'PitTrap', ['+arm(): void', '+trigger(p: Player): void', '+reset(): void']],
  },
  survey: {
    single: ['Timer', ['+start(): void', '+stop(): void', '+elapsed(): long']],
    own: ['Validator', 'EmailValidator', 'RangeValidator', ['+validate(input: String): boolean', '+message(): String'], 'SignupForm'],
    multi: ['Questionnaire', 'QuestionnaireStrategy', 'ShortQuestionnaire', 'LongQuestionnaire', ['+ask(): void', '+score(): double', '+save(path: String): void']],
    composed: ['Exam', 'Quiz', 'FinalExam', 'ExamComponent', 'CoverSheet', 'QuestionPage', 'AnswerGrid'],
    product: 'AnswerChoice',
    override: ['Respondent', 'Student', 'Employee', ['+login(): void', '+answer(q: Question): void', '+logout(): void']],
  },
  shopping: {
    single: ['Wishlist', ['+add(sku: String): void', '+remove(sku: String): void', '+list(): List<String>']],
    own: ['Coupon', 'PercentCoupon', 'FlatCoupon', ['+apply(total: double): double', '+isValid(): boolean'], 'Cart'],
    multi: ['Storefront', 'StoreStrategy', 'WholesaleStore', 'RetailStore', ['+price(sku: String): double', '+ship(order: Order): void', '+advertise(): String']],
    composed: ['Package', 'SmallPackage', 'Pallet', 'PackageComponent', 'Box', 'Padding', 'Label'],
    product: 'Receipt',
    override: ['Account', 'GuestAccount', 'MemberAccount', ['+signIn(): void', '+viewOrders(): List<Order>', '+signOut(): void']],
  },
  documents: {
    single: ['FileHandle', ['+open(): void', '+close(): void', '+readLine(): String']],
    own: ['Compressor', 'ZipCompressor', 'GzipCompressor', ['+compress(data: byte[]): byte[]', '+ratio(): double'], 'Archive'],
    multi: ['DocumentEditor', 'EditorStrategy', 'RichEditor', 'PlainEditor', ['+render(): void', '+spellCheck(): void', '+export(path: String): void']],
    composed: ['Report', 'AnnualReport', 'Memo', 'ReportComponent', 'TitlePage', 'BodyText', 'Appendix'],
    product: 'Paragraph',
    override: ['Document', 'Letter', 'Invoice', ['+open(): void', '+edit(): void', '+print(): void']],
  },
  weather: {
    single: ['Barometer', ['+pressure(): double', '+calibrate(): void', '+trend(): String']],
    own: ['Gauge', 'AnalogGauge', 'DigitalGauge', ['+value(): double', '+units(): String'], 'StationPanel'],
    multi: ['WeatherCenter', 'CenterStrategy', 'CoastalCenter', 'MountainCenter', ['+forecast(): String', '+warn(level: int): void', '+archive(): void']],
    composed: ['WeatherStationKit', 'HomeKit', 'ProKit', 'KitComponent', 'Mast', 'SolarPanel', 'DataLoggerBox'],
    product: 'Reading',
    override: ['Instrument', 'Hygrometer', 'Pyranometer', ['+powerOn(): void', '+sample(): double', '+powerOff(): void']],
  },
  coffee: {
    single: ['CoffeeGrinder', ['+grind(grams: int): void', '+setCoarseness(level: int): void', '+clean(): void']],
    own: ['Kettle', 'GooseneckKettle', 'ElectricKettle', ['+heat(temp: int): void', '+pour(ml: int): void'], 'TeaBar'],
    multi: ['Cafe', 'CafeStrategy', 'DriveThruCafe', 'SitDownCafe', ['+takeOrder(): void', '+brew(): void', '+charge(amount: double): boolean']],
    composed: ['Pastry', 'Croissant', 'Muffin', 'PastryComponent', 'Dough', 'Filling', 'Glaze'],
    product: 'CoffeeCup',
    override: ['Shift', 'MorningShift', 'EveningShift', ['+open(): void', '+restock(): void', '+close(): void']],
  },
};

const abs = (sig: string) => `abstract ${sig}`;

function mk(b: DiagramBuilder, kind: TrapKind, looksLike: PatternName, classIds: string[], explanation: string, guess: Record<string, string>): TrapBuild {
  return { trap: { id: b.uid('trap'), kind, looksLike, classIds, explanation }, guess };
}

export const TRAPS: Record<TrapKind, TrapGenerator> = {
  wrapperFacade: {
    looksLike: 'Facade',
    build(b, domain) {
      const [name, ops] = N[domain].single;
      const inner = b.addClass(name, 'class', [], ops);
      const fac = b.addClass(`${name}Facade`, 'class', [`-${name.charAt(0).toLowerCase()}${name.slice(1)}: ${name}`], ops);
      b.relate('aggregation', fac, inner);
      return mk(b, 'wrapperFacade', 'Facade', [fac, inner],
        `Named like a Facade, but ${name}Facade wraps a single class and re-exposes the same methods. There is no subsystem and nothing is simplified, so it is just a wrapper.`,
        { [fac]: 'Facade', [inner]: 'Subsystem' });
    },
  },
  ownCodeAdapter: {
    looksLike: 'Adapter',
    build(b, domain) {
      const [base, kidA, kidB, ops, owner] = N[domain].own;
      const baseId = b.addClass(base, 'abstract', [], ops.map(abs));
      const a = b.addClass(kidA, 'class', [], ops);
      const bb = b.addClass(kidB, 'class', [], ops);
      b.relate('generalization', a, baseId);
      b.relate('generalization', bb, baseId);
      const own = b.addClass(owner, 'class', [`-${base.charAt(0).toLowerCase()}${base.slice(1)}: ${base}`], ['+use(): void']);
      b.relate('aggregation', own, baseId);
      const adapter = b.addClass(`${kidB}Adapter`, 'class', [`-wrapped: ${kidB}`], ops);
      b.relate('generalization', adapter, baseId);
      b.relate('aggregation', adapter, bb);
      return mk(b, 'ownCodeAdapter', 'Adapter', [adapter, bb, baseId],
        `${kidB}Adapter wraps ${kidB}, but ${kidB} is your own class already inside the ${base} hierarchy with the same interface. An Adapter is for an incompatible class you cannot change.`,
        { [baseId]: 'Target', [adapter]: 'Adapter', [bb]: 'Adaptee', [own]: 'Client' });
    },
  },
  multiAlgorithmStrategy: {
    looksLike: 'Strategy',
    build(b, domain) {
      const [ctxName, base, kidA, kidB, ops] = N[domain].multi;
      const ctx = b.addClass(ctxName, 'class', [`-strategy: ${base}`], [`+setStrategy(s: ${base}): void`]);
      const s = b.addClass(base, 'abstract', [], ops.map(abs));
      b.relate('aggregation', ctx, s);
      const a = b.addClass(kidA, 'class', [], ops);
      const c = b.addClass(kidB, 'class', [], ops);
      b.relate('generalization', a, s);
      b.relate('generalization', c, s);
      return mk(b, 'multiAlgorithmStrategy', 'Strategy', [ctx, s, a, c],
        `${base} bundles several unrelated algorithms (${ops.map((o) => o.slice(1).split('(')[0]).join(', ')}). A Strategy must encapsulate a single algorithm so it can vary independently; this is "aggregation abuse".`,
        { [ctx]: 'Context', [s]: 'Strategy', [a]: 'Concrete Strategy', [c]: 'Concrete Strategy' });
    },
  },
  composedOfBridge: {
    looksLike: 'Bridge',
    build(b, domain) {
      const [whole, rA, rB, partBase, pA, pB, pC] = N[domain].composed;
      const allOps = ['+assemble(): void', '+inspect(): boolean', '+repair(): void'];
      const w = b.addClass(whole, 'abstract', [`#parts: List<${partBase}>`], ['abstract +describe(): String']);
      const ra = b.addClass(rA, 'class', [], ['+describe(): String']);
      const rb = b.addClass(rB, 'class', [], ['+describe(): String']);
      b.relate('generalization', ra, w);
      b.relate('generalization', rb, w);
      // a concrete base with default operations: legal Java, yet no part implements the whole abstraction
      const pb = b.addClass(partBase, 'class', [], allOps);
      b.relate('aggregation', w, pb, { toMult: '1..*' });
      const parts = [pA, pB, pC].map((p, i) => {
        const id = b.addClass(p, 'class', [], [allOps[i]]);
        b.relate('generalization', id, pb);
        return id;
      });
      return mk(b, 'composedOfBridge', 'Bridge', [w, pb, ...parts],
        `A ${whole} is composed of ${pA}, ${pB} and ${pC}, but none of them implements the whole ${whole} on its own. In a Bridge, each implementation must implement all of the abstraction's functionality.`,
        { [w]: 'Abstraction', [ra]: 'Refined Abstraction', [rb]: 'Refined Abstraction', [pb]: 'Implementor', [parts[0]]: 'Concrete Implementor', [parts[1]]: 'Concrete Implementor', [parts[2]]: 'Concrete Implementor' });
    },
  },
  constructorFactory: {
    looksLike: 'Factory Method',
    build(b, domain) {
      const p = N[domain].product;
      const prod = b.addClass(p, 'class', ['-id: int'], [`+${p}(id: int)`, '+getId(): int']);
      const fac = b.addClass(`${p}Factory`, 'class', ['-count: int'], [`+${p}Factory()`, '+getCount(): int']);
      b.relate('dependency', fac, prod);
      return mk(b, 'constructorFactory', 'Factory Method', [fac, prod],
        `${p}Factory only has a constructor and there is no product hierarchy. An object with a constructor is not a factory: a factory has methods that create and return different products.`,
        { [fac]: 'Creator', [prod]: 'Product' });
    },
  },
  overrideTemplate: {
    looksLike: 'Template Method',
    build(b, domain) {
      const [base, kidA, kidB, ops] = N[domain].override;
      const bid = b.addClass(base, 'abstract', [], ops.map(abs));
      const a = b.addClass(kidA, 'class', [], ops);
      const c = b.addClass(kidB, 'class', [], ops);
      b.relate('generalization', a, bid);
      b.relate('generalization', c, bid);
      return mk(b, 'overrideTemplate', 'Template Method', [bid, a, c],
        `${kidA} and ${kidB} just override independent methods of ${base}. There is no template method in ${base} that sequences these as steps of one algorithm, so this is plain inheritance, not a Template.`,
        { [bid]: 'Abstract Class', [a]: 'Concrete Class', [c]: 'Concrete Class' });
    },
  },
};
