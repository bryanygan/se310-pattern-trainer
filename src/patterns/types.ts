import type { Domain } from '../domains/domains';
import type { Diagram, PatternInstance, PatternName } from '../model/answer';
import type { DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';

export interface Theme {
  id: string;
  /** Domains this theme fits. Empty = canonical theme (cheat sheet only, never generated). */
  domains: Domain[];
}

export interface BuildResult {
  instance: PatternInstance;
  /** role → classId of classes weave may merge with backbone classes. */
  ports: Partial<Record<string, string>>;
}

export interface PatternTemplate<T extends Theme = Theme> {
  name: PatternName;
  variants: readonly string[];
  themes: readonly T[];
  /** Variants this theme can build (some variants need optional theme data). */
  variantsFor(theme: T): string[];
  build(b: DiagramBuilder, theme: T, rng: Rng, variant: string): BuildResult;
  /** Empty array = valid; otherwise human-readable reasons. */
  validate(d: Diagram, inst: PatternInstance): string[];
}
