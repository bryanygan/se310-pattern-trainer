import { PATTERNS, ROLES, type Diagram, type PatternName } from '../model/answer';
import type { UserTag } from '../quiz/grade';
import { tagColor } from '../render/svg';
import { h } from './dom';

export interface TagPanelProps {
  diagram: Diagram;
  classId: string;
  tags: UserTag[];
  locked: boolean;
  onAdd: (t: UserTag) => void;
  onRemove: (t: UserTag) => void;
  onClose: () => void;
}

/** Side-panel form for tagging one class with pattern / instance / role. */
export function tagPanel(p: TagPanelProps): HTMLElement {
  const cls = p.diagram.classes.find((c) => c.id === p.classId)!;
  const mine = p.tags.filter((t) => t.classId === p.classId);
  const instancesOf = (pat: PatternName) => [...new Set(p.tags.filter((t) => t.pattern === pat).map((t) => t.instance))].sort((a, b) => a - b);

  let pattern: PatternName | 'Not a pattern' = mine.at(-1)?.pattern ?? 'Strategy';
  const patSel = h('select', { 'aria-label': 'Pattern' },
    PATTERNS.map((x) => h('option', { value: x, selected: x === pattern }, x)),
    h('option', { value: 'Not a pattern', selected: pattern === 'Not a pattern' }, 'Not a pattern'));
  const instSel = h('select', { 'aria-label': 'Instance' });
  const roleSel = h('select', { 'aria-label': 'Role' });

  const fill = () => {
    pattern = patSel.value as PatternName | 'Not a pattern';
    const none = pattern === 'Not a pattern';
    const existing = none ? [] : instancesOf(pattern as PatternName);
    const next = (existing.at(-1) ?? 0) + 1;
    instSel.replaceChildren(
      ...existing.map((n) => h('option', { value: n }, `#${n}`)),
      h('option', { value: next }, existing.length ? `New #${next}` : `#${next}`));
    instSel.disabled = none;
    roleSel.replaceChildren(...(none ? [h('option', { value: '' }, '—')] : ROLES[pattern as PatternName].map((r) => h('option', { value: r }, r))));
    roleSel.disabled = none;
  };
  patSel.addEventListener('change', fill);
  fill();

  const add = h('button.primary', {
    type: 'button', disabled: p.locked,
    onclick: () => p.onAdd({ classId: p.classId, pattern, instance: pattern === 'Not a pattern' ? 0 : Number(instSel.value), role: roleSel.value }),
  }, 'Add tag');

  return h('div.panel.tag-panel', {},
    h('div.panel-head', {}, h('div', {}, h('small', {}, 'Selected class'), h('h3', {}, cls.name)), h('button.icon', { type: 'button', title: 'Close', 'aria-label': 'Close', onclick: p.onClose }, '×')),
    mine.length
      ? h('ul.tags', {}, mine.map((t) => h('li', {},
        h('span.dot', { style: { background: tagColor(t) } }),
        h('span', {}, t.pattern === 'Not a pattern' ? 'Not a pattern' : `${t.pattern} #${t.instance} — ${t.role}`),
        p.locked ? null : h('button.icon', { type: 'button', title: 'Remove tag', 'aria-label': 'Remove tag', onclick: () => p.onRemove(t) }, '×'))))
      : h('p.muted', {}, 'No tags yet. A class can belong to more than one pattern.'),
    p.locked ? h('p.muted', {}, 'Answers are checked. Start a new diagram to practice again.') : h('div.form', {},
      h('label', {}, h('span', {}, 'Pattern'), patSel),
      h('label', {}, h('span', {}, 'Instance'), instSel),
      h('label', {}, h('span', {}, 'Role'), roleSel),
      add));
}

/** Compact summary of everything the student has tagged so far. */
export function tagSummary(d: Diagram, tags: UserTag[], onPick: (classId: string) => void): HTMLElement {
  const groups = new Map<string, UserTag[]>();
  for (const t of tags) {
    if (t.pattern === 'Not a pattern') continue;
    const k = `${t.pattern} #${t.instance}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const name = (id: string) => d.classes.find((c) => c.id === id)?.name ?? id;
  return h('div.panel', {},
    h('h3', {}, 'Your answers'),
    groups.size === 0
      ? h('p.muted', {}, 'Click a class in the diagram to tag it with a pattern and its role. Number instances (#1, #2) when the same pattern appears twice.')
      : h('div.groups', {}, [...groups.entries()].map(([k, ts]) => h('div.group', {},
        h('div.group-head', {}, h('span.dot', { style: { background: tagColor(ts[0]) } }), h('b', {}, k), h('small', {}, `${ts.length} classes`)),
        h('ul', {}, ts.map((t) => h('li', {}, h('a', { href: '#', onclick: (e: Event) => { e.preventDefault(); onPick(t.classId); } }, name(t.classId)), h('span.role', {}, t.role))))))));
}
