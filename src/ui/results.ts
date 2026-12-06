import type { Diagram, PatternName } from '../model/answer';
import { NOT_IN_INSTANCE, type GradeResult } from '../quiz/grade';
import { h } from './dom';

export function resultsPanel(d: Diagram, r: GradeResult, colors: Record<string, string>, onFocus: (instanceId: string) => void, onGuide?: (p: PatternName) => void): HTMLElement {
  const name = (id: string) => d.classes.find((c) => c.id === id)?.name ?? id;
  const inst = (id: string) => d.answerKey.instances.find((i) => i.id === id)!;
  const grade = r.percent >= 90 ? 'great' : r.percent >= 70 ? 'ok' : 'low';
  return h('div.panel.results', {},
    h('div.score', { class: grade },
      h('div.big', {}, `${r.percent}%`),
      h('div', {},
        h('div', {}, h('b', {}, `${r.patternScore.earned}/${r.patternScore.possible}`), ' patterns'),
        h('div', {}, h('b', {}, `${r.roleScore.earned}/${r.roleScore.possible}`), ' roles'))),
    r.matched.length ? h('section', {}, h('h4', {}, 'Found'), r.matched.map((m) => {
      const i = inst(m.instanceId);
      const wrong = m.roles.filter((x) => !x.ok);
      return h('details', { open: wrong.length > 0 },
        h('summary', {}, h('span.dot', { style: { background: colors[i.id] } }), h('b', {}, i.pattern), ` — ${m.roles.length - wrong.length}/${m.roles.length} roles`,
          h('button.link', { type: 'button', onclick: (e: Event) => { e.preventDefault(); onFocus(i.id); } }, 'show')),
        h('ul.roles', {}, m.roles.map((x) => h('li', { class: x.ok ? 'ok' : 'bad' },
          h('span.mark', {}, x.ok ? '✓' : '✗'), h('b', {}, name(x.classId)), ' ',
          x.ok ? x.expected
            : x.expected === NOT_IN_INSTANCE ? h('span', {}, `is not part of this ${i.pattern} (you said ${x.given})`, x.trap ? h('p.clue', {}, `Trap — ${x.trap.explanation}`) : null)
              : h('span', {}, 'should be ', h('i', {}, x.expected), x.given ? ` — you said ${x.given}` : ' — not tagged')))));
    })) : null,
    r.missed.length ? h('section', {}, h('h4', {}, 'Missed'), r.missed.map((m) => {
      const i = inst(m.instanceId);
      return h('div.missed', {},
        h('div', {}, h('span.dot', { style: { background: colors[i.id] } }), h('b', {}, i.pattern), ' ',
          h('button.link', { type: 'button', onclick: () => onFocus(i.id) }, 'show')),
        h('p.clue', {}, m.clue, onGuide ? h('button.link', { type: 'button', onclick: () => onGuide(i.pattern) }, 'How to spot it →') : null));
    })) : null,
    r.extras.length ? h('section', {}, h('h4', {}, 'Not patterns (or wrong pattern)'), r.extras.map((x) => h('div.extra', {},
      h('div', {}, h('b', {}, `You tagged ${x.pattern}`), ': ', x.classIds.map(name).join(', ')),
      h('p.clue', {}, x.trap ? `Trap — ${x.trap.explanation}` : `These classes don't form a ${x.pattern} in this diagram.`)))) : null);
}
