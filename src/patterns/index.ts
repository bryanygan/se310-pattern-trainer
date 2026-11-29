import type { PatternName } from '../model/answer';
import type { PatternTemplate, Theme } from './types';
import { strategy } from './strategy';
import { bridge } from './bridge';
import { adapter } from './adapter';
import { facade } from './facade';
import { factoryMethod } from './factoryMethod';
import { abstractFactory } from './abstractFactory';
import { builderPattern } from './builder';
import { singleton } from './singleton';
import { decorator } from './decorator';
import { observer } from './observer';
import { composite } from './composite';
import { iteratorPattern } from './iterator';
import { command } from './command';
import { templateMethod } from './templateMethod';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTemplate = PatternTemplate<any> & PatternTemplate<Theme>;

export const TEMPLATES: Record<PatternName, AnyTemplate> = {
  'Strategy': strategy,
  'Bridge': bridge,
  'Adapter': adapter,
  'Facade': facade,
  'Factory Method': factoryMethod,
  'Abstract Factory': abstractFactory,
  'Builder': builderPattern,
  'Singleton': singleton,
  'Decorator': decorator,
  'Observer': observer,
  'Composite': composite,
  'Iterator': iteratorPattern,
  'Command': command,
  'Template Method': templateMethod,
};
