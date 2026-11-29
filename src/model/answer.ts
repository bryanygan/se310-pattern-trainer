import type { Domain } from '../domains/domains';
import type { ClassNode, Lollipop, Note, Package, Relation } from './uml';

export const PATTERNS = [
  'Facade', 'Adapter', 'Strategy', 'Bridge', 'Factory Method', 'Abstract Factory', 'Decorator',
  'Observer', 'Singleton', 'Iterator', 'Command', 'Builder', 'Template Method', 'Composite',
] as const;

export type PatternName = (typeof PATTERNS)[number];

/** Role names exactly as taught in the course (spec §4); these are what the quiz grades. */
export const ROLES: Record<PatternName, readonly string[]> = {
  'Facade': ['Client', 'Facade', 'Subsystem'],
  'Adapter': ['Client', 'Target', 'Adapter', 'Adaptee'],
  'Strategy': ['Context', 'Strategy', 'Concrete Strategy', 'Client'],
  'Bridge': ['Abstraction', 'Refined Abstraction', 'Implementor', 'Concrete Implementor', 'Client'],
  'Factory Method': ['Creator', 'Concrete Creator', 'Product', 'Concrete Product', 'Client'],
  'Abstract Factory': ['Client', 'Abstract Factory', 'Concrete Factory', 'Abstract Product', 'Concrete Product'],
  'Decorator': ['Component', 'Concrete Component', 'Decorator', 'Concrete Decorator', 'Client'],
  'Observer': ['Subject', 'Concrete Subject', 'Observer', 'Concrete Observer', 'Client'],
  'Singleton': ['Singleton', 'Client'],
  'Iterator': ['Client', 'Iterator', 'Concrete Iterator', 'Aggregate', 'Concrete Aggregate'],
  'Command': ['Client', 'Invoker', 'Command', 'Concrete Command', 'Receiver'],
  'Builder': ['Client', 'Director', 'Builder', 'Concrete Builder', 'Product'],
  'Template Method': ['Abstract Class', 'Concrete Class'],
  'Composite': ['Client', 'Component', 'Leaf', 'Composite'],
};

/** Roles that a valid instance may legitimately omit. */
export const OPTIONAL_ROLES: readonly string[] = ['Client', 'Concrete Subject', 'Concrete Creator'];

export interface PatternInstance {
  id: string;
  pattern: PatternName;
  variant: string;
  themeId: string;
  /** classId → role */
  roles: Record<string, string>;
}

export type TrapKind =
  | 'wrapperFacade' | 'ownCodeAdapter' | 'multiAlgorithmStrategy'
  | 'composedOfBridge' | 'constructorFactory' | 'overrideTemplate';

export interface Trap {
  id: string;
  kind: TrapKind;
  looksLike: PatternName;
  classIds: string[];
  explanation: string;
  /** The roles a student would wrongly assign; the imitated pattern's validator must reject them. */
  guess?: Record<string, string>;
}

export interface AnswerKey { instances: PatternInstance[]; traps: Trap[] }

export interface Diagram {
  classes: ClassNode[];
  relations: Relation[];
  notes: Note[];
  lollipops: Lollipop[];
  packages: Package[];
  answerKey: AnswerKey;
  seed: string;
  domain: Domain;
}
