import { PATTERNS, type PatternName } from '../model/answer';
import { CATALOG, canonicalDiagram } from '../patterns/catalog';
import { layoutDiagram } from '../layout/elk';
import { renderDiagram, type Theme } from '../render/svg';
import { h } from './dom';
import { instanceColors } from './study';

const ORDER: CatalogCategory[] = ['Creational', 'Structural', 'Behavioral'];
type CatalogCategory = (typeof CATALOG)[PatternName]['category'];

async function card(p: PatternName, theme: Theme, onGuide?: (p: PatternName) => void): Promise<HTMLElement> {
  const e = CATALOG[p];
  const d = canonicalDiagram(p);
  const l = await layoutDiagram(d);
  const svg = renderDiagram(d, l, { theme, study: { instanceColors: instanceColors(d, theme), showRoleNotes: true, showTraps: false } });
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.classList.add('canon');
  return h('article.card', { id: `card-${p.replace(/\s+/g, '-')}` },
    h('header', {}, h('h3', {}, p), h('span.tag', {}, e.category)),
    h('div.canon-wrap', {}, svg),
    h('p.intent', {}, e.intent),
    h('dl', {},
      h('dt', {}, 'Participants'), h('dd', {}, e.participants.join(' · ')),
      h('dt', {}, 'Encapsulates'), h('dd', {}, e.encapsulates),
      h('dt', {}, 'Loose coupling'), h('dd', {}, e.looseCoupling),
      h('dt', {}, 'Course example'), h('dd', {}, e.example),
      h('dt', {}, 'How to spot it'), h('dd.clue', {}, e.clue),
      h('dt', {}, 'Common mistake'), h('dd', {}, e.mistakes.join(' '))),
    onGuide ? h('button.link.card-guide', { type: 'button', onclick: () => onGuide(p) }, `Full guide to spotting ${p} →`) : null);
}

/** Full-screen cheat sheet overlay: one card per pattern, grouped by category. */
export async function openCheatSheet(theme: Theme = 'light', onGuide?: (p?: PatternName) => void): Promise<void> {
  const nav = h('nav', {}, ORDER.map((cat) => h('div', {}, h('b', {}, cat),
    PATTERNS.filter((p) => CATALOG[p].category === cat).map((p) => h('a', { href: `#card-${p.replace(/\s+/g, '-')}` }, p)))));
  const body = h('div.sheet-body', {}, h('p.muted', {}, 'Drawing the canonical diagrams…'));
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const overlay = h('div.sheet', { role: 'dialog', 'aria-label': 'Pattern cheat sheet' },
    h('div.sheet-head', {}, h('h2', {}, 'Pattern cheat sheet'), h('div.sheet-actions', {},
      onGuide ? h('button', { type: 'button', onclick: () => { close(); onGuide(); } }, 'Spotting guide') : null,
      h('button', { type: 'button', onclick: close }, 'Close'))),
    h('div.sheet-main', {}, nav, body));
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
  const sections: HTMLElement[] = [];
  for (const cat of ORDER) {
    const cards = await Promise.all(PATTERNS.filter((p) => CATALOG[p].category === cat).map((p) => card(p, theme, onGuide && ((x: PatternName) => { close(); onGuide(x); }))));
    sections.push(h('section', {}, h('h2.cat', {}, cat), h('div.cards', {}, cards)));
  }
  body.replaceChildren(...sections);
}
