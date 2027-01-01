import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';

import { SESSION_STORAGE, THEME_KEY } from '../session/session-storage';
import { MediaQueries } from './media-queries';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

/**
 * Holds the theme preference (kept for the tab's session) and mirrors the resolved theme onto
 * <html data-theme>. "system" follows prefers-color-scheme.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly media = inject(MediaQueries);
  private readonly storage = inject(SESSION_STORAGE);
  private readonly state = signal<ThemePreference>(savedPreference(this.storage));

  readonly preference = this.state.asReadonly();
  readonly resolved = computed<ResolvedTheme>(() => {
    const preference = this.state();
    if (preference === 'system') {
      return this.media.prefersDark() ? 'dark' : 'light';
    }
    return preference;
  });

  constructor() {
    effect(() => {
      const theme = this.resolved();
      this.root.dataset['theme'] = theme;
      // Keeps native controls (scrollbars, number spinners) in step with the theme.
      this.root.style.colorScheme = theme;
    });
  }

  setPreference(preference: ThemePreference): void {
    this.state.set(preference);
    try {
      this.storage?.setItem(THEME_KEY, preference);
    } catch {
      // Blocked storage: the choice lasts until the reload.
    }
  }
}

function savedPreference(storage: Storage | null): ThemePreference {
  try {
    const saved = storage?.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
}
