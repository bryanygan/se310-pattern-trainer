import { describe, expect, it } from 'vitest';
import { CLASSES, EDGES, GUIDE_PATTERNS } from '../src/guide/data';
import { memberText, rolesByClass } from '../src/guide/model';
import { FOUND_ORDER, PARTS, STEPS, edgeKey } from '../src/guide/walkthrough';

const ids = new Set(CLASSES.map((c) => c.id));
const byId = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
const edgeKeys = new Set(EDGES.flatMap((e) => edgeKey(e.from, e.to, e.kind)));

describe('walkthrough content', () => {
  it('confirms each of the 13 patterns exactly once', () => {
    expect([...FOUND_ORDER].sort()).toEqual(GUIDE_PATTERNS.map((p) => p.id).sort());
  });

  it('has unique step ids and only known parts, in order', () => {
    expect(new Set(STEPS.map((s) => s.id)).size).toBe(STEPS.length);
    const order = STEPS.map((s) => PARTS.indexOf(s.part as (typeof PARTS)[number]));
    expect(order.every((p) => p >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('only names classes, edges and members that exist on the blueprint', () => {
    for (const s of STEPS) {
      const frame = s.frame === 'all' ? [] : s.frame ?? [];
      for (const id of [...(s.show ?? []), ...(s.context ?? []), ...frame, ...Object.keys(s.tags ?? {})]) expect(ids.has(id), `${s.id} → ${id}`).toBe(true);
      for (const k of [...(s.edges ?? []), ...Object.keys(s.edgeTags ?? {})]) expect(edgeKeys.has(k), `${s.id} edge ${k}`).toBe(true);
      for (const [id, subs] of Object.entries(s.marks ?? {})) {
        for (const sub of subs) expect(byId[id].members.some((m) => memberText(m).includes(sub)), `${s.id}: ${id} has "${sub}"`).toBe(true);
      }
    }
  });

  it('outlines every class that plays a role in the pattern a step confirms', () => {
    const roles = rolesByClass(GUIDE_PATTERNS);
    for (const s of STEPS.filter((x) => x.pattern)) {
      const members = Object.entries(roles).filter(([, r]) => r.some((x) => x.pattern === s.pattern)).map(([id]) => id);
      for (const id of members) expect(s.show, `${s.id} shows ${id}`).toContain(id);
    }
  });

  it('gives every pattern step the full reasoning', () => {
    for (const s of STEPS.filter((x) => x.pattern)) {
      expect(s.see?.length, s.id).toBeGreaterThanOrEqual(3);
      expect(s.infer?.length, s.id).toBeGreaterThanOrEqual(1);
      expect(s.ruleOut?.length, s.id).toBeGreaterThanOrEqual(1);
      expect(s.watch?.length, s.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('closes its backticks and bold markers', () => {
    for (const s of STEPS) {
      const text = [s.intro, s.after ?? '', ...(s.plan ?? []), ...(s.see ?? []), ...(s.infer ?? []), ...(s.ruleOut ?? []), ...(s.watch ?? []), ...(s.table?.rows.flat() ?? [])];
      for (const t of text) {
        expect((t.match(/`/g) ?? []).length % 2, `${s.id}: ${t}`).toBe(0);
        expect((t.match(/\*\*/g) ?? []).length % 2, `${s.id}: ${t}`).toBe(0);
      }
    }
  });
});
