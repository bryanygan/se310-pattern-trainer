import type { Diagram, PatternInstance } from '../model/answer';
import { ancestors, classById, dependsOn, descendants, parentsOf, partsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractOps, abstractSig, callText, concrete, isAbstractType, lowerFirst, nameOf, newInstance, parentKind, pickN, withRole } from './util';

interface AdapteeSpec {
  /** Third-party class you cannot change. */
  name: string;
  /** Its incompatible methods, index-aligned with the target's ops. */
  ops: string[];
  adapter: string;
}

interface AdapteeFamily {
  base: string;
  ops: string[];
  concretes: string[];
  adapter: string;
}

export interface AdapterTheme extends Theme {
  client: string;
  target: string;
  targetOps: string[];
  /** A class you wrote that already implements the Target (shows the hierarchy the adaptee joins). */
  native?: string;
  adaptees: AdapteeSpec[];
  family?: AdapteeFamily;
}

const T = (t: AdapterTheme) => t;

const themes: AdapterTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', target: 'Target', targetOps: ['+request(): void'],
    adaptees: [{ name: 'Adaptee', ops: ['+specificRequest(): void'], adapter: 'Adapter' }] }),
  T({ id: 'a-pay', domains: ['shopping', 'coffee', 'restaurant'], client: 'CheckoutService', target: 'PaymentProcessor',
    targetOps: ['+processPayment(amount: double): boolean', '+refundPayment(amount: double): boolean'], native: 'StoreCreditProcessor',
    adaptees: [
      { name: 'StripeAPI', ops: ['+charge(cents: int): String', '+reverseCharge(chargeId: String): void'], adapter: 'StripeAdapter' },
      { name: 'PayPalSDK', ops: ['+sendPayment(dollars: double, currency: String): boolean', '+issueRefund(transactionId: String): boolean'], adapter: 'PayPalAdapter' },
      { name: 'BankTransferService', ops: ['+initiateTransfer(account: String, amount: BigDecimal): int', '+reverseTransfer(transferId: int): void'], adapter: 'BankTransferAdapter' }],
    family: { base: 'LegacyCardTerminal', ops: ['+swipeCard(track: String, cents: long): int', '+voidSwipe(receiptNo: int): void'], concretes: ['VerifoneTerminal', 'IngenicoTerminal'], adapter: 'CardTerminalAdapter' } }),
  T({ id: 'a-spell', domains: ['documents', 'publishing'], client: 'EmailEditor', target: 'SpellChecker',
    targetOps: ['+checkWord(word: String): boolean', '+checkParagraph(paragraph: String): boolean'], native: 'EnglishSpellChecker',
    adaptees: [
      { name: 'HutteseSpellLibrary', ops: ['+verifySingle(chars: List<Character>): boolean', '+verifyBlock(lines: List<List<Character>>): boolean'], adapter: 'HutteseSpellAdapter' },
      { name: 'KlingonDictionary', ops: ['+lookup(token: String): int', '+scanText(text: String): int[]'], adapter: 'KlingonSpellAdapter' }] }),
  T({ id: 'a-character', domains: ['maze'], client: 'MazeGame', target: 'GameCharacter',
    targetOps: ['+move(dx: int, dy: int): void', '+speak(): String'], native: 'Knight',
    adaptees: [
      { name: 'ThirdPartyDragon', ops: ['+fly(altitude: int, heading: double): void', '+roar(): void'], adapter: 'DragonAdapter' },
      { name: 'LegacyRobot', ops: ['+rollForward(steps: int): void', '+beep(times: int): String'], adapter: 'RobotAdapter' }] }),
  T({ id: 'a-sensor', domains: ['weather', 'smarthome'], client: 'StationMonitor', target: 'TemperatureSensor',
    targetOps: ['+readCelsius(): double', '+calibrate(offset: double): void'], native: 'DigitalThermometer',
    adaptees: [
      { name: 'AcmeFahrenheitProbe', ops: ['+getTempF(): float', '+trim(delta: float): void'], adapter: 'FahrenheitProbeAdapter' },
      { name: 'ZigbeeClimateModule', ops: ['+queryRegister(register: int): int', '+writeRegister(register: int, value: int): void'], adapter: 'ZigbeeSensorAdapter' }],
    family: { base: 'AnalogProbe', ops: ['+voltage(): double', '+setGain(gain: double): void'], concretes: ['ThermistorProbe', 'ThermocoupleProbe'], adapter: 'AnalogProbeAdapter' } }),
  T({ id: 'a-nav', domains: ['vehicles'], client: 'DashboardDisplay', target: 'NavigationProvider',
    targetOps: ['+getRoute(from: Location, to: Location): Route', '+trafficDelay(route: Route): int'], native: 'OfflineNavigator',
    adaptees: [
      { name: 'GoogleMapsClient', ops: ['+directions(origin: String, destination: String): String', '+congestion(polyline: String): double'], adapter: 'GoogleMapsAdapter' },
      { name: 'OpenStreetMapLib', ops: ['+computePath(lat1: double, lon1: double, lat2: double, lon2: double): double[]', '+speedFactor(wayId: long): float'], adapter: 'OpenStreetMapAdapter' }] }),
  T({ id: 'a-import', domains: ['survey', 'documents'], client: 'SurveyBuilder', target: 'QuestionImporter',
    targetOps: ['+importQuestions(path: String): List<Question>', '+supportsFormat(ext: String): boolean'], native: 'CsvQuestionImporter',
    adaptees: [
      { name: 'QualtricsExporter', ops: ['+exportSurvey(surveyId: int): String', '+formats(): String[]'], adapter: 'QualtricsAdapter' },
      { name: 'GoogleFormsApi', ops: ['+fetchForm(formUrl: String): Map<String, String>', '+mimeTypes(): List<String>'], adapter: 'GoogleFormsAdapter' }] }),
  T({ id: 'a-light', domains: ['smarthome'], client: 'SceneController', target: 'SmartLight',
    targetOps: ['+turnOn(): void', '+setBrightness(percent: int): void'], native: 'HomeLedBulb',
    adaptees: [
      { name: 'HueBridgeApi', ops: ['+putState(lightId: int, json: String): int', '+putBrightness(lightId: int, level: byte): int'], adapter: 'HueLightAdapter' },
      { name: 'X10Module', ops: ['+sendCode(house: char, unit: int, cmd: int): void', '+dim(steps: int): void'], adapter: 'X10LightAdapter' }] }),
  T({ id: 'a-pos', domains: ['restaurant', 'coffee'], client: 'KitchenDisplay', target: 'OrderSource',
    targetOps: ['+nextOrder(): Order', '+acknowledge(orderId: int): void'], native: 'InHouseTablet',
    adaptees: [
      { name: 'UberEatsFeed', ops: ['+pollTickets(sinceEpoch: long): List<String>', '+confirmTicket(ticketUuid: String): boolean'], adapter: 'UberEatsAdapter' },
      { name: 'DoorDashWebhook', ops: ['+popPayload(): byte[]', '+ackPayload(seq: long): void'], adapter: 'DoorDashAdapter' }] }),
  T({ id: 'a-print', domains: ['publishing', 'documents'], client: 'PublishingPipeline', target: 'PageRenderer',
    targetOps: ['+renderPage(page: Page): byte[]', '+pageCount(doc: Document): int'], native: 'HtmlPageRenderer',
    adaptees: [
      { name: 'ITextLibrary', ops: ['+addParagraph(text: String, font: Font): void', '+numberOfPages(): int'], adapter: 'ITextRendererAdapter' },
      { name: 'PostScriptEngine', ops: ['+emitOps(ops: List<String>): String', '+countSheets(file: String): long'], adapter: 'PostScriptAdapter' }] }),
  T({ id: 'a-weather', domains: ['weather'], client: 'ForecastAggregator', target: 'WeatherFeed',
    targetOps: ['+currentConditions(city: String): Reading', '+hourly(city: String): List<Reading>'], native: 'LocalStationFeed',
    adaptees: [
      { name: 'NoaaXmlService', ops: ['+getObservationXml(stationId: String): String', '+getGridpoint(lat: double, lon: double): String'], adapter: 'NoaaFeedAdapter' },
      { name: 'OpenWeatherClient', ops: ['+weatherJson(q: String, units: String): String', '+forecastJson(q: String, cnt: int): String'], adapter: 'OpenWeatherAdapter' }] }),
];

function build(b: DiagramBuilder, theme: AdapterTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Adapter', variant, theme.id);
  const pk = parentKind(rng, 0.6);
  const target = b.addClass(theme.target, pk.kind, [], theme.targetOps.map((o) => (pk.kind === 'interface' ? concrete(o) : abstractSig(o))));
  inst.roles[target] = 'Target';
  if (theme.native && rng.chance(0.6)) {
    const n = b.addClass(theme.native, 'class', [], theme.targetOps.map(concrete));
    b.relate(pk.rel, n, target);
  }
  const addAdapter = (adapterName: string, adapteeName: string, adapteeId: string, adapteeOps: string[]) => {
    const field = lowerFirst(adapteeName);
    const a = b.addClass(adapterName, 'class', [`-${field}: ${adapteeName}`],
      [`+${adapterName}(${field}: ${adapteeName})`, ...theme.targetOps.map(concrete)]);
    b.relate(pk.rel, a, target);
    b.relate('aggregation', a, adapteeId, { toMult: '1' });
    inst.roles[a] = 'Adapter';
    if (rng.chance(0.7)) b.note(`${nameOf(theme.targetOps[0])}(...) {\n  ${field}.${callText(adapteeOps[0])}\n}`, a);
  };
  if (variant === 'adapteeHierarchy' && theme.family) {
    const f = theme.family;
    const base = b.addClass(f.base, 'abstract', [], f.ops.map(abstractSig));
    inst.roles[base] = 'Adaptee';
    for (const cn of f.concretes) {
      const c = b.addClass(cn, 'class', [], f.ops.map(concrete));
      b.relate('generalization', c, base);
      inst.roles[c] = 'Adaptee';
    }
    addAdapter(f.adapter, f.base, base, f.ops);
  } else {
    const chosen = variant === 'multiAdapters' ? pickN(rng, theme.adaptees, 2, 3) : [rng.pick(theme.adaptees)];
    for (const ad of chosen) {
      const ae = b.addClass(ad.name, 'class', [], ad.ops);
      inst.roles[ae] = 'Adaptee';
      addAdapter(ad.adapter, ad.name, ae, ad.ops);
    }
  }
  const ports: BuildResult['ports'] = {};
  if (rng.chance(0.75)) {
    const cl = b.addClass(theme.client, 'class', [`-${lowerFirst(theme.target)}: ${theme.target}`], ['+run(): void']);
    b.relate('dependency', cl, target);
    inst.roles[cl] = 'Client';
    ports.Client = cl;
  }
  return { instance: inst, ports };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const targets = withRole(inst, 'Target');
  const adapters = withRole(inst, 'Adapter');
  const adaptees = withRole(inst, 'Adaptee');
  r.check(targets.length === 1, 'Adapter needs exactly one Target');
  r.check(adapters.length >= 1, 'Adapter needs an Adapter class');
  r.check(adaptees.length >= 1, 'Adapter needs an Adaptee');
  const target = targets[0];
  if (!target) return r.list;
  r.check(isAbstractType(d, target), 'the Target must be an interface or abstract class');
  const targetHier = [target, ...descendants(d, target), ...ancestors(d, target)];
  const targetOps = abstractOps(d, target).map((m) => m.name);
  for (const a of adapters) {
    const name = classById(d, a)?.name;
    r.check(parentsOf(d, a).includes(target), `${name} must implement/extend the Target`);
    r.check(partsOf(d, a).some((x) => adaptees.includes(x)), `${name} must aggregate the Adaptee it wraps`);
  }
  for (const ae of adaptees) {
    const name = classById(d, ae)?.name;
    r.check(!targetHier.includes(ae) && !ancestors(d, ae).some((x) => targetHier.includes(x)),
      `Adaptee must not be in the Target hierarchy (${name} is your own code, not an incompatible class)`);
    const own = classById(d, ae)?.methods.map((m) => m.name) ?? [];
    r.check(!targetOps.some((op) => own.includes(op)), `${name} already has the Target's interface — nothing to adapt`);
  }
  for (const ae of adaptees) {
    const wrapped = adapters.some((a) => partsOf(d, a).includes(ae));
    const viaParent = ancestors(d, ae).some((p) => adapters.some((a) => partsOf(d, a).includes(p)));
    r.check(wrapped || viaParent, `${classById(d, ae)?.name} must be wrapped by an Adapter`);
  }
  for (const cl of withRole(inst, 'Client')) r.check(dependsOn(d, cl).includes(target), 'the Client must depend on the Target');
  return r.list;
}

export const adapter: PatternTemplate<AdapterTheme> = {
  name: 'Adapter',
  variants: ['single', 'multiAdapters', 'adapteeHierarchy'],
  themes,
  variantsFor: (t) => [
    'single',
    ...(t.adaptees.length >= 2 ? ['multiAdapters'] : []),
    ...(t.family ? ['adapteeHierarchy'] : []),
  ],
  build,
  validate,
};
