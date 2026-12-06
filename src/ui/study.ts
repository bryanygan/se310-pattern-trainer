import type { Diagram, PatternName } from '../model/answer';
import type { Theme } from '../render/svg';
import { CATALOG } from '../patterns/catalog';
import { h } from './dom';

/** Instance colours: no reds (red is reserved for traps). */
export const INSTANCE_PALETTE = ['#1f6feb', '#2da44e', '#8250df', '#d97706', '#0891b2', '#9a6700', '#db2777', '#4d7c0f', '#475569', '#7c3aed'];

/** Same hues, lifted for dark backgrounds. */
export const INSTANCE_PALETTE_DARK = ['#58a6ff', '#3fb950', '#bc8cff', '#f0a35e', '#39c5cf', '#d4a72c', '#f778ba', '#8ccf4d', '#9aa7b4', '#a68bff'];

export function instanceColors(d: Diagram, theme: Theme = 'light'): Record<string, string> {
  const pal = theme === 'dark' ? INSTANCE_PALETTE_DARK : INSTANCE_PALETTE;
  const out: Record<string, string> = {};
  d.answerKey.instances.forEach((i, k) => { out[i.id] = pal[k % pal.length]; });
  return out;
}

export function studyPanel(d: Diagram, colors: Record<string, string>, focus: string | undefined, onFocus: (id: string | undefined) => void, opts: { showRoles?: boolean; onGuide?: (p: PatternName) => void } = {}): HTMLElement {
  const showRoles = opts.showRoles ?? true;
  const name = (id: string) => d.classes.find((c) => c.id === id)?.name ?? id;
  return h('div.panel.study', {},
    h('div.panel-head', {}, h('h3', {}, 'Answer key'), focus ? h('button.link', { type: 'button', onclick: () => onFocus(undefined) }, 'Show all') : null),
    h('p.muted', {}, 'Click a pattern to highlight just its classes.'),
    h('ul.legend', {}, d.answerKey.instances.map((inst) => h('li', { class: focus === inst.id ? 'on' : '' },
      h('button', { type: 'button', onclick: () => onFocus(focus === inst.id ? undefined : inst.id) },
        h('span.swatch', { style: { background: colors[inst.id] } }),
        h('span.legend-text', {},
          h('b', {}, inst.pattern),
          h('small', {}, `${CATALOG[inst.pattern].category} · ${Object.keys(inst.roles).length} classes`)),
      ),
      focus === inst.id ? h('div.legend-detail', {},
        h('p.clue', {}, CATALOG[inst.pattern].clue, opts.onGuide ? h('button.link', { type: 'button', onclick: () => opts.onGuide!(inst.pattern) }, 'How to spot it →') : null),
        showRoles
          ? h('ul.roles', {}, Object.entries(inst.roles).map(([id, role]) => h('li', {}, h('b', {}, name(id)), ' — ', role)))
          : h('p.muted', {}, Object.keys(inst.roles).map(name).join(', '))) : null))),
    d.answerKey.traps.length ? h('section', {},
      h('h4', {}, 'Traps (not patterns)'),
      d.answerKey.traps.map((t) => h('div.trap', {},
        h('div', {}, h('span.swatch.trap-swatch', {}), h('b', {}, `Looks like ${t.looksLike}`), ': ', t.classIds.map(name).join(', ')),
        h('p.clue', {}, t.explanation)))) : null);
}
