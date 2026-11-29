import type { Diagram, PatternInstance } from '../model/answer';
import { childrenOf, classById, methodsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractOps, newInstance, pickN, withRole, nameOf } from './util';

interface Step { sig: string; abstract: boolean }

export interface TemplateTheme extends Theme {
  abstractClass: string;
  template: string;
  steps: Step[];
  hook: string;
  /** Index of the step the hook guards. */
  hookGuards: number;
  concretes: string[];
}

const T = (t: TemplateTheme) => t;
const s = (sig: string, abstract = false): Step => ({ sig, abstract });

const themes: TemplateTheme[] = [
  T({ id: 'canonical', domains: [], abstractClass: 'AbstractTemplate', template: '+templateMethod(): void',
    steps: [s('+step1(): void', true), s('+step2(): void', true), s('+step3(): void'), s('+step4(): void')], hook: '+hook(): boolean', hookGuards: 2,
    concretes: ['ConcreteImplementation1', 'ConcreteImplementation2'] }),
  T({ id: 'tm-beverage', domains: ['coffee', 'restaurant'], abstractClass: 'CaffeineBeverage', template: '+prepareRecipe(): void',
    steps: [s('+boilWater(): void'), s('+brew(): void', true), s('+pourInCup(): void'), s('+addCondiments(): void', true)], hook: '+customerWantsCondiments(): boolean', hookGuards: 3,
    concretes: ['Tea', 'Coffee', 'HotCocoa'] }),
  T({ id: 'tm-import', domains: ['documents', 'survey'], abstractClass: 'DataImporter', template: '+importFile(path: String): void',
    steps: [s('+openFile(path: String): void'), s('+readData(): String', true), s('+validate(raw: String): boolean', true), s('+transform(raw: String): Record', true), s('+save(record: Record): void')],
    hook: '+shouldArchive(): boolean', hookGuards: 4, concretes: ['CsvImporter', 'XmlImporter', 'JsonImporter'] }),
  T({ id: 'tm-periodical', domains: ['publishing'], abstractClass: 'Periodical', template: '+read(): void',
    steps: [s('+readPageNumber(): void', true), s('+readChapterName(): void', true), s('+readPage(): void', true), s('+closeIssue(): void')], hook: '+hasIndex(): boolean', hookGuards: 1,
    concretes: ['DailyPaper', 'WeeklyMagazine', 'ScienceJournal'] }),
  T({ id: 'tm-level', domains: ['maze'], abstractClass: 'GameLevel', template: '+play(): void',
    steps: [s('+initialize(): void', true), s('+spawnEnemies(): void', true), s('+runLoop(): void'), s('+showScore(): void')], hook: '+hasBossFight(): boolean', hookGuards: 1,
    concretes: ['CaveLevel', 'CastleLevel', 'SwampLevel'] }),
  T({ id: 'tm-inspection', domains: ['vehicles'], abstractClass: 'VehicleInspection', template: '+inspect(): Report',
    steps: [s('+checkLights(): void'), s('+checkEngine(): void', true), s('+checkTires(): void', true), s('+stampCertificate(): void')], hook: '+needsEmissionsTest(): boolean', hookGuards: 1,
    concretes: ['CarInspection', 'TruckInspection', 'MotorcycleInspection'] }),
  T({ id: 'tm-order', domains: ['shopping'], abstractClass: 'OrderProcess', template: '+processOrder(): void',
    steps: [s('+selectItems(): void'), s('+doPayment(): boolean', true), s('+deliver(): void', true), s('+sendReceipt(): void')], hook: '+wantsGiftWrap(): boolean', hookGuards: 2,
    concretes: ['OnlineOrder', 'InStoreOrder', 'PhoneOrder'] }),
  T({ id: 'tm-routine', domains: ['smarthome'], abstractClass: 'MorningRoutine', template: '+run(): void',
    steps: [s('+wakeUp(): void'), s('+adjustLights(): void', true), s('+startMedia(): void', true), s('+brewCoffee(): void')], hook: '+isWeekend(): boolean', hookGuards: 3,
    concretes: ['WorkdayRoutine', 'WeekendRoutine', 'GuestRoutine'] }),
  T({ id: 'tm-forecast', domains: ['weather'], abstractClass: 'ForecastJob', template: '+produceForecast(): void',
    steps: [s('+collect(): void'), s('+cleanData(): void', true), s('+runModel(): void', true), s('+publish(): void')], hook: '+severeWeatherCheck(): boolean', hookGuards: 3,
    concretes: ['HourlyForecastJob', 'DailyForecastJob', 'MarineForecastJob'] }),
  T({ id: 'tm-scorer', domains: ['survey'], abstractClass: 'TestScorer', template: '+score(): double',
    steps: [s('+loadAnswers(): void'), s('+compare(): int', true), s('+applyCurve(raw: int): double', true), s('+recordGrade(grade: double): void')], hook: '+allowsPartialCredit(): boolean', hookGuards: 2,
    concretes: ['MultipleChoiceScorer', 'EssayScorer', 'MatchingScorer'] }),
];

function build(b: DiagramBuilder, theme: TemplateTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Template Method', variant, theme.id);
  const hook = variant === 'hook';
  const methods = [theme.template, ...theme.steps.map((st) => (st.abstract ? `abstract ${st.sig}` : st.sig)), ...(hook ? [theme.hook] : [])];
  const abs = b.addClass(theme.abstractClass, 'abstract', [], methods);
  inst.roles[abs] = 'Abstract Class';
  const lines = theme.steps.map((st, i) => {
    const call = `${nameOf(st.sig)}()`;
    return hook && i === theme.hookGuards ? `  if (${nameOf(theme.hook)}())\n    ${call}` : `  ${call}`;
  });
  b.note(`${nameOf(theme.template)}() {\n${lines.join('\n')}\n}`, abs);
  const abstractSteps = theme.steps.filter((st) => st.abstract).map((st) => st.sig);
  for (const [i, cn] of pickN(rng, theme.concretes, 2, 3).entries()) {
    const extra = hook && i === 0 ? [theme.hook] : [];
    const c = b.addClass(cn, 'class', [], [...abstractSteps, ...extra]);
    b.relate('generalization', c, abs);
    inst.roles[c] = 'Concrete Class';
  }
  return { instance: inst, ports: { 'Concrete Class': withRole(inst, 'Concrete Class')[0] } };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const abss = withRole(inst, 'Abstract Class');
  const ccs = withRole(inst, 'Concrete Class');
  r.check(abss.length === 1, 'Template Method needs exactly one abstract class');
  const abs = abss[0];
  if (!abs) return r.list;
  const theme = themes.find((t) => t.id === inst.themeId);
  const tmName = theme ? nameOf(theme.template) : undefined;
  const absClass = classById(d, abs);
  r.check(absClass?.kind === 'abstract', 'the template class must be abstract');
  r.check(!!tmName && methodsOf(d, abs).some((m) => m.name === tmName && !m.isAbstract),
    'the abstract class must define a concrete template method that sequences the steps');
  const steps = theme ? theme.steps.map((st) => nameOf(st.sig)) : [];
  r.check(steps.length >= 3 && steps.every((n) => methodsOf(d, abs).some((m) => m.name === n)), 'the template method must call at least 3 steps defined in the abstract class');
  const abstractSteps = abstractOps(d, abs).map((m) => m.name);
  r.check(abstractSteps.length >= 1, 'at least one step must be abstract so subclasses supply it');
  r.check(ccs.length >= 2, 'Template Method needs at least 2 concrete classes');
  for (const c of ccs) {
    const name = classById(d, c)?.name;
    r.check(childrenOf(d, abs).includes(c), `${name} must derive from the abstract class`);
    const have = methodsOf(d, c).map((m) => m.name);
    r.check(abstractSteps.every((n) => have.includes(n)), `${name} must implement every abstract step`);
    r.check(!tmName || !have.includes(tmName), 'the template method must not be overridden by subclasses');
  }
  return r.list;
}

export const templateMethod: PatternTemplate<TemplateTheme> = {
  name: 'Template Method',
  variants: ['plain', 'hook'],
  themes,
  variantsFor: () => ['plain', 'hook'],
  build,
  validate,
};
