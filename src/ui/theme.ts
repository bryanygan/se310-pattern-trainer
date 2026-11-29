import type { Theme } from '../render/svg';

/** 'system' follows the OS / browser setting; 'light' and 'dark' are explicit choices. */
export type ThemeChoice = 'system' | Theme;

const KEY = 'se310-trainer-theme';

export function loadThemeChoice(): ThemeChoice {
  try {
    const v = (globalThis as { localStorage?: Storage }).localStorage?.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function saveThemeChoice(c: ThemeChoice): void {
  try {
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (c === 'system') ls?.removeItem(KEY);
    else ls?.setItem(KEY, c);
  } catch {
    /* storage blocked: the choice just won't persist */
  }
}

export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): Theme {
  return choice === 'system' ? (prefersDark ? 'dark' : 'light') : choice;
}

/** The toggle always flips what the user currently sees, and from then on remembers it. */
export function toggledChoice(choice: ThemeChoice, prefersDark: boolean): Theme {
  return resolveTheme(choice, prefersDark) === 'dark' ? 'light' : 'dark';
}
