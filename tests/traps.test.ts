import { describe, expect, it } from 'vitest';
import { DiagramBuilder } from '../src/model/diagram';
import { DOMAINS } from '../src/domains/domains';
import { Rng } from '../src/generator/rng';
import { TEMPLATES } from '../src/patterns/index';
import { TRAPS } from '../src/traps/traps';
import type { TrapKind } from '../src/model/answer';

describe('traps', () => {
  for (const kind of Object.keys(TRAPS) as TrapKind[]) {
    it(`${kind}: fails the validator of the pattern it imitates, in every domain`, () => {
      for (const dom of DOMAINS) {
        for (let s = 0; s < 20; s++) {
          const b = new DiagramBuilder();
          const { trap, guess } = TRAPS[kind].build(b, dom, new Rng(`${kind}-${dom}-${s}`));
          expect(trap.kind).toBe(kind);
          expect(trap.explanation.length).toBeGreaterThan(40);
          expect(trap.classIds.length).toBeGreaterThanOrEqual(2);
          const d = b.toDiagram();
          for (const id of trap.classIds) expect(d.classes.some((c) => c.id === id)).toBe(true);
          const inst = { id: 'fake', pattern: trap.looksLike, variant: 'classic', themeId: 'trap', roles: guess };
          const reasons = TEMPLATES[trap.looksLike].validate(d, inst);
          expect(reasons.length, `${kind}/${dom}/${s} unexpectedly validated as ${trap.looksLike}`).toBeGreaterThan(0);
        }
      }
    });
  }

  it('has all six trap kinds', () => {
    expect(Object.keys(TRAPS).sort()).toEqual(['composedOfBridge', 'constructorFactory', 'multiAlgorithmStrategy', 'overrideTemplate', 'ownCodeAdapter', 'wrapperFacade']);
  });
});
