import { beforeEach, describe, expect, it } from 'vitest';
import { loadThemeChoice, resolveTheme, saveThemeChoice, toggledChoice } from '../src/ui/theme';
import { INSTANCE_PALETTE, instanceColors } from '../src/ui/study';
import type { Diagram } from '../src/model/answer';

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

describe('theme', () => {
  beforeEach(() => { (globalThis as any).localStorage = new FakeStorage(); });

  it('follows the system setting until the user picks one', () => {
    expect(loadThemeChoice()).toBe('system');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('toggling flips the visible theme and is remembered', () => {
    expect(toggledChoice('system', true)).toBe('light');
    expect(toggledChoice('system', false)).toBe('dark');
    expect(toggledChoice('dark', false)).toBe('light');
    saveThemeChoice('dark');
    expect(loadThemeChoice()).toBe('dark');
  });

  it('ignores corrupt stored values and storage errors', () => {
    (globalThis as any).localStorage.setItem('se310-trainer-theme', 'purple');
    expect(loadThemeChoice()).toBe('system');
    (globalThis as any).localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    expect(loadThemeChoice()).toBe('system');
    expect(() => saveThemeChoice('dark')).not.toThrow();
  });

  it('dark mode uses brighter pattern outline colours than light mode', () => {
    const d = { answerKey: { instances: [{ id: 'a' }, { id: 'b' }], traps: [] } } as unknown as Diagram;
    const light = instanceColors(d, 'light');
    const dark = instanceColors(d, 'dark');
    expect(light.a).toBe(INSTANCE_PALETTE[0]);
    expect(dark.a).not.toBe(light.a);
    const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114; };
    expect(lum(dark.a)).toBeGreaterThan(lum(light.a));
  });
});
