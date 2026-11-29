import type { Diagram, PatternInstance } from '../model/answer';
import { childrenOf, classById, dependsOn, linked, methodsOf, partsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractSig, concrete, isAbstractType, lowerFirst, newInstance, parentKind, pickN, withRole } from './util';

interface ProductSpec { name: string; creator: string }

export interface FactoryMethodTheme extends Theme {
  client: string;
  creator: string;
  /** Extra non-factory operation on the creator (what it does with the product). */
  creatorOp: string;
  product: string;
  productOps: string[];
  products: ProductSpec[];
}

const T = (t: FactoryMethodTheme) => t;

const themes: FactoryMethodTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', creator: 'Creator', creatorOp: '+anOperation(): void', product: 'Product', productOps: ['+doSomething(): void'],
    products: [{ name: 'ConcreteProductA', creator: 'ConcreteCreatorA' }, { name: 'ConcreteProductB', creator: 'ConcreteCreatorB' }] }),
  T({ id: 'fm-icecream', domains: ['coffee', 'restaurant'], client: 'IceCreamCounter', creator: 'IceCreamFactory', creatorOp: '+serveCone(): String', product: 'IceCream', productOps: ['+describe(): String', '+price(): double'],
    products: [{ name: 'VanillaIceCream', creator: 'VanillaFactory' }, { name: 'ChocolateIceCream', creator: 'ChocolateFactory' }, { name: 'StrawberryIceCream', creator: 'StrawberryFactory' }, { name: 'MintIceCream', creator: 'MintFactory' }] }),
  T({ id: 'fm-pub', domains: ['publishing'], client: 'Publisher', creator: 'PubFactory', creatorOp: '+publish(title: String): void', product: 'PrintedWork', productOps: ['+layout(): void', '+getTitle(): String'],
    products: [{ name: 'NewspaperEdition', creator: 'NewspaperPress' }, { name: 'MagazineIssue', creator: 'MagazinePress' }, { name: 'Hardcover', creator: 'BookPress' }] }),
  T({ id: 'fm-level', domains: ['maze'], client: 'GameSession', creator: 'Level', creatorOp: '+generate(rooms: int): void', product: 'Room', productOps: ['+enter(player: Player): void', '+describe(): String'],
    products: [{ name: 'EnchantedRoom', creator: 'EnchantedLevel' }, { name: 'BombedRoom', creator: 'BombedLevel' }, { name: 'PlainRoom', creator: 'TutorialLevel' }] }),
  T({ id: 'fm-plant', domains: ['vehicles'], client: 'ProductionScheduler', creator: 'AssemblyPlant', creatorOp: '+assembleVehicle(vin: String): void', product: 'Drivetrain', productOps: ['+horsepower(): int', '+install(): void'],
    products: [{ name: 'V6Drivetrain', creator: 'V6Plant' }, { name: 'ElectricDrivetrain', creator: 'ElectricPlant' }, { name: 'HybridDrivetrain', creator: 'HybridPlant' }] }),
  T({ id: 'fm-docapp', domains: ['documents'], client: 'Workspace', creator: 'EditorApplication', creatorOp: '+newDocument(): void', product: 'EditableFile', productOps: ['+open(): void', '+save(): boolean'],
    products: [{ name: 'TextFile', creator: 'TextEditorApp' }, { name: 'DrawingFile', creator: 'DrawingApp' }, { name: 'SpreadsheetFile', creator: 'SpreadsheetApp' }] }),
  T({ id: 'fm-survey', domains: ['survey'], client: 'SurveyAuthoringTool', creator: 'ItemFactory', creatorOp: '+addItem(prompt: String): void', product: 'SurveyItem', productOps: ['+prompt(): String', '+score(response: String): int'],
    products: [{ name: 'RatingItem', creator: 'RatingItemFactory' }, { name: 'RankingItem', creator: 'RankingItemFactory' }, { name: 'ShortAnswerItem', creator: 'ShortAnswerItemFactory' }] }),
  T({ id: 'fm-label', domains: ['shopping'], client: 'FulfillmentCenter', creator: 'LabelMaker', creatorOp: '+labelPackage(orderId: int): void', product: 'ShippingLabel', productOps: ['+barcode(): String', '+cost(): double'],
    products: [{ name: 'UpsLabel', creator: 'UpsLabelMaker' }, { name: 'FedExLabel', creator: 'FedExLabelMaker' }, { name: 'UspsLabel', creator: 'UspsLabelMaker' }] }),
  T({ id: 'fm-device', domains: ['smarthome'], client: 'SetupWizard', creator: 'DeviceInstaller', creatorOp: '+install(room: String): void', product: 'SmartDevice', productOps: ['+pair(hubId: String): boolean', '+status(): String'],
    products: [{ name: 'SmartThermostat', creator: 'ThermostatInstaller' }, { name: 'SmartLock', creator: 'LockInstaller' }, { name: 'SmartCamera', creator: 'CameraInstaller' }] }),
  T({ id: 'fm-report', domains: ['weather'], client: 'ForecastOffice', creator: 'ReportFactory', creatorOp: '+issueReport(region: String): void', product: 'WeatherReport', productOps: ['+summary(): String', '+validUntil(): Date'],
    products: [{ name: 'DailyReport', creator: 'DailyReportFactory' }, { name: 'MarineReport', creator: 'MarineReportFactory' }, { name: 'AviationReport', creator: 'AviationReportFactory' }] }),
  T({ id: 'fm-barista', domains: ['coffee'], client: 'DriveThru', creator: 'Barista', creatorOp: '+takeOrder(name: String): void', product: 'CoffeeDrink', productOps: ['+brew(): void', '+size(): String'],
    products: [{ name: 'Espresso', creator: 'EspressoBarista' }, { name: 'Cappuccino', creator: 'CappuccinoBarista' }, { name: 'ColdBrewCoffee', creator: 'ColdBrewBarista' }] }),
];

function build(b: DiagramBuilder, theme: FactoryMethodTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Factory Method', variant, theme.id);
  const ppk = parentKind(rng, 0.4);
  const product = b.addClass(theme.product, ppk.kind, [], theme.productOps.map((o) => (ppk.kind === 'interface' ? concrete(o) : abstractSig(o))));
  inst.roles[product] = 'Product';
  const chosen = pickN(rng, theme.products, 2, 3);
  const prodIds = new Map<string, string>();
  for (const p of chosen) {
    const id = b.addClass(p.name, 'class', [], theme.productOps.map(concrete));
    b.relate(ppk.rel, id, product);
    inst.roles[id] = 'Concrete Product';
    prodIds.set(p.name, id);
  }
  let creator: string;
  if (variant === 'variation') {
    // course "variation": one creator with a factory method per product
    creator = b.addClass(theme.creator, 'class', [], [...chosen.map((p) => `+create${p.name}(): ${p.name}`), theme.creatorOp]);
    inst.roles[creator] = 'Creator';
    for (const p of chosen) b.relate('dependency', creator, prodIds.get(p.name)!);
    b.note(`create${chosen[0].name}() {\n  return new ${chosen[0].name}()\n}`, creator);
  } else {
    const factorySig = `+create${theme.product}(): ${theme.product}`;
    creator = b.addClass(theme.creator, 'abstract', [], [abstractSig(factorySig), theme.creatorOp]);
    inst.roles[creator] = 'Creator';
    b.relate('dependency', creator, product);
    for (const [i, p] of chosen.entries()) {
      const cc = b.addClass(p.creator, 'class', [], [factorySig]);
      b.relate('generalization', cc, creator);
      b.relate('dependency', cc, prodIds.get(p.name)!);
      inst.roles[cc] = 'Concrete Creator';
      if (i < 2) b.note(`return new ${p.name}()`, cc);
    }
  }
  const cl = b.addClass(theme.client, 'class', [`-${lowerFirst(theme.creator)}: ${theme.creator}`], ['+run(): void']);
  b.relate('aggregation', cl, creator);
  inst.roles[cl] = 'Client';
  return { instance: inst, ports: { Client: cl } };
}

const returnsOf = (d: Diagram, id: string) => methodsOf(d, id).filter((m) => m.isMethod && m.name !== classById(d, id)?.name).map((m) => m.type ?? '');

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const creators = withRole(inst, 'Creator');
  const products = withRole(inst, 'Product');
  const cps = withRole(inst, 'Concrete Product');
  const ccs = withRole(inst, 'Concrete Creator');
  r.check(creators.length === 1, 'Factory Method needs exactly one Creator');
  r.check(products.length === 1, 'Factory Method needs one abstract Product');
  const [creator, product] = [creators[0], products[0]];
  if (!creator || !product) return r.list;
  const productNames = [product, ...cps].map((id) => classById(d, id)?.name ?? '');
  r.check(isAbstractType(d, product), 'the Product must be abstract or an interface');
  const kids = childrenOf(d, product).filter((c) => cps.includes(c));
  r.check(kids.length >= 2 && kids.length === cps.length, 'the products must form a hierarchy: concrete products derive from the Product');
  const creatorReturns = [creator, ...ccs].flatMap((c) => returnsOf(d, c));
  r.check(creatorReturns.some((t) => productNames.includes(t)), 'the Creator must have factory methods that return products');
  if (inst.variant === 'classic') {
    r.check(ccs.length >= 2, 'classic Factory Method needs at least 2 Concrete Creators');
    r.check(isAbstractType(d, creator), 'the Creator must be abstract so subclasses decide what to create');
    for (const cc of ccs) {
      r.check(childrenOf(d, creator).includes(cc), `${classById(d, cc)?.name} must derive from the Creator`);
      r.check(returnsOf(d, cc).some((t) => productNames.includes(t)), `${classById(d, cc)?.name} must override the factory method`);
    }
  } else {
    for (const p of cps) {
      const pname = classById(d, p)?.name ?? '';
      r.check(returnsOf(d, creator).includes(pname), `the Creator needs a factory method for ${pname}`);
    }
  }
  for (const cl of withRole(inst, 'Client')) {
    r.check(partsOf(d, cl).includes(creator) || dependsOn(d, cl).includes(creator) || linked(d, cl, creator), 'the Client must hold the Creator');
  }
  return r.list;
}

export const factoryMethod: PatternTemplate<FactoryMethodTheme> = {
  name: 'Factory Method',
  // 'classic' first: the cheat sheet draws variantsFor(canonical)[0], and classic is the GoF form
  variants: ['classic', 'variation'],
  themes,
  variantsFor: () => ['classic', 'variation'],
  build,
  validate,
};
