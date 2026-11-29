import type { Diagram, PatternInstance } from '../model/answer';
import { childrenOf, classById, methodsOf, partsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractSig, concrete, isAbstractType, newInstance, parentKind, pickN, withRole } from './util';

interface ProductLine { name: string; op: string }
interface Family { prefix: string; factory: string; /** canonical form names products ProductA1 instead of 1ProductA */ suffix?: boolean }

export interface AbstractFactoryTheme extends Theme {
  client: string;
  clientOp: string;
  factory: string;
  products: ProductLine[];
  families: Family[];
}

const T = (t: AbstractFactoryTheme) => t;

const themes: AbstractFactoryTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', clientOp: 'operation', factory: 'AbstractFactory',
    products: [{ name: 'ProductA', op: '+doSomething(): void' }, { name: 'ProductB', op: '+doStuff(): void' }],
    families: [{ prefix: '1', factory: 'ConcreteFactory1', suffix: true }, { prefix: '2', factory: 'ConcreteFactory2', suffix: true }] }),
  T({ id: 'af-gui', domains: ['documents', 'shopping'], client: 'SettingsDialog', clientOp: 'buildWindow', factory: 'WidgetFactory',
    products: [{ name: 'Button', op: '+paint(): void' }, { name: 'Checkbox', op: '+toggle(): void' }, { name: 'ScrollBar', op: '+scrollTo(position: int): void' }],
    families: [{ prefix: 'Windows', factory: 'WindowsWidgetFactory' }, { prefix: 'Mac', factory: 'MacWidgetFactory' }, { prefix: 'Linux', factory: 'LinuxWidgetFactory' }] }),
  T({ id: 'af-maze', domains: ['maze'], client: 'MazeGame', clientOp: 'createMaze', factory: 'MazeFactory',
    products: [{ name: 'MazeRoom', op: '+enter(player: Player): void' }, { name: 'MazeWall', op: '+isPassable(): boolean' }, { name: 'MazeDoor', op: '+open(): boolean' }],
    families: [{ prefix: 'Enchanted', factory: 'EnchantedMazeFactory' }, { prefix: 'Bombed', factory: 'BombedMazeFactory' }, { prefix: 'Haunted', factory: 'HauntedMazeFactory' }] }),
  T({ id: 'af-menu', domains: ['restaurant'], client: 'Waiter', clientOp: 'serveCourse', factory: 'MenuFactory',
    products: [{ name: 'Entree', op: '+plate(): String' }, { name: 'Dessert', op: '+serve(): String' }, { name: 'Beverage', op: '+pour(): String' }],
    families: [{ prefix: 'Vegan', factory: 'VeganMenuFactory' }, { prefix: 'Kids', factory: 'KidsMenuFactory' }, { prefix: 'Classic', factory: 'ClassicMenuFactory' }] }),
  T({ id: 'af-drivers', domains: ['documents', 'publishing'], client: 'Workstation', clientOp: 'configure', factory: 'ResolutionFactory',
    products: [{ name: 'PrintDriver', op: '+print(doc: Document): void' }, { name: 'DisplayDriver', op: '+draw(page: Page): void' }],
    families: [{ prefix: 'HighRes', factory: 'HighResFactory' }, { prefix: 'LowRes', factory: 'LowResFactory' }] }),
  T({ id: 'af-parts', domains: ['vehicles'], client: 'AssemblyLine', clientOp: 'outfit', factory: 'TrimPackageFactory',
    products: [{ name: 'Tire', op: '+grip(): double' }, { name: 'Seat', op: '+recline(degrees: int): void' }, { name: 'Headlight', op: '+beamDistance(): int' }],
    families: [{ prefix: 'Economy', factory: 'EconomyTrimFactory' }, { prefix: 'Luxury', factory: 'LuxuryTrimFactory' }, { prefix: 'Sport', factory: 'SportTrimFactory' }] }),
  T({ id: 'af-smart', domains: ['smarthome'], client: 'Installer', clientOp: 'outfitHome', factory: 'SmartKitFactory',
    products: [{ name: 'MotionSensor', op: '+detect(): boolean' }, { name: 'DoorLock', op: '+lock(): void' }, { name: 'LightSwitch', op: '+flip(): void' }],
    families: [{ prefix: 'Zigbee', factory: 'ZigbeeKitFactory' }, { prefix: 'ZWave', factory: 'ZWaveKitFactory' }, { prefix: 'WiFi', factory: 'WiFiKitFactory' }] }),
  T({ id: 'af-cups', domains: ['coffee'], client: 'CoffeeCart', clientOp: 'stockCart', factory: 'CupwareFactory',
    products: [{ name: 'Cup', op: '+capacity(): int' }, { name: 'Lid', op: '+seal(): void' }, { name: 'Sleeve', op: '+insulate(): void' }],
    families: [{ prefix: 'Paper', factory: 'PaperCupwareFactory' }, { prefix: 'Ceramic', factory: 'CeramicCupwareFactory' }, { prefix: 'Compostable', factory: 'CompostableCupwareFactory' }] }),
  T({ id: 'af-exam', domains: ['survey'], client: 'ExamSession', clientOp: 'administer', factory: 'ExamFormatFactory',
    products: [{ name: 'QuestionView', op: '+render(text: String): void' }, { name: 'AnswerSheet', op: '+mark(choice: int): void' }],
    families: [{ prefix: 'Printed', factory: 'PrintedExamFactory' }, { prefix: 'Online', factory: 'OnlineExamFactory' }, { prefix: 'Accessible', factory: 'AccessibleExamFactory' }] }),
  T({ id: 'af-station', domains: ['weather'], client: 'StationInstaller', clientOp: 'deploy', factory: 'StationKitFactory',
    products: [{ name: 'Anemometer', op: '+windSpeed(): double' }, { name: 'RainGauge', op: '+rainfall(): double' }, { name: 'Barometer', op: '+pressure(): double' }],
    families: [{ prefix: 'Davis', factory: 'DavisKitFactory' }, { prefix: 'Ambient', factory: 'AmbientKitFactory' }] }),
  T({ id: 'af-region', domains: ['shopping'], client: 'Storefront', clientOp: 'localize', factory: 'RegionFactory',
    products: [{ name: 'CurrencyFormat', op: '+format(amount: double): String' }, { name: 'TaxForm', op: '+fill(order: Order): String' }, { name: 'AddressFormat', op: '+validate(address: Address): boolean' }],
    families: [{ prefix: 'US', factory: 'USRegionFactory' }, { prefix: 'EU', factory: 'EURegionFactory' }, { prefix: 'Japan', factory: 'JapanRegionFactory' }] }),
];

const productName = (f: Family, p: ProductLine) => (f.suffix ? `${p.name}${f.prefix}` : `${f.prefix}${p.name}`);

function build(b: DiagramBuilder, theme: AbstractFactoryTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Abstract Factory', variant, theme.id);
  const families = variant === 'threeFamilies' ? theme.families.slice(0, 3) : pickN(rng, theme.families, 2, 2);
  const lines = pickN(rng, theme.products, 2, 3);
  const createSig = (p: ProductLine) => `+create${p.name}(): ${p.name}`;
  const fpk = parentKind(rng, 0.4);
  const af = b.addClass(theme.factory, fpk.kind, [], lines.map((p) => (fpk.kind === 'interface' ? createSig(p) : abstractSig(createSig(p)))));
  inst.roles[af] = 'Abstract Factory';
  const absIds = new Map<string, string>();
  const cpIds = new Map<string, string>();
  for (const p of lines) {
    const pk = parentKind(rng, 0.4);
    const id = b.addClass(p.name, pk.kind, [], [pk.kind === 'interface' ? concrete(p.op) : abstractSig(p.op)]);
    inst.roles[id] = 'Abstract Product';
    absIds.set(p.name, id);
    for (const f of families) {
      const cp = b.addClass(productName(f, p), 'class', [], [concrete(p.op)]);
      b.relate(pk.rel, cp, id);
      inst.roles[cp] = 'Concrete Product';
      cpIds.set(productName(f, p), cp);
    }
  }
  for (const [i, f] of families.entries()) {
    const cf = b.addClass(f.factory, 'class', [], lines.map(createSig));
    b.relate(fpk.rel, cf, af);
    inst.roles[cf] = 'Concrete Factory';
    for (const p of lines) {
      b.relate('dependency', cf, cpIds.get(productName(f, p))!);
    }
    if (i === 0) b.note(`create${lines[0].name}() {\n  return new ${f.prefix}${lines[0].name}()\n}`, cf);
  }
  const cl = b.addClass(theme.client, 'class', [`-factory: ${theme.factory}`], [`+${theme.clientOp}(factory: ${theme.factory}): void`]);
  b.relate('aggregation', cl, af);
  for (const id of absIds.values()) b.relate('dependency', cl, id);
  inst.roles[cl] = 'Client';
  return { instance: inst, ports: { Client: cl } };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const afs = withRole(inst, 'Abstract Factory');
  const cfs = withRole(inst, 'Concrete Factory');
  const aps = withRole(inst, 'Abstract Product');
  const cps = withRole(inst, 'Concrete Product');
  r.check(afs.length === 1, 'Abstract Factory needs exactly one Abstract Factory');
  r.check(aps.length >= 2, 'Abstract Factory needs at least 2 Abstract Products (a family)');
  r.check(cfs.length >= 2, 'Abstract Factory needs at least 2 Concrete Factories');
  const af = afs[0];
  if (!af) return r.list;
  r.check(isAbstractType(d, af), 'the Abstract Factory must be abstract or an interface');
  const apNames = aps.map((id) => classById(d, id)?.name ?? '');
  for (const ap of aps) {
    r.check(isAbstractType(d, ap), `${classById(d, ap)?.name} must be abstract or an interface`);
    r.check(childrenOf(d, ap).filter((c) => cps.includes(c)).length >= 2, `${classById(d, ap)?.name} needs at least 2 Concrete Products`);
  }
  for (const cf of cfs) {
    r.check(childrenOf(d, af).includes(cf), `${classById(d, cf)?.name} must derive from the Abstract Factory`);
    const returns = methodsOf(d, cf).map((m) => m.type ?? '');
    r.check(apNames.every((n) => returns.includes(n)), 'every concrete factory must create one of each product in the family');
  }
  for (const cl of withRole(inst, 'Client')) {
    const afName = classById(d, af)?.name;
    r.check(methodsOf(d, cl).some((m) => (m.params ?? []).some((p) => p.type === afName)), 'the client receives the factory as a parameter');
    r.check(partsOf(d, cl).includes(af), 'the Client must aggregate the Abstract Factory');
  }
  return r.list;
}

export const abstractFactory: PatternTemplate<AbstractFactoryTheme> = {
  name: 'Abstract Factory',
  variants: ['twoFamilies', 'threeFamilies'],
  themes,
  variantsFor: (t) => (t.families.length >= 3 ? ['twoFamilies', 'threeFamilies'] : ['twoFamilies']),
  build,
  validate,
};
