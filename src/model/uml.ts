export type Visibility = '+' | '-' | '#' | '~';

export interface Param { name: string; type: string }

export interface Member {
  visibility: Visibility;
  name: string;
  params?: Param[];
  type?: string;
  isStatic: boolean;
  isAbstract: boolean;
  isMethod: boolean;
}

export type ClassKind = 'class' | 'abstract' | 'interface';

export interface ClassNode {
  id: string;
  name: string;
  kind: ClassKind;
  attributes: Member[];
  methods: Member[];
}

export type RelKind =
  | 'generalization' | 'realization' | 'aggregation' | 'composition'
  | 'association' | 'dependency' | 'selfAssociation';

/**
 * Direction conventions: generalization/realization from=child to=parent;
 * aggregation/composition from=whole (diamond end) to=part; dependency/association from=user to=used.
 */
export interface Relation {
  id: string;
  kind: RelKind;
  from: string;
  to: string;
  fromMult?: string;
  toMult?: string;
  label?: string;
}

export interface Note { id: string; text: string; attachedTo?: string }
export interface Lollipop { id: string; name: string; realizedBy: string[] }
/** A UML package frame (e.g. a Facade's "Complex System"). */
export interface Package { id: string; name: string; classIds: string[] }

/** Split on commas that are not nested inside <...> or (...). */
function splitTopLevel(s: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '<' || ch === '(') depth++;
    if (ch === '>' || ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

/**
 * Grammar: `[static ][abstract ]<vis><name>[(<p>: <T>, ...)][: <Type>]`.
 * Throws on input without a visibility symbol.
 */
export function parseMember(src: string): Member {
  let s = src.trim();
  let isStatic = false, isAbstract = false;
  for (;;) {
    if (s.startsWith('static ')) { isStatic = true; s = s.slice(7).trimStart(); continue; }
    if (s.startsWith('abstract ')) { isAbstract = true; s = s.slice(9).trimStart(); continue; }
    break;
  }
  const vis = s[0];
  if (vis !== '+' && vis !== '-' && vis !== '#' && vis !== '~') {
    throw new Error(`member needs a visibility symbol: "${src}"`);
  }
  s = s.slice(1);
  const paren = s.indexOf('(');
  const colon = s.indexOf(':');
  if (paren !== -1 && (colon === -1 || paren < colon)) {
    // method: find the matching close paren
    let depth = 0, close = -1;
    for (let i = paren; i < s.length; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') { depth--; if (depth === 0) { close = i; break; } }
    }
    if (close === -1) throw new Error(`unbalanced parentheses: "${src}"`);
    const name = s.slice(0, paren).trim();
    const params = splitTopLevel(s.slice(paren + 1, close)).map((p) => {
      const i = p.indexOf(':');
      if (i === -1) throw new Error(`param needs a type: "${p}" in "${src}"`);
      return { name: p.slice(0, i).trim(), type: p.slice(i + 1).trim() };
    });
    const rest = s.slice(close + 1).trim();
    const type = rest.startsWith(':') ? rest.slice(1).trim() : undefined;
    if (!name) throw new Error(`method needs a name: "${src}"`);
    return { visibility: vis, name, params, type, isStatic, isAbstract, isMethod: true };
  }
  const name = (colon === -1 ? s : s.slice(0, colon)).trim();
  const type = colon === -1 ? undefined : s.slice(colon + 1).trim();
  if (!name) throw new Error(`attribute needs a name: "${src}"`);
  return { visibility: vis, name, type, isStatic, isAbstract, isMethod: false };
}

/** Display text (static/abstract are styling, so they are not part of the text). */
export function memberToString(m: Member): string {
  let s = `${m.visibility}${m.name}`;
  if (m.isMethod) s += `(${(m.params ?? []).map((p) => `${p.name}: ${p.type}`).join(', ')})`;
  if (m.type) s += `: ${m.type}`;
  return s;
}
