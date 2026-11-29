import type { Diagram, PatternInstance } from '../model/answer';
import { childrenOf, classById, dependsOn, parentsOf, partsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractOps, abstractSig, callText, concrete, isAbstractType, lowerFirst, nameOf, newInstance, pickN, withRole } from './util';

interface ConcreteDecorator { name: string; extra: string }

export interface DecoratorTheme extends Theme {
  client: string;
  component: string;
  op: string;
  concreteComponents: string[];
  decorator: string;
  decorators: ConcreteDecorator[];
}

const T = (t: DecoratorTheme) => t;

const themes: DecoratorTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', component: 'Component', op: '+operation(): void', concreteComponents: ['ConcreteComponent'],
    decorator: 'Decorator', decorators: [{ name: 'ConcreteDecorator1', extra: '+extraFunctionality(): void' }, { name: 'ConcreteDecorator2', extra: '+extraFunctionality(): void' }] }),
  T({ id: 'dc-receipt', domains: ['shopping', 'restaurant'], client: 'CheckoutStation', component: 'Receipt', op: '+print(): void', concreteComponents: ['SalesReceipt', 'RefundReceipt'],
    decorator: 'ReceiptDecorator', decorators: [{ name: 'HeaderDecorator', extra: '+printHeader(): void' }, { name: 'FooterDecorator', extra: '+printFooter(): void' }, { name: 'CouponDecorator', extra: '+printCoupon(): void' }, { name: 'LoyaltyPointsDecorator', extra: '+printPoints(): void' }] }),
  T({ id: 'dc-beverage', domains: ['coffee'], client: 'CoffeeShop', component: 'Beverage', op: '+cost(): double', concreteComponents: ['HouseBlend', 'DarkRoast', 'Decaf'],
    decorator: 'CondimentDecorator', decorators: [{ name: 'SteamedMilk', extra: '+milkCost(): double' }, { name: 'Mocha', extra: '+mochaCost(): double' }, { name: 'WhippedCream', extra: '+whipCost(): double' }, { name: 'Soy', extra: '+soyCost(): double' }] }),
  T({ id: 'dc-snack', domains: ['restaurant', 'coffee'], client: 'SnackCounter', component: 'Snack', op: '+listAllergens(): String', concreteComponents: ['Cookie', 'GranolaBar', 'CandyBar'],
    decorator: 'AllergenDecorator', decorators: [{ name: 'PeanutAllergen', extra: '+peanutWarning(): String' }, { name: 'DairyAllergen', extra: '+dairyWarning(): String' }, { name: 'GlutenAllergen', extra: '+glutenWarning(): String' }, { name: 'EggAllergen', extra: '+eggWarning(): String' }] }),
  T({ id: 'dc-stream', domains: ['documents'], client: 'BackupJob', component: 'DataSource', op: '+writeData(data: String): void', concreteComponents: ['FileDataSource', 'NetworkDataSource'],
    decorator: 'DataSourceDecorator', decorators: [{ name: 'EncryptionDecorator', extra: '+encrypt(data: String): String' }, { name: 'CompressionDecorator', extra: '+compress(data: String): String' }, { name: 'BufferingDecorator', extra: '+flushBuffer(): void' }] }),
  T({ id: 'dc-display', domains: ['smarthome'], client: 'HolidayScene', component: 'HolidayDisplay', op: '+render(): String', concreteComponents: ['PineTree', 'FrontPorch'],
    decorator: 'DisplayDecorator', decorators: [{ name: 'StringLights', extra: '+blink(): void' }, { name: 'Ornaments', extra: '+hang(count: int): void' }, { name: 'TreeTopper', extra: '+glow(): void' }] }),
  T({ id: 'dc-text', domains: ['publishing', 'documents'], client: 'PageView', component: 'TextView', op: '+draw(): void', concreteComponents: ['ParagraphView', 'CodeBlockView'],
    decorator: 'TextViewDecorator', decorators: [{ name: 'BorderDecorator', extra: '+drawBorder(): void' }, { name: 'ScrollDecorator', extra: '+scrollTo(line: int): void' }, { name: 'HighlightDecorator', extra: '+highlight(term: String): void' }] }),
  T({ id: 'dc-options', domains: ['vehicles'], client: 'CarConfigurator', component: 'CarConfiguration', op: '+price(): double', concreteComponents: ['BaseSedan', 'BaseCoupe'],
    decorator: 'OptionDecorator', decorators: [{ name: 'SunroofOption', extra: '+sunroofCost(): double' }, { name: 'NavigationOption', extra: '+navCost(): double' }, { name: 'HeatedSeatsOption', extra: '+seatCost(): double' }, { name: 'TowPackageOption', extra: '+towCost(): double' }] }),
  T({ id: 'dc-hero', domains: ['maze'], client: 'BattleArena', component: 'Hero', op: '+attackPower(): int', concreteComponents: ['Warrior', 'Archer'],
    decorator: 'GearDecorator', decorators: [{ name: 'SwordUpgrade', extra: '+sharpen(): void' }, { name: 'ShieldUpgrade', extra: '+block(): int' }, { name: 'PotionBoost', extra: '+drink(): void' }] }),
  T({ id: 'dc-question', domains: ['survey'], client: 'SurveyScreen', component: 'QuestionDisplay', op: '+render(): String', concreteComponents: ['PlainQuestion', 'ImageQuestion'],
    decorator: 'QuestionDecorator', decorators: [{ name: 'TimerDecorator', extra: '+startTimer(seconds: int): void' }, { name: 'HintDecorator', extra: '+showHint(): String' }, { name: 'RequiredDecorator', extra: '+markRequired(): void' }] }),
  T({ id: 'dc-readings', domains: ['weather'], client: 'StationDashboard', component: 'ReadingStream', op: '+nextReading(): Reading', concreteComponents: ['SensorStream', 'ReplayStream'],
    decorator: 'StreamDecorator', decorators: [{ name: 'SmoothingDecorator', extra: '+smooth(r: Reading): Reading' }, { name: 'UnitConversionDecorator', extra: '+toImperial(r: Reading): Reading' }, { name: 'LoggingDecorator', extra: '+logReading(r: Reading): void' }] }),
];

function build(b: DiagramBuilder, theme: DecoratorTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Decorator', variant, theme.id);
  const asInterface = variant === 'interfaceComponent';
  const rel = asInterface ? 'realization' as const : 'generalization' as const;
  const comp = b.addClass(theme.component, asInterface ? 'interface' : 'abstract', [], [asInterface ? concrete(theme.op) : abstractSig(theme.op)]);
  inst.roles[comp] = 'Component';
  const ccs = pickN(rng, theme.concreteComponents, 1, 2);
  for (const cn of ccs) {
    const c = b.addClass(cn, 'class', [], [concrete(theme.op)]);
    b.relate(rel, c, comp);
    inst.roles[c] = 'Concrete Component';
  }
  const field = lowerFirst(theme.component);
  const dec = b.addClass(theme.decorator, 'abstract', [`-${field}: ${theme.component}`],
    [`+${theme.decorator}(${field}: ${theme.component})`, abstractSig(theme.op)]);
  b.relate(rel, dec, comp);
  b.relate('aggregation', dec, comp, { toMult: '1' });
  inst.roles[dec] = 'Decorator';
  const chosenDecs = pickN(rng, theme.decorators, 2, 3);
  for (const [i, cd] of chosenDecs.entries()) {
    const c = b.addClass(cd.name, 'class', [], [`+${cd.name}(${field}: ${theme.component})`, concrete(theme.op), cd.extra]);
    b.relate('generalization', c, dec);
    inst.roles[c] = 'Concrete Decorator';
    if (i === 0) b.note(`${nameOf(theme.op)}() {\n  ${field}.${callText(theme.op)}\n  ${callText(cd.extra)}\n}`, c);
  }
  const cl = b.addClass(theme.client, 'class', [], ['+run(): void']);
  b.relate('dependency', cl, comp);
  inst.roles[cl] = 'Client';
  if (rng.chance(0.5)) {
    const [d1, d2] = chosenDecs;
    b.note(`${theme.component} x = new ${d2.name}(\n  new ${d1.name}(new ${ccs[0]}()))\nx.${callText(theme.op)}`, cl);
  }
  return { instance: inst, ports: { Client: cl, 'Concrete Component': Object.keys(inst.roles).find((k) => inst.roles[k] === 'Concrete Component') } };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const comps = withRole(inst, 'Component');
  const ccs = withRole(inst, 'Concrete Component');
  const decs = withRole(inst, 'Decorator');
  const cds = withRole(inst, 'Concrete Decorator');
  r.check(comps.length === 1, 'Decorator needs exactly one Component');
  r.check(decs.length === 1, 'Decorator needs one abstract Decorator');
  const [comp, dec] = [comps[0], decs[0]];
  if (!comp || !dec) return r.list;
  r.check(isAbstractType(d, comp), 'the Component must be abstract or an interface');
  r.check(ccs.length >= 1, 'Decorator needs at least one Concrete Component to wrap');
  for (const c of ccs) r.check(parentsOf(d, c).includes(comp), `${classById(d, c)?.name} must derive from the Component`);
  r.check(parentsOf(d, dec).includes(comp) && partsOf(d, dec).includes(comp), 'the Decorator must both inherit from and aggregate Component');
  r.check(cds.length >= 2, 'Decorator needs at least 2 Concrete Decorators');
  const ops = abstractOps(d, comp).map((m) => m.name);
  for (const c of cds) {
    r.check(childrenOf(d, dec).includes(c), `${classById(d, c)?.name} must derive from the Decorator`);
    r.check(ops.every((o) => classById(d, c)?.methods.some((m) => m.name === o)), `${classById(d, c)?.name} must override ${ops.join(', ')}`);
  }
  for (const cl of withRole(inst, 'Client')) r.check(dependsOn(d, cl).includes(comp), 'the Client must work through the Component');
  return r.list;
}

export const decorator: PatternTemplate<DecoratorTheme> = {
  name: 'Decorator',
  variants: ['abstractDecorator', 'interfaceComponent'],
  themes,
  variantsFor: () => ['abstractDecorator', 'interfaceComponent'],
  build,
  validate,
};
