import { InjectionToken } from '@angular/core';

/** Every calculator's figures, under one versioned key. Bump both together when the shape changes. */
export const STATE_KEY = 'randwise:v1';
export const STATE_VERSION = 1;

/** The theme has its own key: the inline script in index.html reads it before the app loads. */
export const THEME_KEY = 'randwise:theme';

/**
 * Where figures are kept across a reload; null keeps them in memory only. The default is null so
 * tests never share state: app.config.ts provides the browser's sessionStorage.
 */
export const SESSION_STORAGE = new InjectionToken<Storage | null>('SESSION_STORAGE', {
  providedIn: 'root',
  factory: () => null,
});

export const RELOAD_PAGE = new InjectionToken<() => void>('RELOAD_PAGE', {
  providedIn: 'root',
  factory: () => () => window.location.reload(),
});

/** The browser's sessionStorage, or null where it is blocked (reading the property can throw). */
export function browserSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
