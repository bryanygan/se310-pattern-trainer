import type { Diagram, PatternInstance } from '../model/answer';
import { childrenOf, classById, dependsOn, methodsOf, parentsOf, partsOf, relationsBetween, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractSig, concrete, isAbstractType, lowerFirst, newInstance, parentKind, pickN, withRole } from './util';

export interface ObserverTheme extends Theme {
  client: string;
  /** Abstract subject name (abstractSubject variant). */
  subjectBase: string;
  /** Concrete subject that holds state. */
  subject: string;
  state: string[];
  observer: string;
  /** Parameter list of update(), e.g. 'temp: double, humidity: double' (may be empty). */
  updateParams: string;
  concreteObservers: string[];
}

const T = (t: ObserverTheme) => t;

/** Method-name sets the course mentions: register/unregister, add/remove, subscribe/unsubscribe, attach/detach. */
const NAME_SETS = [
  ['registerObserver', 'unregisterObserver', 'notifyObservers'],
  ['addObserver', 'removeObserver', 'notifyObservers'],
  ['subscribe', 'unsubscribe', 'publish'],
  ['attach', 'detach', 'notifyAll'],
] as const;

const themes: ObserverTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', subjectBase: 'Subject', subject: 'ConcreteSubject', state: ['-state: int'], observer: 'Observer', updateParams: '',
    concreteObservers: ['ConcreteObserverA', 'ConcreteObserverB'] }),
  T({ id: 'ob-weather', domains: ['weather'], client: 'WeatherStation', subjectBase: 'WeatherSubject', subject: 'WeatherData', state: ['-temperature: double', '-humidity: double'],
    observer: 'DisplayElement', updateParams: 'temp: double, humidity: double', concreteObservers: ['CurrentConditionsDisplay', 'ForecastDisplay', 'HeatIndexDisplay', 'StatisticsDisplay'] }),
  T({ id: 'ob-blog', domains: ['publishing'], client: 'BloggingPlatform', subjectBase: 'Feed', subject: 'BlogFeed', state: ['-latestPost: String'],
    observer: 'Subscriber', updateParams: 'post: String', concreteObservers: ['EmailSubscriber', 'RssReader', 'PushNotifier'] }),
  T({ id: 'ob-pdf', domains: ['documents'], client: 'ProcessorApp', subjectBase: 'FileEventSource', subject: 'PdfFolderWatcher', state: ['-folder: String'],
    observer: 'FileListener', updateParams: 'path: String', concreteObservers: ['AdminEmailNotifier', 'AuditTrailWriter', 'ThumbnailGenerator'] }),
  T({ id: 'ob-stock', domains: ['shopping'], client: 'Warehouse', subjectBase: 'StockSubject', subject: 'ProductStock', state: ['-quantity: int'],
    observer: 'RestockListener', updateParams: 'sku: String, qty: int', concreteObservers: ['WishlistNotifier', 'PurchasingAgent', 'StoreDashboard'] }),
  T({ id: 'ob-orders', domains: ['restaurant', 'coffee'], client: 'Expediter', subjectBase: 'OrderSubject', subject: 'OrderBoard', state: ['-readyOrders: List<Integer>'],
    observer: 'OrderObserver', updateParams: 'orderNo: int', concreteObservers: ['CustomerPager', 'KitchenScreen', 'DeliveryDriverApp'] }),
  T({ id: 'ob-motion', domains: ['smarthome'], client: 'SecurityPanel', subjectBase: 'SensorSubject', subject: 'MotionDetector', state: ['-lastMotion: Date'],
    observer: 'SecurityListener', updateParams: 'zone: String', concreteObservers: ['AlarmSiren', 'PorchLight', 'PhoneAlert', 'CameraRecorder'] }),
  T({ id: 'ob-trip', domains: ['vehicles'], client: 'Dashboard', subjectBase: 'MileageSubject', subject: 'TripComputer', state: ['-mileage: int'],
    observer: 'MaintenanceObserver', updateParams: 'mileage: int', concreteObservers: ['OilChangeReminder', 'TireRotationReminder', 'ServiceScheduler'] }),
  T({ id: 'ob-hud', domains: ['maze'], client: 'GameScreen', subjectBase: 'StatsSubject', subject: 'HeroStats', state: ['-health: int', '-score: int'],
    observer: 'HudElement', updateParams: 'health: int, score: int', concreteObservers: ['HealthBar', 'ScoreBoard', 'AchievementTracker'] }),
  T({ id: 'ob-survey', domains: ['survey'], client: 'SurveyAdmin', subjectBase: 'ResponseSubject', subject: 'SurveyResponses', state: ['-count: int'],
    observer: 'ResultsView', updateParams: 'count: int', concreteObservers: ['LiveTallyChart', 'CompletionEmailer', 'QuotaMonitor'] }),
];

function build(b: DiagramBuilder, theme: ObserverTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Observer', variant, theme.id);
  const [reg, unreg, notify] = rng.pick(NAME_SETS);
  const updateSig = `+update(${theme.updateParams}): void`;
  const opk = parentKind(rng, 0.5);
  const obs = b.addClass(theme.observer, opk.kind, [], [opk.kind === 'interface' ? updateSig : abstractSig(updateSig)]);
  inst.roles[obs] = 'Observer';
  const subjOps = [`+${reg}(o: ${theme.observer}): void`, `+${unreg}(o: ${theme.observer}): void`, `+${notify}(): void`];
  const listAttr = `-observers: List<${theme.observer}>`;
  let subject: string;
  let stateHolder: string;
  if (variant === 'abstractSubject') {
    subject = b.addClass(theme.subjectBase, 'abstract', [listAttr], subjOps);
    stateHolder = b.addClass(theme.subject, 'class', [...theme.state], [...theme.state.map((s) => {
      const n = s.slice(1).split(':')[0].trim();
      return `+get${n.charAt(0).toUpperCase()}${n.slice(1)}(): ${s.split(':')[1].trim()}`;
    }), '+measurementsChanged(): void']);
    b.relate('generalization', stateHolder, subject);
    inst.roles[stateHolder] = 'Concrete Subject';
  } else {
    subject = b.addClass(theme.subject, 'class', [listAttr, ...theme.state], [...subjOps, '+stateChanged(): void']);
    stateHolder = subject;
  }
  inst.roles[subject] = 'Subject';
  b.relate('aggregation', subject, obs, { toMult: '0..*' });
  b.note(`for each observer in observers\n  observer.update(${theme.updateParams.split(',').map((p) => p.split(':')[0].trim()).filter(Boolean).join(', ')})`, subject);
  for (const cn of pickN(rng, theme.concreteObservers, 2, 3)) {
    const c = b.addClass(cn, 'class', rng.chance(0.4) ? [`-subject: ${theme.subject}`] : [], [concrete(updateSig), '+display(): void']);
    b.relate(opk.rel, c, obs);
    inst.roles[c] = 'Concrete Observer';
  }
  const ports: BuildResult['ports'] = { Subject: stateHolder };
  if (rng.chance(0.6)) {
    const cl = b.addClass(theme.client, 'class', [`-${lowerFirst(theme.subject)}: ${theme.subject}`], ['+run(): void']);
    b.relate('dependency', cl, stateHolder);
    inst.roles[cl] = 'Client';
    ports.Client = cl;
  }
  return { instance: inst, ports };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const subjects = withRole(inst, 'Subject');
  const observers = withRole(inst, 'Observer');
  const cos = withRole(inst, 'Concrete Observer');
  const css = withRole(inst, 'Concrete Subject');
  r.check(subjects.length === 1, 'Observer needs exactly one Subject');
  r.check(observers.length === 1, 'Observer needs one abstract Observer');
  const [subj, obs] = [subjects[0], observers[0]];
  if (!subj || !obs) return r.list;
  const obsName = classById(d, obs)?.name;
  r.check(partsOf(d, subj).includes(obs), 'the Observer must be aggregated into the Subject');
  const agg = relationsBetween(d, subj, obs).find((x) => x.kind === 'aggregation');
  r.check(!agg || (agg.toMult ?? '').includes('*'), 'the Subject holds a collection of observers (multiplicity 0..*)');
  const sm = methodsOf(d, subj);
  r.check(sm.filter((m) => (m.params ?? []).some((p) => p.type === obsName)).length >= 2, 'the Subject needs methods to add and remove observers');
  r.check(sm.some((m) => /^(notify|publish)/.test(m.name)), 'the Subject needs a method to notify all observers');
  r.check(isAbstractType(d, obs), 'the Observer must be abstract or an interface');
  r.check(methodsOf(d, obs).some((m) => m.name === 'update'), 'the Observer must declare an update() method');
  r.check(cos.length >= 2, 'Observer needs at least 2 Concrete Observers');
  for (const c of cos) {
    r.check(childrenOf(d, obs).includes(c), `${classById(d, c)?.name} must derive from the Observer`);
    r.check(methodsOf(d, c).some((m) => m.name === 'update'), `${classById(d, c)?.name} must implement update()`);
  }
  for (const cs of css) r.check(parentsOf(d, cs).includes(subj), `${classById(d, cs)?.name} must derive from the Subject`);
  for (const cl of withRole(inst, 'Client')) r.check(dependsOn(d, cl).some((x) => x === subj || css.includes(x)), 'the Client must use the Subject');
  return r.list;
}

export const observer: PatternTemplate<ObserverTheme> = {
  name: 'Observer',
  variants: ['simple', 'abstractSubject'],
  themes,
  variantsFor: () => ['simple', 'abstractSubject'],
  build,
  validate,
};
