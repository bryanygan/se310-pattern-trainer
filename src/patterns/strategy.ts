import type { Diagram, PatternInstance } from '../model/answer';
import { childrenOf, classById, dependsOn, partsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractOps, abstractSig, callText, concrete, isAbstractType, lowerFirst, nameOf, newInstance, parentKind, pickN, withRole } from './util';

interface StrategyHierarchy {
  base: string;
  /** The single algorithm, e.g. '+planRoute(start: Location, end: Location): Route'. */
  algorithm: string;
  /** Context method that delegates to the algorithm. */
  contextOp: string;
  concretes: string[];
}

export interface StrategyTheme extends Theme {
  context: string;
  contextAttrs: string[];
  client: string;
  hierarchies: StrategyHierarchy[];
}

const T = (t: StrategyTheme) => t;

const themes: StrategyTheme[] = [
  T({ id: 'canonical', domains: [], context: 'Context', contextAttrs: [], client: 'Client', hierarchies: [
    { base: 'Strategy', algorithm: '+doSomething(input: Data): Result', contextOp: '+doSomething(input: Data): Result', concretes: ['ConcreteStrategyA', 'ConcreteStrategyB'] }] }),
  T({ id: 's-route', domains: ['vehicles', 'maze'], context: 'NavigationSystem', contextAttrs: ['-currentLocation: Location'], client: 'TripPlanner', hierarchies: [
    { base: 'RoutePlanner', algorithm: '+planRoute(start: Location, end: Location): Route', contextOp: '+navigate(start: Location, end: Location): Route', concretes: ['FastestRoutePlanner', 'ScenicRoutePlanner', 'EcoRoutePlanner', 'TollFreeRoutePlanner'] },
    { base: 'FuelCostEstimator', algorithm: '+estimateCost(route: Route): double', contextOp: '+tripCost(route: Route): double', concretes: ['GasCostEstimator', 'ElectricCostEstimator', 'HybridCostEstimator'] },
    { base: 'EtaCalculator', algorithm: '+eta(route: Route): int', contextOp: '+arrivalTime(route: Route): int', concretes: ['TrafficAwareEta', 'HistoricalEta', 'SpeedLimitEta'] }] }),
  T({ id: 's-tax', domains: ['shopping', 'restaurant'], context: 'SalesOrder', contextAttrs: ['-subtotal: double', '-items: List<LineItem>'], client: 'CheckoutController', hierarchies: [
    { base: 'TaxCalculator', algorithm: '+calcTax(amount: double): double', contextOp: '+computeTax(): double', concretes: ['USTaxCalculator', 'CanadaTaxCalculator', 'EUVatCalculator', 'TaxExemptCalculator'] },
    { base: 'ShippingCalculator', algorithm: '+calcShipping(weight: double): double', contextOp: '+computeShipping(): double', concretes: ['GroundShipping', 'AirShipping', 'StorePickup'] },
    { base: 'TipPolicy', algorithm: '+suggestTip(total: double): double', contextOp: '+tipSuggestion(): double', concretes: ['StandardTip', 'GroupTip', 'NoTip'] }] }),
  T({ id: 's-payment', domains: ['coffee', 'shopping'], context: 'CoffeeOrder', contextAttrs: ['-total: double', '-customerName: String'], client: 'RegisterApp', hierarchies: [
    { base: 'PaymentMethod', algorithm: '+pay(amount: double): boolean', contextOp: '+checkout(): boolean', concretes: ['CreditCardPayment', 'MobileWalletPayment', 'GiftCardPayment', 'CashPayment'] },
    { base: 'DiscountPolicy', algorithm: '+applyDiscount(total: double): double', contextOp: '+discountedTotal(): double', concretes: ['LoyaltyDiscount', 'HappyHourDiscount', 'StudentDiscount'] }] }),
  T({ id: 's-text', domains: ['documents', 'publishing'], context: 'ParagraphProcessor', contextAttrs: ['-paragraph: String'], client: 'ProcessorApp', hierarchies: [
    { base: 'TextFormatter', algorithm: '+format(text: String): String', contextOp: '+formatParagraph(): String', concretes: ['UpperCaseFormatter', 'LowerCaseFormatter', 'UnchangedFormatter', 'TitleCaseFormatter'] },
    { base: 'OutputWriter', algorithm: '+write(text: String): void', contextOp: '+output(): void', concretes: ['ConsoleWriter', 'PdfWriter', 'AudioWriter'] }] }),
  T({ id: 's-grading', domains: ['survey'], context: 'TestGrader', contextAttrs: ['-answerKey: List<Response>'], client: 'GradingConsole', hierarchies: [
    { base: 'ScoringStrategy', algorithm: '+score(answers: List<Response>): double', contextOp: '+grade(answers: List<Response>): double', concretes: ['StrictScoring', 'PartialCreditScoring', 'CurvedScoring'] },
    { base: 'QuestionOrdering', algorithm: '+order(questions: List<Question>): List<Question>', contextOp: '+arrange(questions: List<Question>): List<Question>', concretes: ['RandomOrdering', 'DifficultyOrdering', 'OriginalOrdering'] }] }),
  T({ id: 's-monster', domains: ['maze'], context: 'Monster', contextAttrs: ['-health: int', '-position: Location'], client: 'MazeGame', hierarchies: [
    { base: 'MovementStrategy', algorithm: '+nextMove(maze: Maze): Location', contextOp: '+takeTurn(maze: Maze): void', concretes: ['ChaseMovement', 'WanderMovement', 'PatrolMovement'] },
    { base: 'AttackStrategy', algorithm: '+attack(target: Player): int', contextOp: '+engage(target: Player): int', concretes: ['MeleeAttack', 'RangedAttack', 'SpellAttack'] }] }),
  T({ id: 's-climate', domains: ['smarthome', 'weather'], context: 'ClimateController', contextAttrs: ['-targetTemp: double'], client: 'HomeHub', hierarchies: [
    { base: 'HeatingStrategy', algorithm: '+adjust(current: double, target: double): double', contextOp: '+regulate(current: double): double', concretes: ['EcoHeating', 'ComfortHeating', 'VacationHeating'] },
    { base: 'ForecastModel', algorithm: '+predict(history: List<Reading>): Forecast', contextOp: '+planAhead(history: List<Reading>): Forecast', concretes: ['LinearForecast', 'MovingAverageForecast', 'SeasonalForecast'] }] }),
  T({ id: 's-brew', domains: ['coffee', 'restaurant'], context: 'BrewStation', contextAttrs: ['-waterTemp: int'], client: 'BaristaTerminal', hierarchies: [
    { base: 'BrewMethod', algorithm: '+brew(grams: int): Beverage', contextOp: '+makeDrink(grams: int): Beverage', concretes: ['DripBrew', 'EspressoBrew', 'FrenchPressBrew', 'ColdBrew'] },
    { base: 'PricingStrategy', algorithm: '+price(size: String): double', contextOp: '+quote(size: String): double', concretes: ['StandardPricing', 'HappyHourPricing', 'MemberPricing'] }] }),
  T({ id: 's-layout', domains: ['publishing', 'documents'], context: 'PageComposer', contextAttrs: ['-pageWidth: int'], client: 'LayoutEditor', hierarchies: [
    { base: 'LineBreaker', algorithm: '+breakLines(text: String, width: int): List<String>', contextOp: '+compose(text: String): List<String>', concretes: ['GreedyLineBreaker', 'KnuthPlassLineBreaker', 'FixedWidthLineBreaker'] },
    { base: 'Hyphenator', algorithm: '+hyphenate(word: String): String', contextOp: '+prepareWord(word: String): String', concretes: ['EnglishHyphenator', 'GermanHyphenator', 'NoHyphenator'] }] }),
  T({ id: 's-alerts', domains: ['weather', 'smarthome'], context: 'StormAlertService', contextAttrs: ['-region: String'], client: 'AlertDashboard', hierarchies: [
    { base: 'SeverityRater', algorithm: '+rate(reading: Reading): int', contextOp: '+assess(reading: Reading): int', concretes: ['WindSeverityRater', 'RainfallSeverityRater', 'LightningSeverityRater'] },
    { base: 'AlertChannel', algorithm: '+deliver(message: String): boolean', contextOp: '+broadcast(message: String): boolean', concretes: ['SmsAlertChannel', 'SirenAlertChannel', 'PushAlertChannel'] }] }),
];

function build(b: DiagramBuilder, theme: StrategyTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Strategy', variant, theme.id);
  const hiers = variant === 'multiHierarchy' ? pickN(rng, theme.hierarchies, 2, 3) : [rng.pick(theme.hierarchies)];
  const ctorParams = hiers.map((h) => `${lowerFirst(h.base)}: ${h.base}`).join(', ');
  const ctx = b.addClass(theme.context, 'class', [...theme.contextAttrs], [`+${theme.context}(${ctorParams})`]);
  inst.roles[ctx] = 'Context';
  for (const h of hiers) {
    const field = lowerFirst(h.base);
    const pk = parentKind(rng);
    const base = b.addClass(h.base, pk.kind, [], [pk.kind === 'interface' ? concrete(h.algorithm) : abstractSig(h.algorithm)]);
    inst.roles[base] = 'Strategy';
    b.addMembers(ctx, [`-${field}: ${h.base}`], [`+set${h.base}(${field}: ${h.base}): void`, h.contextOp]);
    b.relate('aggregation', ctx, base, { toMult: '1' });
    for (const cName of pickN(rng, h.concretes, 2, 4)) {
      const c = b.addClass(cName, 'class', [], [concrete(h.algorithm)]);
      b.relate(pk.rel, c, base);
      inst.roles[c] = 'Concrete Strategy';
    }
    if (rng.chance(0.7)) {
      b.note(`${nameOf(h.contextOp)}(...) {\n  return ${field}.${callText(h.algorithm)}\n}`, ctx);
    }
  }
  const ports: BuildResult['ports'] = { Context: ctx };
  if (rng.chance(0.6)) {
    const cl = b.addClass(theme.client, 'class', [`-${lowerFirst(theme.context)}: ${theme.context}`], ['+run(): void']);
    b.relate('dependency', cl, ctx);
    inst.roles[cl] = 'Client';
    ports.Client = cl;
  }
  return { instance: inst, ports };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const ctxs = withRole(inst, 'Context');
  const strategies = withRole(inst, 'Strategy');
  const concretes = withRole(inst, 'Concrete Strategy');
  r.check(ctxs.length === 1, 'Strategy needs exactly one Context');
  r.check(strategies.length >= 1, 'Strategy needs an abstract Strategy');
  const ctx = ctxs[0];
  for (const s of strategies) {
    const name = classById(d, s)?.name ?? s;
    r.check(isAbstractType(d, s), `${name} (Strategy) must be abstract or an interface`);
    r.check(!!ctx && partsOf(d, ctx).includes(s), `the Context must aggregate the Strategy ${name}`);
    r.check(abstractOps(d, s).length === 1, `${name} must define a single algorithm so it can vary independently`);
    const kids = childrenOf(d, s).filter((c) => concretes.includes(c));
    r.check(kids.length >= 2, `${name} needs at least 2 Concrete Strategies`);
    const algo = abstractOps(d, s)[0]?.name;
    for (const k of kids) {
      r.check(!!classById(d, k)?.methods.some((m) => m.name === algo), `${classById(d, k)?.name} must implement ${algo}()`);
    }
  }
  for (const c of concretes) {
    r.check(strategies.some((s) => childrenOf(d, s).includes(c)), `${classById(d, c)?.name} must derive from a Strategy`);
  }
  for (const cl of withRole(inst, 'Client')) r.check(!!ctx && dependsOn(d, cl).includes(ctx), 'the Client must use the Context');
  return r.list;
}

export const strategy: PatternTemplate<StrategyTheme> = {
  name: 'Strategy',
  variants: ['single', 'multiHierarchy'],
  themes,
  variantsFor: (t) => (t.hierarchies.length >= 2 ? ['single', 'multiHierarchy'] : ['single']),
  build,
  validate,
};
