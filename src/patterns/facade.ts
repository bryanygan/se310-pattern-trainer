import type { Diagram, PatternInstance } from '../model/answer';
import { classById, dependsOn, linked, methodsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, callText, lowerFirst, newInstance, pickN, withRole } from './util';

interface Subsystem { name: string; attrs?: string[]; methods: string[] }

export interface FacadeTheme extends Theme {
  client: string;
  facade: string;
  /** High-level, simplified operations. */
  ops: string[];
  subsystems: Subsystem[];
  packageName: string;
}

const T = (t: FacadeTheme) => t;

const themes: FacadeTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', facade: 'Facade', ops: ['+simplifiedMethod1(): void', '+simplifiedMethod2(): void'], packageName: 'Complex System',
    subsystems: [
      { name: 'SubSystemA', attrs: ['#attribute: type'], methods: ['+methodA(arg: type): type'] },
      { name: 'SubSystemB', attrs: ['#attribute: type'], methods: ['+methodB(arg: type): type'] },
      { name: 'SubSystemC', attrs: ['#attribute: type'], methods: ['+methodC(arg: type): type'] },
      { name: 'SubSystemD', attrs: ['#attribute: type'], methods: ['+methodD(arg: type): type'] }] }),
  T({ id: 'f-computer', domains: ['smarthome', 'documents'], client: 'ComputerUser', facade: 'ComputerFacade', ops: ['+startComputer(): void', '+shutDown(): void'], packageName: 'Computer Hardware',
    subsystems: [
      { name: 'BIOS', methods: ['+powerOnSelfTest(): boolean', '+loadBootSector(): void', '+readSettings(): Map<String, String>'] },
      { name: 'CPU', methods: ['+freeze(): void', '+jump(address: long): void', '+execute(): void'] },
      { name: 'Memory', methods: ['+load(position: long, data: byte[]): void', '+clear(): void'] },
      { name: 'HardDrive', methods: ['+read(lba: long, size: int): byte[]', '+spinDown(): void'] },
      { name: 'OperatingSystem', methods: ['+boot(): void', '+closeApplications(): int', '+powerOff(): void'] }] }),
  T({ id: 'f-theater', domains: ['smarthome'], client: 'MovieNight', facade: 'HomeTheaterFacade', ops: ['+watchMovie(title: String): void', '+endMovie(): void'], packageName: 'Home Theater',
    subsystems: [
      { name: 'Amplifier', attrs: ['-volume: int'], methods: ['+on(): void', '+setSurroundSound(): void', '+setVolume(level: int): void', '+off(): void'] },
      { name: 'StreamingPlayer', methods: ['+on(): void', '+play(title: String): void', '+stop(): void'] },
      { name: 'Projector', methods: ['+on(): void', '+wideScreenMode(): void', '+off(): void'] },
      { name: 'ProjectionScreen', methods: ['+down(): void', '+up(): void'] },
      { name: 'TheaterLights', methods: ['+dim(level: int): void', '+on(): void'] },
      { name: 'PopcornPopper', methods: ['+on(): void', '+pop(): void', '+off(): void'] }] }),
  T({ id: 'f-game', domains: ['maze'], client: 'GameClient', facade: 'PlayerInteraction', ops: ['+interact(playerName: String): void'], packageName: 'Game Engine',
    subsystems: [
      { name: 'Pathfinder', methods: ['+findPlayer(name: String): Location', '+moveToward(target: Location): void'] },
      { name: 'DialogueEngine', methods: ['+speakTo(player: Player, line: String): void', '+listen(): String'] },
      { name: 'CombatSystem', methods: ['+attack(target: Player): int', '+defend(): void'] },
      { name: 'InventoryManager', methods: ['+addItem(item: Item): void', '+dropItem(item: Item): void', '+trade(other: Player): boolean'] },
      { name: 'SoundEngine', methods: ['+playEffect(name: String): void', '+setMusic(track: String): void'] }] }),
  T({ id: 'f-mail', domains: ['documents', 'publishing'], client: 'Grandparent', facade: 'GrandkidMailFacade', ops: ['+writeToGrandkid(name: String, text: String): void', '+readFromGrandkids(): List<String>'], packageName: 'Email System',
    subsystems: [
      { name: 'MailServer', methods: ['+send(msg: MimeMessage): boolean', '+fetch(folder: String): List<MimeMessage>', '+delete(id: String): void'] },
      { name: 'ContactBook', methods: ['+lookup(name: String): String', '+groupMembers(group: String): List<String>'] },
      { name: 'SpamFilter', methods: ['+isSpam(msg: MimeMessage): boolean', '+train(msg: MimeMessage, spam: boolean): void'] },
      { name: 'AttachmentManager', methods: ['+attach(file: String): void', '+scan(file: String): boolean'] },
      { name: 'CalendarSync', methods: ['+invite(contact: String, date: Date): void', '+sync(): void'] }] }),
  T({ id: 'f-car', domains: ['vehicles'], client: 'KeyFob', facade: 'RemoteStartFacade', ops: ['+startEngine(): boolean', '+stopEngine(): void'], packageName: 'Powertrain',
    subsystems: [
      { name: 'Ignition', methods: ['+arm(): void', '+spark(): boolean', '+disarm(): void'] },
      { name: 'FuelPump', methods: ['+prime(seconds: int): void', '+pressure(): double', '+shutOff(): void'] },
      { name: 'StarterMotor', methods: ['+crank(ms: int): boolean'] },
      { name: 'EngineControlUnit', methods: ['+runDiagnostics(): int', '+setIdle(rpm: int): void'] },
      { name: 'ClimateUnit', methods: ['+defrost(): void', '+setCabinTemp(temp: int): void'] }] }),
  T({ id: 'f-kitchen', domains: ['restaurant', 'coffee'], client: 'FrontCounter', facade: 'KitchenFacade', ops: ['+placeOrder(order: Order): int', '+closeKitchen(): void'], packageName: 'Kitchen',
    subsystems: [
      { name: 'Grill', methods: ['+heat(temp: int): void', '+cook(item: String, minutes: int): void', '+clean(): void'] },
      { name: 'Fryer', methods: ['+fill(oilLiters: int): void', '+fry(item: String): void', '+drain(): void'] },
      { name: 'TicketPrinter', methods: ['+printTicket(order: Order): int'] },
      { name: 'PantryStock', methods: ['+reserve(ingredient: String, qty: int): boolean', '+restock(): void'] },
      { name: 'Dishwasher', methods: ['+load(rack: int): void', '+run(cycle: String): void'] },
      { name: 'EspressoMachine', methods: ['+grind(grams: int): void', '+pull(shots: int): void', '+steam(): void'] }] }),
  T({ id: 'f-weather', domains: ['weather'], client: 'WeatherApp', facade: 'WeatherServiceFacade', ops: ['+dailySummary(city: String): String'], packageName: 'Weather Backend',
    subsystems: [
      { name: 'SensorNetwork', methods: ['+poll(stationId: String): List<Reading>', '+status(): String'] },
      { name: 'DataCleaner', methods: ['+removeOutliers(rs: List<Reading>): List<Reading>', '+interpolate(rs: List<Reading>): List<Reading>'] },
      { name: 'ForecastEngine', methods: ['+run(rs: List<Reading>): Forecast', '+confidence(): double'] },
      { name: 'AlertService', methods: ['+checkThresholds(f: Forecast): List<String>'] },
      { name: 'ReportFormatter', methods: ['+format(f: Forecast): String'] }] }),
  T({ id: 'f-checkout', domains: ['shopping'], client: 'WebStorefront', facade: 'OrderFacade', ops: ['+placeOrder(cartId: int): boolean'], packageName: 'Order Services',
    subsystems: [
      { name: 'InventoryService', methods: ['+inStock(sku: String, qty: int): boolean', '+reserve(sku: String, qty: int): void'] },
      { name: 'PaymentService', methods: ['+charge(account: String, amount: double): String'] },
      { name: 'ShippingService', methods: ['+createLabel(address: Address): String', '+schedulePickup(label: String): void'] },
      { name: 'NotificationService', methods: ['+emailReceipt(to: String, orderId: int): void'] },
      { name: 'FraudCheck', methods: ['+score(account: String): double'] }] }),
  T({ id: 'f-survey', domains: ['survey'], client: 'SurveyMenu', facade: 'SurveyFacade', ops: ['+takeSurvey(name: String): void', '+showResults(name: String): void'], packageName: 'Survey Engine',
    subsystems: [
      { name: 'SurveyLoader', methods: ['+load(path: String): Survey', '+listSaved(): List<String>'] },
      { name: 'QuestionRenderer', methods: ['+render(q: Question): void'] },
      { name: 'ResponseCollector', methods: ['+collect(q: Question): Response', '+validate(r: Response): boolean'] },
      { name: 'Tabulator', methods: ['+tabulate(s: Survey): Map<String, Integer>'] },
      { name: 'SurveySerializer', methods: ['+save(s: Survey, path: String): void'] }] }),
  T({ id: 'f-press', domains: ['publishing'], client: 'Author', facade: 'PrintShopFacade', ops: ['+publishBook(manuscript: String): void'], packageName: 'Print Shop',
    subsystems: [
      { name: 'Typesetter', methods: ['+typeset(text: String): List<Page>', '+setFont(font: Font): void'] },
      { name: 'Proofreader', methods: ['+proof(pages: List<Page>): List<String>'] },
      { name: 'CoverDesigner', methods: ['+designCover(title: String): Image'] },
      { name: 'PrintingPress', methods: ['+printRun(pages: List<Page>, copies: int): void', '+loadPaper(sheets: int): void'] },
      { name: 'Distributor', methods: ['+ship(isbn: String, copies: int): void'] }] }),
];

function build(b: DiagramBuilder, theme: FacadeTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Facade', variant, theme.id);
  const subs = pickN(rng, theme.subsystems, 3, 5);
  const fac = b.addClass(theme.facade, 'class', subs.map((s) => `-${lowerFirst(s.name)}: ${s.name}`), [...theme.ops]);
  inst.roles[fac] = 'Facade';
  const subIds: string[] = [];
  for (const s of subs) {
    const id = b.addClass(s.name, 'class', [...(s.attrs ?? [])], [...s.methods]);
    subIds.push(id);
    inst.roles[id] = 'Subsystem';
    b.relate(rng.chance(0.5) ? 'dependency' : 'aggregation', fac, id);
  }
  if (variant === 'packaged') b.pkg(theme.packageName, subIds);
  const calls = subs.slice(0, 3).map((s) => `  ${lowerFirst(s.name)}.${callText(s.methods[0])}`).join('\n');
  b.note(`${callText(theme.ops[0]).replace(/\(.*\)/, '()')} {\n${calls}\n}`, fac);
  const cl = b.addClass(theme.client, 'class', [`-facade: ${theme.facade}`], ['+run(): void']);
  b.relate('dependency', cl, fac);
  inst.roles[cl] = 'Client';
  return { instance: inst, ports: { Client: cl } };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const facs = withRole(inst, 'Facade');
  const subs = withRole(inst, 'Subsystem');
  r.check(facs.length === 1, 'Facade needs exactly one Facade class');
  r.check(subs.length >= 3, 'a Facade needs a subsystem: at least 3 subsystem classes');
  const fac = facs[0];
  if (!fac) return r.list;
  for (const s of subs) {
    r.check(linked(d, fac, s), `the Facade must use subsystem ${classById(d, s)?.name}`);
    r.check(!dependsOn(d, s).includes(fac), `subsystem ${classById(d, s)?.name} must not depend on the Facade`);
  }
  const subMethodCount = subs.reduce((n, s) => n + methodsOf(d, s).filter((m) => !m.isStatic).length, 0);
  const facOps = methodsOf(d, fac).filter((m) => !m.isStatic && m.name !== classById(d, fac)?.name).length;
  r.check(facOps < subMethodCount, 'the Facade must simplify: fewer, higher-level operations than the subsystem exposes');
  for (const cl of withRole(inst, 'Client')) {
    r.check(dependsOn(d, cl).includes(fac), 'the Client must use the Facade');
    r.check(!subs.some((s) => linked(d, cl, s)), 'the Client must not use subsystem classes directly');
  }
  return r.list;
}

export const facade: PatternTemplate<FacadeTheme> = {
  name: 'Facade',
  variants: ['packaged', 'loose'],
  themes,
  variantsFor: () => ['packaged', 'loose'],
  build,
  validate,
};
