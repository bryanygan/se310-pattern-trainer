import { describe, expect, it } from 'vitest';
import { memberToString, parseMember } from '../src/model/uml';

describe('parseMember', () => {
  it('parses a private attribute', () => {
    const m = parseMember('-strategy: Strategy');
    expect(m).toMatchObject({ visibility: '-', name: 'strategy', type: 'Strategy', isStatic: false, isAbstract: false, isMethod: false });
  });

  it('parses a static attribute', () => {
    const m = parseMember('static -instance: Logger');
    expect(m).toMatchObject({ visibility: '-', name: 'instance', type: 'Logger', isStatic: true, isMethod: false });
  });

  it('parses an abstract method with params', () => {
    const m = parseMember('abstract +doSomething(x: int): double');
    expect(m).toMatchObject({ visibility: '+', name: 'doSomething', type: 'double', isAbstract: true, isMethod: true });
    expect(m.params).toEqual([{ name: 'x', type: 'int' }]);
  });

  it('parses a constructor with several params', () => {
    const m = parseMember('+Triple(val1: T, val2: T): Triple');
    expect(m.params).toEqual([{ name: 'val1', type: 'T' }, { name: 'val2', type: 'T' }]);
    expect(m.type).toBe('Triple');
  });

  it('parses generic return types', () => {
    const m = parseMember('+deserializeAll(): List<Car>');
    expect(m).toMatchObject({ name: 'deserializeAll', type: 'List<Car>', isMethod: true });
    expect(m.params).toEqual([]);
  });

  it('does not split params on commas inside generics', () => {
    const m = parseMember('+fill(map: Map<String, List<Integer>>): void');
    expect(m.params).toEqual([{ name: 'map', type: 'Map<String, List<Integer>>' }]);
  });

  it('parses a method without return type and protected/package visibility', () => {
    expect(parseMember('#step1()')).toMatchObject({ visibility: '#', name: 'step1', isMethod: true, type: undefined });
    expect(parseMember('~count: int').visibility).toBe('~');
  });

  it('rejects malformed input', () => {
    expect(() => parseMember('noVisibility: int')).toThrow();
  });
});

describe('memberToString', () => {
  const cases = [
    '-strategy: Strategy',
    'static -instance: Logger',
    'abstract +doSomething(x: int): double',
    '+Triple(val1: T, val2: T): Triple',
    '+deserializeAll(): List<Car>',
    '+fill(map: Map<String, List<Integer>>): void',
    '#step1()',
  ];
  for (const src of cases) {
    it(`round-trips ${src}`, () => {
      expect(memberToString(parseMember(src))).toBe(src.replace(/^(static |abstract )+/, ''));
    });
  }
});
