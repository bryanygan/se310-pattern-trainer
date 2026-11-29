import { memberToString, type ClassNode } from '../model/uml';

/**
 * Deterministic text metrics from the Helvetica/Arial AFM width tables (units per 1000 em).
 * The renderer uses Arial/Helvetica (Liberation Sans is metric-compatible), so layout in Node
 * tests and drawing in the browser agree.
 */
const REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

export type FontKind = 'member' | 'name' | 'note' | 'stereo' | 'label';

export const FONT: Record<FontKind, { size: number; bold: boolean }> = {
  member: { size: 12, bold: false },
  name: { size: 13, bold: true },
  note: { size: 11, bold: false },
  stereo: { size: 11, bold: false },
  label: { size: 10, bold: false },
};

export const FONT_FAMILY = 'Arial, Helvetica, "Liberation Sans", sans-serif';

export function textWidth(s: string, kind: FontKind): number {
  const { size, bold } = FONT[kind];
  const table = bold ? BOLD : REG;
  let units = 0;
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    units += code >= 32 && code <= 126 ? table[code - 32] : 600;
  }
  // 3% safety margin for font substitution and sub-pixel rounding
  return (units / 1000) * size * 1.03;
}

export const LINE_H = 16;
export const NOTE_LINE_H = 14;
export const PAD_X = 8;
const MIN_W = 100;
const EMPTY_COMP = 10;

export function memberLines(c: ClassNode): string[] {
  return [...c.attributes, ...c.methods].map(memberToString);
}

export interface BoxSize { w: number; h: number; nameH: number; attrH: number; methH: number }

export function classBoxSize(c: ClassNode): BoxSize {
  const nameLines = c.kind === 'interface' ? 2 : 1;
  const nameH = 6 + nameLines * LINE_H + 2;
  const attrH = c.attributes.length ? 4 + c.attributes.length * LINE_H : EMPTY_COMP;
  const methH = c.methods.length ? 4 + c.methods.length * LINE_H : EMPTY_COMP;
  const widths = [
    textWidth(c.name, 'name'),
    c.kind === 'interface' ? textWidth('«interface»', 'stereo') : 0,
    ...memberLines(c).map((l) => textWidth(l, 'member')),
  ];
  const w = Math.ceil(Math.max(MIN_W, Math.max(...widths) + 2 * PAD_X + 4));
  return { w, h: nameH + attrH + methH, nameH, attrH, methH };
}

export function noteSize(text: string): { w: number; h: number } {
  const lines = text.split('\n');
  const w = Math.ceil(Math.max(60, ...lines.map((l) => textWidth(l, 'note'))) + 2 * PAD_X + 10);
  return { w, h: lines.length * NOTE_LINE_H + 12 };
}

export const LOLLIPOP_R = 9;
