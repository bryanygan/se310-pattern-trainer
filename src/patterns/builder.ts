import type { Diagram, PatternInstance } from '../model/answer';
import { childrenOf, classById, linked, methodsOf, partsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractOps, isAbstractType, lowerFirst, newInstance, pickN, withRole } from './util';

export interface BuilderTheme extends Theme {
  client: string;
  director: string;
  makeOp: string;
  builder: string;
  product: string;
  /** Part names; each becomes `buildX()` on the builder and a field on the product. */
  parts: string[];
  concreteBuilders: string[];
}

const T = (t: BuilderTheme) => t;

const themes: BuilderTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', director: 'Director', makeOp: 'makeProduct', builder: 'Builder', product: 'ComplexProduct',
    parts: ['PartA', 'PartB', 'PartC'], concreteBuilders: ['ConcreteBuilder1', 'ConcreteBuilder2'] }),
  T({ id: 'bd-meal', domains: ['restaurant', 'coffee'], client: 'OrderKiosk', director: 'MealDirector', makeOp: 'assembleMeal', builder: 'MealBuilder', product: 'KidsMeal',
    parts: ['MainItem', 'SideItem', 'Drink', 'Toy'], concreteBuilders: ['BurgerMealBuilder', 'NuggetMealBuilder', 'VeggieMealBuilder'] }),
  T({ id: 'bd-house', domains: ['smarthome'], client: 'HomeBuyer', director: 'ConstructionManager', makeOp: 'constructHome', builder: 'HomeBuilder', product: 'Home',
    parts: ['Walls', 'Doors', 'Windows', 'Roof', 'Extras'], concreteBuilders: ['StandardHomeBuilder', 'PoolHomeBuilder', 'GarageHomeBuilder', 'DeckHomeBuilder'] }),
  T({ id: 'bd-car', domains: ['vehicles'], client: 'Dealership', director: 'AssemblyDirector', makeOp: 'assembleCar', builder: 'CarBuilder', product: 'CustomCar',
    parts: ['Chassis', 'Powertrain', 'Interior', 'Wheels'], concreteBuilders: ['SportsCarBuilder', 'SuvBuilder', 'PickupBuilder'] }),
  T({ id: 'bd-maze', domains: ['maze'], client: 'GameLauncher', director: 'LevelDirector', makeOp: 'buildLevel', builder: 'LevelBuilder', product: 'MazeLevel',
    parts: ['Rooms', 'Doors', 'Traps', 'Treasure'], concreteBuilders: ['DungeonLevelBuilder', 'ForestLevelBuilder', 'IceCaveLevelBuilder'] }),
  T({ id: 'bd-report', domains: ['documents', 'publishing'], client: 'ReportService', director: 'ReportDirector', makeOp: 'compileReport', builder: 'ReportBuilder', product: 'Report',
    parts: ['Header', 'TableOfContents', 'Body', 'Footer'], concreteBuilders: ['HtmlReportBuilder', 'PdfReportBuilder', 'MarkdownReportBuilder'] }),
  T({ id: 'bd-exam', domains: ['survey'], client: 'Instructor', director: 'ExamDirector', makeOp: 'prepareExam', builder: 'ExamBuilder', product: 'Exam',
    parts: ['Instructions', 'Questions', 'AnswerKey', 'Rubric'], concreteBuilders: ['QuizBuilder', 'MidtermBuilder', 'FinalExamBuilder'] }),
  T({ id: 'bd-gift', domains: ['shopping'], client: 'GiftShop', director: 'GiftBoxDirector', makeOp: 'packGiftBox', builder: 'GiftBoxBuilder', product: 'GiftBox',
    parts: ['Box', 'Items', 'Wrapping', 'Card'], concreteBuilders: ['BirthdayBoxBuilder', 'HolidayBoxBuilder', 'CorporateBoxBuilder'] }),
  T({ id: 'bd-bulletin', domains: ['weather'], client: 'Newsroom', director: 'BulletinDirector', makeOp: 'draftBulletin', builder: 'BulletinBuilder', product: 'WeatherBulletin',
    parts: ['Headline', 'Conditions', 'Outlook', 'Advisories'], concreteBuilders: ['RadioBulletinBuilder', 'TvBulletinBuilder', 'WebBulletinBuilder'] }),
  T({ id: 'bd-drink', domains: ['coffee'], client: 'MobileOrderApp', director: 'BaristaDirector', makeOp: 'craftDrink', builder: 'DrinkBuilder', product: 'CustomDrink',
    parts: ['Base', 'Milk', 'Syrup', 'Topping'], concreteBuilders: ['LatteBuilder', 'FrappeBuilder', 'ChaiBuilder'] }),
];

function build(b: DiagramBuilder, theme: BuilderTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Builder', variant, theme.id);
  const parts = theme.parts.slice(0, rng.int(3, Math.min(4, theme.parts.length)));
  const steps = parts.map((p) => `+build${p}(): void`);
  const product = b.addClass(theme.product, 'class', parts.map((p) => `-${lowerFirst(p)}: String`),
    [...parts.map((p) => `+set${p}(${lowerFirst(p)}: String): void`), '+display(): void']);
  inst.roles[product] = 'Product';
  const builder = b.addClass(theme.builder, 'abstract', [`#product: ${theme.product}`],
    [...steps.map((s) => `abstract ${s}`), `+getProduct(): ${theme.product}`]);
  inst.roles[builder] = 'Builder';
  b.relate('aggregation', builder, product);
  for (const cn of pickN(rng, theme.concreteBuilders, 2, 3)) {
    const c = b.addClass(cn, 'class', [], [...steps]);
    b.relate('generalization', c, builder);
    inst.roles[c] = 'Concrete Builder';
  }
  const director = b.addClass(theme.director, 'class', [`-builder: ${theme.builder}`],
    [`+${theme.director}(builder: ${theme.builder})`, `+${theme.makeOp}(): void`, `+getProduct(): ${theme.product}`]);
  inst.roles[director] = 'Director';
  b.relate('aggregation', director, builder);
  b.note(`${theme.makeOp}() {\n${parts.map((p) => `  builder.build${p}()`).join('\n')}\n}`, director);
  const cl = b.addClass(theme.client, 'class', [], ['+main(args: String[]): void']);
  b.relate('dependency', cl, director);
  b.relate('dependency', cl, builder);
  inst.roles[cl] = 'Client';
  if (rng.chance(0.5)) b.note(`${theme.builder} b = new ${theme.concreteBuilders[0]}()\n${theme.director} d = new ${theme.director}(b)\nd.${theme.makeOp}()`, cl);
  return { instance: inst, ports: { Client: cl, Product: product } };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const dirs = withRole(inst, 'Director');
  const builders = withRole(inst, 'Builder');
  const cbs = withRole(inst, 'Concrete Builder');
  const products = withRole(inst, 'Product');
  r.check(dirs.length === 1, 'Builder needs exactly one Director');
  r.check(builders.length === 1, 'Builder needs exactly one abstract Builder');
  r.check(products.length >= 1, 'Builder needs a Product');
  const [dir, builder] = [dirs[0], builders[0]];
  if (!dir || !builder) return r.list;
  r.check(partsOf(d, dir).includes(builder), 'the Director must aggregate the Builder');
  r.check(isAbstractType(d, builder), 'the Builder must be abstract or an interface');
  const steps = abstractOps(d, builder).map((m) => m.name);
  r.check(steps.length >= 2, 'the Builder must define at least 2 construction steps');
  r.check(cbs.length >= 2, 'Builder needs at least 2 Concrete Builders');
  for (const cb of cbs) {
    r.check(childrenOf(d, builder).includes(cb), `${classById(d, cb)?.name} must derive from the Builder`);
    const have = methodsOf(d, cb).map((m) => m.name);
    r.check(steps.every((s) => have.includes(s)), `${classById(d, cb)?.name} must implement every build step`);
  }
  const productNames = products.map((p) => classById(d, p)?.name);
  r.check(products.some((p) => linked(d, builder, p)), 'the Builder must create/hold the Product');
  r.check(methodsOf(d, builder).some((m) => productNames.includes(m.type)), 'the Builder must return the finished Product');
  return r.list;
}

export const builderPattern: PatternTemplate<BuilderTheme> = {
  name: 'Builder',
  variants: ['standard'],
  themes,
  variantsFor: () => ['standard'],
  build,
  validate,
};
