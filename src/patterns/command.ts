import type { Diagram, PatternInstance } from '../model/answer';
import { ancestors, childrenOf, classById, dependsOn, linked, methodsOf, partsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, isAbstractType, lowerFirst, newInstance, parentKind, pickN, withRole } from './util';

interface ReceiverSpec {
  name: string;
  /** [action, inverse action] method names. */
  action: string;
  undo: string;
  command: string;
}

export interface CommandTheme extends Theme {
  client: string;
  invoker: string;
  invokerOp: string;
  receivers: ReceiverSpec[];
  macro: string;
}

const T = (t: CommandTheme) => t;

const themes: CommandTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', invoker: 'Invoker', invokerOp: 'executeCommand', macro: 'MacroCommand',
    receivers: [{ name: 'Receiver', action: 'action', undo: 'reverse', command: 'ConcreteCommand1' }, { name: 'Receiver', action: 'action2', undo: 'reverse2', command: 'ConcreteCommand2' }] }),
  T({ id: 'cm-remote', domains: ['smarthome'], client: 'RemoteLoader', invoker: 'SmartRemote', invokerOp: 'buttonPressed', macro: 'PartyModeCommand',
    receivers: [{ name: 'Light', action: 'on', undo: 'off', command: 'LightOnCommand' }, { name: 'CeilingFan', action: 'high', undo: 'off', command: 'CeilingFanHighCommand' },
      { name: 'GarageDoor', action: 'up', undo: 'down', command: 'GarageDoorOpenCommand' }, { name: 'Stereo', action: 'playCd', undo: 'stop', command: 'StereoOnCommand' }] }),
  T({ id: 'cm-kitchen', domains: ['restaurant', 'coffee'], client: 'Customer', invoker: 'ServerStation', invokerOp: 'submitCheck', macro: 'FullCourseOrder',
    receivers: [{ name: 'Chef', action: 'cookEntree', undo: 'discardEntree', command: 'EntreeOrder' }, { name: 'PastryChef', action: 'bakeDessert', undo: 'scrapDessert', command: 'DessertOrder' },
      { name: 'Bartender', action: 'mixDrink', undo: 'pourOut', command: 'DrinkOrder' }] }),
  T({ id: 'cm-editor', domains: ['documents', 'publishing'], client: 'EditorWindow', invoker: 'Toolbar', invokerOp: 'click', macro: 'FormatParagraphCommand',
    receivers: [{ name: 'TextBuffer', action: 'insertText', undo: 'deleteText', command: 'InsertTextCommand' }, { name: 'StyleSheet', action: 'applyBold', undo: 'removeBold', command: 'BoldCommand' },
      { name: 'Clipboard', action: 'copySelection', undo: 'clear', command: 'CopyCommand' }] }),
  T({ id: 'cm-car', domains: ['vehicles'], client: 'VehicleSetup', invoker: 'SteeringWheelButtons', invokerOp: 'press', macro: 'RoadTripModeCommand',
    receivers: [{ name: 'InfotainmentUnit', action: 'play', undo: 'pause', command: 'PlayMediaCommand' }, { name: 'CruiseControl', action: 'engage', undo: 'disengage', command: 'CruiseOnCommand' },
      { name: 'HazardLights', action: 'flash', undo: 'stopFlashing', command: 'HazardCommand' }] }),
  T({ id: 'cm-game', domains: ['maze'], client: 'KeyBindings', invoker: 'InputHandler', invokerOp: 'handleKey', macro: 'ComboMoveCommand',
    receivers: [{ name: 'Avatar', action: 'jump', undo: 'land', command: 'JumpCommand' }, { name: 'Backpack', action: 'usePotion', undo: 'returnPotion', command: 'UsePotionCommand' },
      { name: 'MapScreen', action: 'show', undo: 'hide', command: 'OpenMapCommand' }] }),
  T({ id: 'cm-shop', domains: ['shopping'], client: 'CashierScreen', invoker: 'CheckoutQueue', invokerOp: 'processNext', macro: 'CompleteSaleCommand',
    receivers: [{ name: 'ShoppingCart', action: 'addItem', undo: 'removeItem', command: 'AddItemCommand' }, { name: 'PaymentTerminal', action: 'charge', undo: 'refund', command: 'ChargeCommand' },
      { name: 'ReceiptPrinter', action: 'printReceipt', undo: 'voidReceipt', command: 'PrintReceiptCommand' }] }),
  T({ id: 'cm-survey', domains: ['survey'], client: 'MenuSystem', invoker: 'AuthoringConsole', invokerOp: 'runSelected', macro: 'ImportSectionCommand',
    receivers: [{ name: 'SurveyDraft', action: 'addQuestion', undo: 'removeQuestion', command: 'AddQuestionCommand' }, { name: 'Gradebook', action: 'recordGrade', undo: 'eraseGrade', command: 'RecordGradeCommand' }] }),
  T({ id: 'cm-weather', domains: ['weather'], client: 'OperatorConsole', invoker: 'StationScheduler', invokerOp: 'tick', macro: 'HourlyRoutineCommand',
    receivers: [{ name: 'RadarDish', action: 'sweep', undo: 'park', command: 'SweepCommand' }, { name: 'DataUploader', action: 'upload', undo: 'rollback', command: 'UploadCommand' },
      { name: 'WeatherBalloon', action: 'launch', undo: 'recall', command: 'LaunchBalloonCommand' }] }),
  T({ id: 'cm-coffee', domains: ['coffee'], client: 'BaristaShift', invoker: 'OrderScreen', invokerOp: 'tapButton', macro: 'LatteRoutineCommand',
    receivers: [{ name: 'Grinder', action: 'grind', undo: 'purge', command: 'GrindCommand' }, { name: 'MilkSteamer', action: 'steam', undo: 'cool', command: 'SteamCommand' }] }),
];

function build(b: DiagramBuilder, theme: CommandTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Command', variant, theme.id);
  const withUndo = variant === 'undo' || variant === 'macro';
  const cpk = parentKind(rng, 0.5);
  const cmdOps = withUndo ? ['+execute(): void', '+undo(): void'] : ['+execute(): void'];
  const cmd = b.addClass('Command', cpk.kind, [], cmdOps.map((o) => (cpk.kind === 'interface' ? o : `abstract ${o}`)));
  inst.roles[cmd] = 'Command';
  const invoker = b.addClass(theme.invoker, 'class', ['-command: Command'], ['+setCommand(c: Command): void', `+${theme.invokerOp}(): void`]);
  inst.roles[invoker] = 'Invoker';
  b.relate('aggregation', invoker, cmd);
  b.note(`${theme.invokerOp}() {\n  command.execute()\n}`, invoker);
  const recvIds = new Map<string, string>();
  const chosen = pickN(rng, theme.receivers, 2, 3);
  for (const [i, rs] of chosen.entries()) {
    let rid = recvIds.get(rs.name);
    if (!rid) {
      rid = b.addClass(rs.name, 'class', [], [`+${rs.action}(): void`, `+${rs.undo}(): void`]);
      recvIds.set(rs.name, rid);
      inst.roles[rid] = 'Receiver';
    } else {
      b.addMembers(rid, [], [`+${rs.action}(): void`, `+${rs.undo}(): void`]);
    }
    const field = lowerFirst(rs.name);
    const cc = b.addClass(rs.command, 'class', [`-${field}: ${rs.name}`], [`+${rs.command}(${field}: ${rs.name})`, ...cmdOps]);
    b.relate(cpk.rel, cc, cmd);
    b.relate('aggregation', cc, rid);
    inst.roles[cc] = 'Concrete Command';
    if (i === 0) b.note(`execute() {\n  ${field}.${rs.action}()\n}${withUndo ? `\nundo() {\n  ${field}.${rs.undo}()\n}` : ''}`, cc);
  }
  if (variant === 'macro') {
    const m = b.addClass(theme.macro, 'class', ['-commands: List<Command>'], [`+${theme.macro}(commands: List<Command>)`, ...cmdOps]);
    b.relate(cpk.rel, m, cmd);
    b.relate('aggregation', m, cmd, { toMult: '1..*' });
    inst.roles[m] = 'Concrete Command';
    b.note('execute() {\n  for each c in commands\n    c.execute()\n}', m);
  }
  const cl = b.addClass(theme.client, 'class', [], ['+main(args: String[]): void']);
  b.relate('dependency', cl, invoker);
  b.relate('dependency', cl, cmd);
  inst.roles[cl] = 'Client';
  return { instance: inst, ports: { Client: cl } };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const cmds = withRole(inst, 'Command');
  const invs = withRole(inst, 'Invoker');
  const ccs = withRole(inst, 'Concrete Command');
  const recs = withRole(inst, 'Receiver');
  r.check(cmds.length === 1, 'Command needs exactly one abstract Command');
  r.check(invs.length === 1, 'Command needs an Invoker');
  r.check(recs.length >= 1, 'Command needs at least one Receiver that does the work');
  const [cmd, inv] = [cmds[0], invs[0]];
  if (!cmd || !inv) return r.list;
  r.check(isAbstractType(d, cmd), 'the Command must be abstract or an interface');
  const cmdOps = methodsOf(d, cmd).map((m) => m.name);
  r.check(cmdOps.includes('execute'), 'the Command must declare execute()');
  r.check(partsOf(d, inv).includes(cmd), 'the Invoker must hold a Command (aggregation)');
  r.check(ccs.length >= 2, 'Command needs at least 2 Concrete Commands');
  for (const cc of ccs) {
    const name = classById(d, cc)?.name;
    r.check(childrenOf(d, cmd).includes(cc), `${name} must derive from the Command`);
    r.check(cmdOps.every((op) => methodsOf(d, cc).some((m) => m.name === op)), `${name} must implement ${cmdOps.join(', ')}`);
    const isMacro = partsOf(d, cc).includes(cmd);
    const reachesReceiver = recs.some((rc) => linked(d, cc, rc) || ancestors(d, cc).some((a) => linked(d, a, rc)));
    r.check(isMacro || reachesReceiver, `${name} must reference the Receiver it calls`);
  }
  for (const cl of withRole(inst, 'Client')) r.check(dependsOn(d, cl).includes(inv), 'the Client must configure the Invoker');
  return r.list;
}

export const command: PatternTemplate<CommandTheme> = {
  name: 'Command',
  variants: ['basic', 'undo', 'macro'],
  themes,
  variantsFor: () => ['basic', 'undo', 'macro'],
  build,
  validate,
};
