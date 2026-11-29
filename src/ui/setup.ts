import { DOMAINS, DOMAIN_LABELS } from '../domains/domains';
import { SIZE_SPEC, SIZES, randomSeed, type GenOptions, type Size, type TrapLevel } from '../generator/options';
import { PATTERNS, type PatternName } from '../model/answer';
import { h } from './dom';
import { patternAccuracy } from './storage';

const SIZE_LABEL: Record<Size, string> = { small: 'Small', medium: 'Medium', large: 'Large', exam: 'Exam' };
const TRAP_LABEL: Record<TrapLevel, string> = { none: 'None', some: '1–2', many: '3–4' };

/** Modal dialog for generation options. Resolves with the new options, or null if cancelled. */
export function openSetup(current: GenOptions): Promise<GenOptions | null> {
  return new Promise((resolve) => {
    const state: GenOptions = { ...current, pool: [...current.pool] };
    const close = (v: GenOptions | null) => { overlay.remove(); resolve(v); };

    const sizeRow = h('div.seg', {}, SIZES.map((s) => h('button', {
      type: 'button', class: state.size === s ? 'on' : '', 'data-size': s,
      onclick: () => { state.size = s; refresh(); },
    }, h('b', {}, SIZE_LABEL[s]), h('small', {}, `${SIZE_SPEC[s].patterns[0] === SIZE_SPEC[s].patterns[1] ? SIZE_SPEC[s].patterns[0] : SIZE_SPEC[s].patterns.join('–')} patterns`))));

    const trapRow = h('div.seg', {}, (['none', 'some', 'many'] as TrapLevel[]).map((t) => h('button', {
      type: 'button', class: state.traps === t ? 'on' : '', 'data-traps': t,
      onclick: () => { state.traps = t; refresh(); },
    }, TRAP_LABEL[t])));

    const domainSel = h('select', { onchange: (e: Event) => { state.domain = (e.target as HTMLSelectElement).value as GenOptions['domain']; } },
      h('option', { value: 'random', selected: state.domain === 'random' }, 'Random domain'),
      DOMAINS.map((d) => h('option', { value: d, selected: state.domain === d }, DOMAIN_LABELS[d])));

    const acc = patternAccuracy();
    const poolBox = h('div.pool', {}, PATTERNS.map((p) => {
      const pct = acc[p];
      return h('label', { class: 'chk' },
        h('input', { type: 'checkbox', 'data-pattern': p, checked: state.pool.includes(p), onchange: (e: Event) => {
          const on = (e.target as HTMLInputElement).checked;
          state.pool = on ? [...new Set([...state.pool, p])] : state.pool.filter((x) => x !== p);
          refresh();
        } }),
        h('span', {}, p),
        pct !== undefined ? h('em', { title: 'Your hit rate on this pattern' }, `${Math.round(pct * 100)}%`) : null);
    }));

    const weakest = (Object.entries(acc) as [PatternName, number][]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([p]) => p);
    const overlapChk = h('input', { type: 'checkbox', checked: state.overlap, onchange: (e: Event) => { state.overlap = (e.target as HTMLInputElement).checked; } });
    const seedInput = h('input', { type: 'text', value: state.seed, maxlength: 40, spellcheck: false, oninput: (e: Event) => { state.seed = (e.target as HTMLInputElement).value.replace(/[^A-Za-z0-9_-]/g, ''); } });
    const warn = h('p.warn', {});
    const go = h('button.primary', { type: 'button', onclick: () => { if (state.pool.length) close({ ...state, seed: state.seed || randomSeed() }); } }, 'Generate');

    function refresh() {
      sizeRow.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.size === state.size));
      trapRow.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.traps === state.traps));
      poolBox.querySelectorAll('input').forEach((i) => { (i as HTMLInputElement).checked = state.pool.includes(i.dataset.pattern as PatternName); });
      warn.textContent = state.pool.length ? '' : 'Pick at least one pattern.';
      go.toggleAttribute('disabled', !state.pool.length);
    }

    const dialog = h('div.dialog', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Diagram setup' },
      h('h2', {}, 'New practice diagram'),
      h('section', {}, h('h3', {}, 'Size'), sizeRow),
      h('section', {}, h('h3', {}, 'Traps', h('small', {}, ' near-miss look-alikes from “Common Design Pattern Mistakes”')), trapRow),
      h('section', {},
        h('h3', {}, 'Patterns to include'),
        h('div.row', {},
          h('button.link', { type: 'button', onclick: () => { state.pool = [...PATTERNS]; refresh(); } }, 'All'),
          h('button.link', { type: 'button', onclick: () => { state.pool = []; refresh(); } }, 'None'),
          weakest.length ? h('button.link', { type: 'button', onclick: () => { state.pool = [...weakest]; refresh(); } }, `Drill weak patterns (${weakest.join(', ')})`) : null),
        poolBox),
      h('section.two', {},
        h('label', {}, h('span', {}, 'Domain'), domainSel),
        h('label', {}, h('span', {}, 'Seed'), seedInput)),
      h('label.chk', {}, overlapChk, h('span', {}, 'Let one class play roles in two patterns (like the exam)')),
      warn,
      h('div.actions', {}, h('button', { type: 'button', onclick: () => close(null) }, 'Cancel'), go));

    const overlay = h('div.modal', { onclick: (e: Event) => { if (e.target === overlay) close(null); } }, dialog);
    overlay.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Escape') close(null); });
    document.body.appendChild(overlay);
    refresh();
    go.focus();
  });
}
