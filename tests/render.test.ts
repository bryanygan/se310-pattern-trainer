// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { PALETTES, renderDiagram } from '../src/render/svg';
import { layoutDiagram } from '../src/layout/elk';
import { DiagramBuilder } from '../src/model/diagram';
import type { Diagram } from '../src/model/answer';

async function sample() {
  const b = new DiagramBuilder();
  const comp = b.addClass('Component', 'abstract', [], ['abstract +operation(): void']);
  const iface = b.addClass('Printable', 'interface', [], ['+print(): void']);
  const conc = b.addClass('Leaf', 'class', ['static -count: int', '-name: String'], ['+operation(): void', '+print(): void']);
  const whole = b.addClass('Whole', 'class', [], []);
  const g = b.relate('generalization', conc, comp);
  const re = b.relate('realization', conc, iface);
  const ag = b.relate('aggregation', whole, comp, { toMult: '0..*' });
  const co = b.relate('composition', whole, conc);
  const dep = b.relate('dependency', whole, iface, { label: 'asks' });
  b.note('hello\nworld', conc);
  const inst = { id: 'i1', pattern: 'Composite' as const, variant: 'tree', themeId: 'x', roles: { [comp]: 'Component', [conc]: 'Leaf', [whole]: 'Composite' } };
  const d: Diagram = b.toDiagram({ answerKey: { instances: [inst], traps: [] } });
  const l = await layoutDiagram(d);
  return { d, l, ids: { comp, iface, conc, whole, g, re, ag, co, dep } };
}

const pathFor = (svg: SVGSVGElement, relId: string) => svg.querySelector(`[data-rel-id="${relId}"]`)!;

describe('renderDiagram', () => {
  it('puts the right heads on the right ends', async () => {
    const { d, l, ids } = await sample();
    const svg = renderDiagram(d, l);
    const heads = (id: string) => [...pathFor(svg, id).parentElement!.querySelectorAll('[data-head]')].map((h) => h.getAttribute('data-head'));
    const dashed = (id: string) => pathFor(svg, id).getAttribute('stroke-dasharray');
    expect(heads(ids.g)).toEqual(['triangle']);
    expect(dashed(ids.g)).toBeNull();
    expect(heads(ids.re)).toEqual(['triangle']);
    expect(dashed(ids.re)).toBeTruthy();
    expect(heads(ids.ag)).toEqual(['diamond-open']);
    expect(heads(ids.co)).toEqual(['diamond-filled']);
    expect(heads(ids.dep)).toEqual(['arrow']);
    expect(dashed(ids.dep)).toBeTruthy();
  });

  it('places each head at the correct end of its edge', async () => {
    const { d, l, ids } = await sample();
    const svg = renderDiagram(d, l);
    const tipOf = (id: string) => {
      const dAttr = pathFor(svg, id).parentElement!.querySelector('[data-head]')!.getAttribute('d')!;
      const m = dAttr.match(/M(-?[\d.]+),(-?[\d.]+)/)!;
      return { x: +m[1], y: +m[2] };
    };
    const near = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y) < 1;
    // generalization triangle tip sits on the parent end (last point); diamond tip on the whole end (first point)
    expect(near(tipOf(ids.g), l.edges[ids.g][l.edges[ids.g].length - 1])).toBe(true);
    expect(near(tipOf(ids.ag), l.edges[ids.ag][0])).toBe(true);
    expect(near(tipOf(ids.dep), l.edges[ids.dep][l.edges[ids.dep].length - 1])).toBe(true);
  });

  it('styles members: static underlined, abstract italic, interface stereotype', async () => {
    const { d, l, ids } = await sample();
    const svg = renderDiagram(d, l);
    const leaf = svg.querySelector(`[data-class-id="${ids.conc}"]`)!;
    const count = [...leaf.querySelectorAll('text')].find((t) => t.textContent === '-count: int')!;
    expect(count.getAttribute('data-static')).toBe('true');
    expect(leaf.querySelectorAll('.underline')).toHaveLength(1);
    const comp = svg.querySelector(`[data-class-id="${ids.comp}"]`)!;
    const op = [...comp.querySelectorAll('text')].find((t) => t.textContent === '+operation(): void')!;
    expect(op.getAttribute('font-style')).toBe('italic');
    const name = [...comp.querySelectorAll('text')].find((t) => t.textContent === 'Component')!;
    expect(name.getAttribute('font-style')).toBe('italic');
    expect(name.getAttribute('font-weight')).toBe('bold');
    expect(name.getAttribute('text-anchor')).toBe('middle');
    const iface = svg.querySelector(`[data-class-id="${ids.iface}"]`)!;
    expect(iface.textContent).toContain('«interface»');
  });

  it('draws multiplicities and relation labels', async () => {
    const { d, l } = await sample();
    const svg = renderDiagram(d, l);
    const texts = [...svg.querySelectorAll('text')].map((t) => t.textContent);
    expect(texts).toContain('0..*');
    expect(texts).toContain('asks');
  });

  it('draws notes with their text lines', async () => {
    const { d, l } = await sample();
    const svg = renderDiagram(d, l);
    const note = svg.querySelector('[data-note-id]')!;
    expect([...note.querySelectorAll('text')].map((t) => t.textContent)).toEqual(['hello', 'world']);
  });

  it('study overlay adds one role note per (class, role) and outlines', async () => {
    const { d, l } = await sample();
    const svg = renderDiagram(d, l, { study: { instanceColors: { i1: '#d33' }, showRoleNotes: true, showTraps: true } });
    expect(svg.querySelectorAll('.role-note')).toHaveLength(3);
    expect(svg.querySelectorAll('.instance-outline').length).toBeGreaterThanOrEqual(3);
    expect(svg.textContent).toContain('Leaf');
  });

  it('user tags render as badges', async () => {
    const { d, l, ids } = await sample();
    const svg = renderDiagram(d, l, { userTags: { [ids.conc]: [{ pattern: 'Composite', instance: 1, role: 'Leaf' }] } });
    expect(svg.querySelectorAll('.user-tag')).toHaveLength(1);
  });

  it('progress status marks user-tag badges right or wrong', async () => {
    const { d, l, ids } = await sample();
    const svg = renderDiagram(d, l, { userTags: {
      [ids.conc]: [{ pattern: 'Composite', instance: 1, role: 'Leaf', status: 'right' }],
      [ids.comp]: [{ pattern: 'Composite', instance: 1, role: 'Leaf', status: 'wrong' }],
    } });
    const tags = [...svg.querySelectorAll('.user-tag')];
    expect(tags.map((t) => t.getAttribute('data-status')).sort()).toEqual(['right', 'wrong']);
    expect(tags.find((t) => t.getAttribute('data-status') === 'right')!.textContent).toMatch(/^✓/);
    expect(tags.find((t) => t.getAttribute('data-status') === 'wrong')!.textContent).toMatch(/^✗/);
  });

  it('dark theme recolours canvas, boxes, lines and text; light theme keeps the StarUML look', async () => {
    const { d, l, ids } = await sample();
    const light = renderDiagram(d, l);
    const dark = renderDiagram(d, l, { theme: 'dark' });
    const box = (svg: SVGSVGElement) => svg.querySelector(`[data-class-id="${ids.conc}"] .cls-box`)!;
    expect(box(light).getAttribute('fill')).toBe(PALETTES.light.box);
    expect(PALETTES.light.box).toBe('#fff');
    expect(box(dark).getAttribute('fill')).toBe(PALETTES.dark.box);
    expect(box(dark).getAttribute('stroke')).toBe(PALETTES.dark.ink);
    expect(dark.querySelector('.bg')!.getAttribute('fill')).toBe(PALETTES.dark.canvas);
    const texts = [...dark.querySelectorAll(`[data-class-id="${ids.conc}"] text`)];
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(t.getAttribute('fill')).toBe(PALETTES.dark.text);
    expect(pathFor(dark, ids.g).getAttribute('stroke')).toBe(PALETTES.dark.ink);
    // the hollow triangle stays hollow (filled with the box colour), not black
    const tri = pathFor(dark, ids.g).parentElement!.querySelector('[data-head]')!;
    expect(tri.getAttribute('fill')).toBe(PALETTES.dark.box);
  });

  it('patterns-only labels: one chip per shown instance, naming just the pattern', async () => {
    const { d, l } = await sample();
    const study = { instanceColors: { i1: '#123456' }, showRoleNotes: false, showTraps: false, showPatternLabels: true };
    const svg = renderDiagram(d, l, { study });
    const labels = [...svg.querySelectorAll('.pattern-label')];
    expect(labels.map((g) => g.textContent)).toEqual(['Composite']);
    expect(svg.querySelectorAll('.role-note').length).toBe(0);
    const none = renderDiagram(d, l, { study: { ...study, instances: [] } });
    expect(none.querySelectorAll('.pattern-label, .instance-outline').length).toBe(0);
  });
});
