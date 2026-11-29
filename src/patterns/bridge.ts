import type { Diagram, PatternInstance } from '../model/answer';
import { childrenOf, classById, dependsOn, descendants, linked, partsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractOps, abstractSig, callText, concrete, isAbstractType, lowerFirst, nameOf, newInstance, parentKind, pickN, withRole } from './util';

export interface BridgeTheme extends Theme {
  abstraction: string;
  /** Operations of the abstraction; refined abstractions override them. */
  ops: string[];
  refined: string[];
  implementor: string;
  /** Primitive operations every concrete implementor must provide. */
  implOps: string[];
  concreteImpls: string[];
  client: string;
}

const T = (t: BridgeTheme) => t;

const themes: BridgeTheme[] = [
  T({ id: 'canonical', domains: [], abstraction: 'Abstraction', ops: ['+operation(): void'], refined: ['RefinedAbstraction1', 'RefinedAbstraction2'],
    implementor: 'Implementor', implOps: ['+operationImpl1(): void', '+operationImpl2(): void'], concreteImpls: ['ConcreteImplementor1', 'ConcreteImplementor2'], client: 'Client' }),
  T({ id: 'b-msg', domains: ['vehicles', 'smarthome'], abstraction: 'Message', ops: ['+send(recipient: String): boolean', '+receive(): String'],
    refined: ['TextMessage', 'EmailMessage', 'AlertMessage'], implementor: 'MessageProtocol', implOps: ['+transmit(payload: String): boolean', '+retrieve(): String'],
    concreteImpls: ['SmtpProtocol', 'PopProtocol', 'ImapProtocol', 'SmsProtocol', 'MmsProtocol'], client: 'TelematicsUnit' }),
  T({ id: 'b-shape', domains: ['documents', 'maze'], abstraction: 'Shape', ops: ['+draw(): void', '+resize(factor: double): void'],
    refined: ['Circle', 'Rectangle', 'Triangle'], implementor: 'DrawingAPI', implOps: ['+drawLine(x1: int, y1: int, x2: int, y2: int): void', '+drawArc(x: int, y: int, radius: int): void'],
    concreteImpls: ['VectorDrawingAPI', 'RasterDrawingAPI', 'PlotterDrawingAPI'], client: 'DrawingCanvas' }),
  T({ id: 'b-pub', domains: ['publishing'], abstraction: 'Publication', ops: ['+read(): void', '+turnPage(): void'],
    refined: ['Book', 'EBook', 'Newspaper', 'Magazine'], implementor: 'PublicationMedium', implOps: ['+nextPage(): void', '+previousPage(): void', '+open(): void', '+close(): void'],
    concreteImpls: ['PaperMedium', 'ElectronicMedium', 'AudioMedium'], client: 'ReaderApp' }),
  T({ id: 'b-doc', domains: ['documents', 'survey'], abstraction: 'PrintableDocument', ops: ['+print(): void', '+preview(): String'],
    refined: ['PdfDocument', 'WordDocument', 'SpreadsheetDocument'], implementor: 'PrinterDriver', implOps: ['+prepareContent(data: String): void', '+printContent(): boolean'],
    concreteImpls: ['InkjetDriver', 'LaserDriver', 'DotMatrixDriver'], client: 'PrintQueue' }),
  T({ id: 'b-remote', domains: ['smarthome'], abstraction: 'RemoteControl', ops: ['+togglePower(): void', '+volumeUp(): void', '+channelUp(): void'],
    refined: ['BasicRemote', 'AdvancedRemote', 'VoiceRemote'], implementor: 'MediaDevice', implOps: ['+isEnabled(): boolean', '+enable(): void', '+disable(): void', '+setVolume(level: int): void', '+setChannel(channel: int): void'],
    concreteImpls: ['Television', 'Radio', 'SmartSpeaker'], client: 'LivingRoom' }),
  T({ id: 'b-display', domains: ['weather'], abstraction: 'WeatherView', ops: ['+show(reading: Reading): void', '+refresh(): void'],
    refined: ['CurrentConditionsView', 'WeeklyForecastView', 'StatisticsView'], implementor: 'RenderEngine', implOps: ['+renderText(text: String): void', '+renderChart(values: List<Double>): void'],
    concreteImpls: ['LcdRenderer', 'WebRenderer', 'ConsoleRenderer'], client: 'WeatherKiosk' }),
  T({ id: 'b-order', domains: ['restaurant', 'coffee', 'shopping'], abstraction: 'Order', ops: ['+place(): boolean', '+cancel(): void'],
    refined: ['DineInOrder', 'TakeoutOrder', 'DeliveryOrder'], implementor: 'PaymentGateway', implOps: ['+authorize(amount: double): String', '+capture(authCode: String): boolean', '+voidAuth(authCode: String): void'],
    concreteImpls: ['CardTerminalGateway', 'MobileWalletGateway', 'CashDrawerGateway'], client: 'OrderCounter' }),
  T({ id: 'b-vehicle', domains: ['vehicles'], abstraction: 'TransportService', ops: ['+dispatch(destination: Location): boolean', '+estimate(destination: Location): double'],
    refined: ['RideShareService', 'CargoService', 'ShuttleService'], implementor: 'FleetProvider', implOps: ['+reserveVehicle(): int', '+releaseVehicle(id: int): void', '+distanceTo(destination: Location): double'],
    concreteImpls: ['ElectricFleet', 'GasFleet', 'AutonomousFleet'], client: 'DispatchCenter' }),
  T({ id: 'b-question', domains: ['survey'], abstraction: 'Question', ops: ['+display(): void', '+collectResponse(): Response'],
    refined: ['TrueFalseQuestion', 'MultipleChoiceQuestion', 'EssayQuestion'], implementor: 'QuestionIO', implOps: ['+showText(text: String): void', '+readInput(): String'],
    concreteImpls: ['ConsoleIO', 'AudioIO', 'FileIO'], client: 'SurveyRunner' }),
  T({ id: 'b-coffee', domains: ['coffee', 'restaurant'], abstraction: 'DrinkOrder', ops: ['+prepare(): Beverage', '+describe(): String'],
    refined: ['LatteOrder', 'MochaOrder', 'TeaOrder'], implementor: 'BrewingMachine', implOps: ['+heatWater(temp: int): void', '+dispense(ml: int): void', '+steamMilk(): void'],
    concreteImpls: ['ManualMachine', 'AutomaticMachine', 'CapsuleMachine'], client: 'CafeCounter' }),
];

function build(b: DiagramBuilder, theme: BridgeTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Bridge', variant, theme.id);
  const field = 'impl';
  const abs = b.addClass(theme.abstraction, 'abstract', [`#${field}: ${theme.implementor}`],
    [`+${theme.abstraction}(${field}: ${theme.implementor})`, ...theme.ops.map(abstractSig)]);
  inst.roles[abs] = 'Abstraction';
  const ipk = parentKind(rng, 0.5);
  const impl = b.addClass(theme.implementor, ipk.kind, [], theme.implOps.map((o) => (ipk.kind === 'interface' ? concrete(o) : abstractSig(o))));
  inst.roles[impl] = 'Implementor';
  b.relate('aggregation', abs, impl, { toMult: '1' });
  const refined = pickN(rng, theme.refined, 2, 3);
  for (const [i, rn] of refined.entries()) {
    const c = b.addClass(rn, 'class', [], theme.ops.map(concrete));
    b.relate('generalization', c, abs);
    inst.roles[c] = 'Refined Abstraction';
    if (i === 0 && rng.chance(0.7)) {
      b.note(`${nameOf(theme.ops[0])}() {\n  ${field}.${callText(theme.implOps[0])}\n}`, c);
    }
  }
  for (const cn of pickN(rng, theme.concreteImpls, 2, 3)) {
    const c = b.addClass(cn, 'class', [], theme.implOps.map(concrete));
    b.relate(ipk.rel, c, impl);
    inst.roles[c] = 'Concrete Implementor';
  }
  const ports: BuildResult['ports'] = {};
  if (variant === 'withClient') {
    const cl = b.addClass(theme.client, 'class', [`-${lowerFirst(theme.abstraction)}: ${theme.abstraction}`], ['+run(): void']);
    b.relate('dependency', cl, abs);
    inst.roles[cl] = 'Client';
    ports.Client = cl;
  }
  return { instance: inst, ports };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const abss = withRole(inst, 'Abstraction');
  const impls = withRole(inst, 'Implementor');
  const refined = withRole(inst, 'Refined Abstraction');
  const cimpls = withRole(inst, 'Concrete Implementor');
  r.check(abss.length === 1, 'Bridge needs exactly one Abstraction');
  r.check(impls.length === 1, 'Bridge needs exactly one Implementor');
  const [abs, impl] = [abss[0], impls[0]];
  if (!abs || !impl) return r.list;
  r.check(partsOf(d, abs).includes(impl), 'the Abstraction must aggregate (contain) the Implementor');
  r.check(isAbstractType(d, impl), 'the Implementor must be abstract or an interface');
  const absKids = childrenOf(d, abs).filter((c) => refined.includes(c));
  r.check(absKids.length >= 2, 'Bridge needs at least 2 Refined Abstractions');
  const implKids = childrenOf(d, impl).filter((c) => cimpls.includes(c));
  r.check(implKids.length >= 2, 'Bridge needs at least 2 Concrete Implementors');
  const needed = abstractOps(d, impl).map((m) => m.name);
  r.check(needed.length >= 1, 'the Implementor must declare the primitive operations');
  for (const k of cimpls) {
    const have = classById(d, k)?.methods.map((m) => m.name) ?? [];
    const missing = needed.filter((n) => !have.includes(n));
    r.check(missing.length === 0, `${classById(d, k)?.name} must implement all of the Implementor's operations (missing ${missing.join(', ')})`);
    r.check(childrenOf(d, impl).includes(k), `${classById(d, k)?.name} must derive from the Implementor`);
  }
  const abstractionSide = [abs, ...descendants(d, abs)];
  for (const k of [impl, ...cimpls]) {
    r.check(!abstractionSide.some((a) => linked(d, k, a) && !partsOf(d, a).includes(k)),
      `${classById(d, k)?.name} must not reference the abstraction side`);
  }
  for (const cl of withRole(inst, 'Client')) r.check(dependsOn(d, cl).some((x) => abstractionSide.includes(x)), 'the Client must use the Abstraction');
  return r.list;
}

export const bridge: PatternTemplate<BridgeTheme> = {
  name: 'Bridge',
  variants: ['withClient', 'noClient'],
  themes,
  variantsFor: () => ['withClient', 'noClient'],
  build,
  validate,
};
