import { PATTERNS, type Diagram, type PatternName } from '../model/answer';
import { CATALOG } from '../patterns/catalog';
import { isWrong, type SpotGuess, type SpotScore } from '../quiz/spot';
import { h } from './dom';

const nameOf = (d: Diagram) => (id: string) => d.classes.find((c) => c.id === id)?.name ?? id;
const instOf = (d: Diagram) => (id: string) => d.answerKey.instances.find((i) => i.id === id)!;

function verdict(d: Diagram, g: SpotGuess): HTMLElement {
  if (g.instanceId) return h('span', {}, h('b', {}, `✓ ${g.pattern}`), ' — found');
  if (g.repeat) return h('span', {}, h('b', {}, g.pattern), ' — already found');
  return h('span', {}, h('b', {}, `✗ ${g.pattern}`), g.trap ? h('p.clue', {}, `Trap — ${g.trap.explanation}`) : ` — ${nameOf(d)(g.classId)} isn't part of one`);
}

export interface SpotPickerProps {
  diagram: Diagram;
  classId: string;
  guesses: SpotGuess[];
  locked: boolean;
  onGuess: (p: PatternName) => void;
  onClose: () => void;
}

/** Side panel for the patterns-only quiz: name the pattern the selected class belongs to. */
export function spotPicker(p: SpotPickerProps): HTMLElement {
  const mine = p.guesses.filter((g) => g.classId === p.classId);
  return h('div.panel.tag-panel', {},
    h('div.panel-head', {}, h('div', {}, h('small', {}, 'Selected class'), h('h3', {}, nameOf(p.diagram)(p.classId))), h('button.icon', { type: 'button', title: 'Close', 'aria-label': 'Close', onclick: p.onClose }, '×')),
    mine.length ? h('ul.tags.spot-log', {}, mine.map((g) => h('li', { class: isWrong(g) ? 'bad' : 'ok' }, verdict(p.diagram, g)))) : null,
    p.locked
      ? h('p.muted', {}, 'Answers are checked. Start a new diagram to practice again.')
      : h('div', {},
        h('p.muted', {}, 'Which pattern is this class part of?'),
        h('div.pattern-grid', {}, PATTERNS.map((pat) => h('button', { type: 'button', onclick: () => p.onGuess(pat) }, pat)))));
}

/** What the student has found so far (never reveals how many are left). */
export function spotSummary(d: Diagram, guesses: SpotGuess[], colors: Record<string, string>): HTMLElement {
  const found = guesses.filter((g) => g.instanceId);
  const wrong = guesses.filter(isWrong).length;
  const inst = instOf(d);
  return h('div.panel', {},
    h('h3', {}, 'Patterns found'),
    found.length
      ? h('ul.legend.spot-found', {}, found.map((g) => {
        const i = inst(g.instanceId!);
        return h('li', {}, h('div.spot-row', {}, h('span.swatch', { style: { background: colors[i.id] } }), h('b', {}, i.pattern), h('small', {}, `${Object.keys(i.roles).length} classes`)));
      }))
      : h('p.muted', {}, 'Click any class, then pick the pattern it belongs to. A right guess outlines the whole pattern. Wrong guesses cost points.'),
    wrong ? h('p.muted', {}, `${wrong} wrong guess${wrong === 1 ? '' : 'es'} so far.`) : null);
}

/** Final results for the patterns-only quiz. */
export function spotResults(d: Diagram, s: SpotScore, guesses: SpotGuess[], colors: Record<string, string>, onFocus: (id: string) => void, onGuide?: (p: PatternName) => void): HTMLElement {
  const inst = instOf(d);
  const name = nameOf(d);
  const level = s.percent >= 90 ? 'great' : s.percent >= 70 ? 'ok' : 'low';
  const row = (id: string) => {
    const i = inst(id);
    return h('div', {}, h('span.dot', { style: { background: colors[i.id] } }), h('b', {}, i.pattern), ' ', h('button.link', { type: 'button', onclick: () => onFocus(i.id) }, 'show'));
  };
  const wrong = guesses.filter(isWrong);
  return h('div.panel.results', {},
    h('div.score', { class: level },
      h('div.big', {}, `${s.percent}%`),
      h('div', {},
        h('div', {}, h('b', {}, `${s.found}/${s.total}`), ' patterns found'),
        h('div', {}, h('b', {}, String(s.wrong)), ` wrong guess${s.wrong === 1 ? '' : 'es'}`))),
    s.foundIds.length ? h('section', {}, h('h4', {}, 'Found'), s.foundIds.map(row)) : null,
    s.missedIds.length ? h('section', {}, h('h4', {}, 'Missed'), s.missedIds.map((id) => h('div.missed', {}, row(id), h('p.clue', {}, CATALOG[inst(id).pattern].clue, onGuide ? h('button.link', { type: 'button', onclick: () => onGuide(inst(id).pattern) }, 'How to spot it →') : null)))) : null,
    wrong.length ? h('section', {}, h('h4', {}, 'Wrong guesses'), wrong.map((g) => h('div.extra', {},
      h('div', {}, h('b', {}, name(g.classId)), ` isn't part of a ${g.pattern}`),
      g.trap ? h('p.clue', {}, `Trap — ${g.trap.explanation}`) : null))) : null);
}
