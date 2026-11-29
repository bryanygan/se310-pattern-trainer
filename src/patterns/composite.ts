import type { Diagram, PatternInstance } from '../model/answer';
import { childrenOf, classById, dependsOn, methodsOf, parentsOf, partsOf, relationsBetween, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, abstractSig, callText, concrete, isAbstractType, lowerFirst, nameOf, newInstance, pickN, withRole } from './util';

export interface CompositeTheme extends Theme {
  client: string;
  component: string;
  op: string;
  leaves: string[];
  composite: string;
}

const T = (t: CompositeTheme) => t;

const themes: CompositeTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', component: 'Component', op: '+operation(): void', leaves: ['Leaf'], composite: 'Composite' }),
  T({ id: 'cp-org', domains: ['restaurant', 'shopping'], client: 'Payroll', component: 'StaffMember', op: '+getSalary(): double', leaves: ['Cashier', 'LineCook', 'Host'], composite: 'ShiftManager' }),
  T({ id: 'cp-horde', domains: ['maze'], client: 'DungeonMaster', component: 'Creature', op: '+makeNoise(): void', leaves: ['Goblin', 'Bat', 'Slime'], composite: 'Horde' }),
  T({ id: 'cp-fs', domains: ['documents'], client: 'DiskUsageTool', component: 'FileSystemNode', op: '+size(): long', leaves: ['DataFile', 'Shortcut'], composite: 'Folder' }),
  T({ id: 'cp-menu', domains: ['coffee', 'restaurant'], client: 'MenuBoard', component: 'MenuComponent', op: '+print(): void', leaves: ['MenuItem', 'DailySpecial'], composite: 'SubMenu' }),
  T({ id: 'cp-parts', domains: ['vehicles'], client: 'CostEstimator', component: 'CarPart', op: '+cost(): double', leaves: ['Bolt', 'Panel', 'WiringHarness'], composite: 'Assembly' }),
  T({ id: 'cp-rooms', domains: ['smarthome'], client: 'NightMode', component: 'Switchable', op: '+turnOff(): void', leaves: ['Lamp', 'Outlet', 'CeilingLight'], composite: 'DeviceGroup' }),
  T({ id: 'cp-doc', domains: ['publishing', 'documents'], client: 'ChapterRenderer', component: 'DocElement', op: '+render(): String', leaves: ['TextRun', 'Figure', 'Equation'], composite: 'Section' }),
  T({ id: 'cp-survey', domains: ['survey'], client: 'SurveyStats', component: 'SurveyNode', op: '+questionCount(): int', leaves: ['SingleQuestion', 'InstructionText'], composite: 'QuestionGroup' }),
  T({ id: 'cp-stations', domains: ['weather'], client: 'RegionalReport', component: 'StationNode', op: '+averageTemp(): double', leaves: ['RooftopSensor', 'OceanBuoy'], composite: 'StationCluster' }),
  T({ id: 'cp-cart', domains: ['shopping'], client: 'CartTotaler', component: 'CartEntry', op: '+price(): double', leaves: ['SingleItem', 'GiftCardEntry'], composite: 'Bundle' }),
];

function build(b: DiagramBuilder, theme: CompositeTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Composite', variant, theme.id);
  const flock = variant === 'flock';
  const rel = flock ? 'realization' as const : 'generalization' as const;
  const c = theme.component;
  const childOps = flock ? [`+add(${lowerFirst(c)}: ${c}): void`] : [`+add(${lowerFirst(c)}: ${c}): void`, `+remove(${lowerFirst(c)}: ${c}): void`, `+getChild(index: int): ${c}`];
  const comp = b.addClass(c, flock ? 'interface' : 'abstract', [], [flock ? concrete(theme.op) : abstractSig(theme.op)]);
  inst.roles[comp] = 'Component';
  for (const ln of pickN(rng, theme.leaves, 1, 2)) {
    const l = b.addClass(ln, 'class', [], [concrete(theme.op)]);
    b.relate(rel, l, comp);
    inst.roles[l] = 'Leaf';
  }
  const composite = b.addClass(theme.composite, 'class', [`-children: List<${c}>`], [...childOps, concrete(theme.op)]);
  b.relate(rel, composite, comp);
  b.relate('aggregation', composite, comp, { fromMult: '1', toMult: '0..*' });
  inst.roles[composite] = 'Composite';
  b.note(`${nameOf(theme.op)}() {\n  for each child in children\n    child.${callText(theme.op)}\n}`, composite);
  const cl = b.addClass(theme.client, 'class', [`-root: ${c}`], ['+run(): void']);
  b.relate('dependency', cl, comp);
  inst.roles[cl] = 'Client';
  return { instance: inst, ports: { Client: cl } };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const comps = withRole(inst, 'Component');
  const leaves = withRole(inst, 'Leaf');
  const composites = withRole(inst, 'Composite');
  r.check(comps.length === 1, 'Composite needs exactly one Component');
  r.check(composites.length >= 1, 'Composite needs a Composite class');
  r.check(leaves.length >= 1, 'Composite needs at least one Leaf');
  const comp = comps[0];
  if (!comp) return r.list;
  const compName = classById(d, comp)?.name;
  r.check(isAbstractType(d, comp), 'the Component must be abstract or an interface');
  for (const l of leaves) {
    r.check(parentsOf(d, l).includes(comp), `${classById(d, l)?.name} (Leaf) must derive from the Component`);
    r.check(!partsOf(d, l).includes(comp), `${classById(d, l)?.name} (Leaf) has no children`);
  }
  for (const c of composites) {
    r.check(parentsOf(d, c).includes(comp), `${classById(d, c)?.name} must derive from the Component`);
    const agg = relationsBetween(d, c, comp).find((x) => x.kind === 'aggregation' || x.kind === 'composition');
    r.check(!!agg && (agg.toMult ?? '').includes('*'), 'the Composite must aggregate Components (0..* children)');
    r.check(methodsOf(d, c).some((m) => (m.params ?? []).some((p) => p.type === compName)), 'the Composite must have child-management methods (add/remove)');
  }
  r.check(childrenOf(d, comp).length >= 2, 'the Component needs both leaves and composites below it');
  for (const cl of withRole(inst, 'Client')) r.check(dependsOn(d, cl).includes(comp), 'the Client must work through the Component');
  return r.list;
}

export const composite: PatternTemplate<CompositeTheme> = {
  name: 'Composite',
  variants: ['tree', 'flock'],
  themes,
  variantsFor: () => ['tree', 'flock'],
  build,
  validate,
};
