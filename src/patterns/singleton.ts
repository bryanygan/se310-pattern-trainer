import type { Diagram, PatternInstance } from '../model/answer';
import { attributesOf, classById, dependsOn, methodsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, lowerFirst, newInstance, withRole } from './util';

export interface SingletonTheme extends Theme {
  name: string;
  attrs: string[];
  methods: string[];
  client: string;
}

const T = (t: SingletonTheme) => t;

const themes: SingletonTheme[] = [
  T({ id: 'canonical', domains: [], name: 'Singleton', attrs: [], methods: [], client: 'Client' }),
  T({ id: 'sg-logger', domains: ['documents', 'survey', 'shopping', 'vehicles'], name: 'AuditLogger', attrs: ['-logPath: String'], methods: ['+log(message: String): void', '+flush(): void'], client: 'TransactionService' }),
  T({ id: 'sg-config', domains: ['vehicles', 'documents', 'publishing', 'weather'], name: 'AppConfig', attrs: ['-settings: Map<String, String>'], methods: ['+get(key: String): String', '+reload(): void'], client: 'StartupRoutine' }),
  T({ id: 'sg-db', domains: ['shopping', 'restaurant', 'survey'], name: 'DatabaseConnection', attrs: ['-url: String', '-open: boolean'], methods: ['+query(sql: String): ResultSet', '+close(): void'], client: 'OrderRepository' }),
  T({ id: 'sg-audio', domains: ['maze'], name: 'AudioManager', attrs: ['-volume: int'], methods: ['+playSound(name: String): void', '+mute(): void'], client: 'GameLoop' }),
  T({ id: 'sg-spooler', domains: ['documents', 'publishing'], name: 'PrintSpooler', attrs: ['-queue: List<Job>'], methods: ['+enqueue(job: Job): void', '+cancel(jobId: int): boolean'], client: 'PrintDialog' }),
  T({ id: 'sg-registry', domains: ['smarthome'], name: 'DeviceRegistry', attrs: ['-devices: Map<String, Device>'], methods: ['+register(device: Device): void', '+find(id: String): Device'], client: 'PairingService' }),
  T({ id: 'sg-sensors', domains: ['weather'], name: 'SensorHub', attrs: ['-stations: List<String>'], methods: ['+latest(stationId: String): Reading', '+calibrateAll(): void'], client: 'DataLogger' }),
  T({ id: 'sg-ticket', domains: ['restaurant', 'coffee'], name: 'TicketNumberGenerator', attrs: ['-next: int'], methods: ['+nextTicket(): int', '+reset(): void'], client: 'PointOfSale' }),
  T({ id: 'sg-runtime', domains: ['coffee', 'smarthome', 'maze'], name: 'ResourceMonitor', attrs: ['-freeMemory: long'], methods: ['+availableProcessors(): int', '+gc(): void'], client: 'HealthCheck' }),
  T({ id: 'sg-traffic', domains: ['vehicles'], name: 'TrafficControlCenter', attrs: ['-signals: List<Signal>'], methods: ['+requestGreen(intersection: int): boolean', '+reportIncident(location: Location): void'], client: 'RouteService' }),
];

function build(b: DiagramBuilder, theme: SingletonTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Singleton', variant, theme.id);
  const n = theme.name;
  const instanceAttr = variant === 'eager' ? `static -instance: ${n} = new ${n}()` : `static -instance: ${n}`;
  const s = b.addClass(n, 'class', [instanceAttr, ...theme.attrs], [`-${n}()`, `static +getInstance(): ${n}`, ...theme.methods]);
  inst.roles[s] = 'Singleton';
  b.relate('selfAssociation', s, s);
  if (variant === 'lazy') b.note(`if (instance == null) {\n  instance = new ${n}()\n}\nreturn instance`, s);
  if (variant === 'threadSafe') b.note(`synchronized getInstance() {\n  if (instance == null)\n    instance = new ${n}()\n  return instance\n}`, s);
  if (variant === 'eager') b.note(`instance is created when the class loads;\ngetInstance() just returns it`, s);
  const ports: BuildResult['ports'] = { Singleton: s };
  if (rng.chance(0.8)) {
    const cl = b.addClass(theme.client, 'class', [`-${lowerFirst(n)}: ${n}`], ['+run(): void']);
    b.relate('dependency', cl, s, { label: 'asks' });
    inst.roles[cl] = 'Client';
    ports.Client = cl;
  }
  return { instance: inst, ports };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const ss = withRole(inst, 'Singleton');
  r.check(ss.length === 1, 'Singleton needs exactly one Singleton class');
  const s = ss[0];
  const c = s ? classById(d, s) : undefined;
  if (!s || !c) return r.list;
  const typeIs = (t?: string) => !!t && (t === c.name || t.startsWith(`${c.name} `) || t.startsWith(`${c.name}=`));
  r.check(attributesOf(d, s).some((a) => a.isStatic && typeIs(a.type)), 'the Singleton must hold its single instance in a static attribute');
  const ctors = methodsOf(d, s).filter((m) => m.name === c.name);
  r.check(ctors.length >= 1 && ctors.every((m) => m.visibility === '-'), 'the Singleton needs a private constructor');
  const accessors = methodsOf(d, s).filter((m) => m.name !== c.name && m.type === c.name);
  r.check(accessors.length >= 1, 'the Singleton needs a getInstance() accessor');
  r.check(accessors.every((m) => m.isStatic && m.visibility === '+'), 'getInstance() must be public and static');
  for (const cl of withRole(inst, 'Client')) r.check(dependsOn(d, cl).includes(s), 'the Client must ask the Singleton for its instance');
  return r.list;
}

export const singleton: PatternTemplate<SingletonTheme> = {
  name: 'Singleton',
  variants: ['lazy', 'eager', 'threadSafe'],
  themes,
  variantsFor: () => ['lazy', 'eager', 'threadSafe'],
  build,
  validate,
};
