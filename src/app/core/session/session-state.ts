import { DOCUMENT, DestroyRef, Injectable, effect, inject } from '@angular/core';

import { isRecord } from './restore';
import {
  RELOAD_PAGE,
  SESSION_STORAGE,
  STATE_KEY,
  STATE_VERSION,
  THEME_KEY,
} from './session-storage';

const SAVE_DELAY_MS = 200;

/**
 * Keeps each store's figures in sessionStorage, so they survive a reload and go when the tab
 * closes. Stores read their section once when they are created and restore it through their own
 * sanitisers; this service never trusts or interprets the contents.
 */
@Injectable({ providedIn: 'root' })
export class SessionState {
  private readonly storage = inject(SESSION_STORAGE);
  private readonly reloadPage = inject(RELOAD_PAGE);
  private readonly sections = readSections(this.storage);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private cleared = false;

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    // Why: a reload straight after typing must not lose the debounced write.
    const flush = () => this.flush();
    view?.addEventListener('pagehide', flush);
    inject(DestroyRef).onDestroy(() => {
      view?.removeEventListener('pagehide', flush);
      this.cancel();
    });
  }

  /** What was saved under `name`, or null. The values are unchecked. */
  read(name: string): Record<string, unknown> | null {
    const value = this.sections[name];
    return isRecord(value) ? value : null;
  }

  /**
   * Saves `snapshot()` under `name` whenever the signals it reads change; null removes the section.
   * Call from a constructor (it creates an effect). Does nothing when there is no storage.
   */
  keep(name: string, snapshot: () => object | null): void {
    if (this.storage) effect(() => this.write(name, snapshot()));
  }

  /** Writes any pending change now. */
  flush(): void {
    if (this.timer === null) return;
    this.cancel();
    try {
      this.storage?.setItem(
        STATE_KEY,
        JSON.stringify({ version: STATE_VERSION, sections: this.sections }),
      );
    } catch {
      // A full or blocked storage only costs persistence; the app keeps working from memory.
    }
  }

  /** Removes everything saved and reloads, so every store starts from its example again. */
  clear(): void {
    // Why the flag: the pagehide flush during the reload must not write the old figures back.
    this.cleared = true;
    this.cancel();
    try {
      this.storage?.removeItem(STATE_KEY);
      this.storage?.removeItem(THEME_KEY);
    } catch {
      // Nothing could have been saved if storage is blocked.
    }
    this.reloadPage();
  }

  private write(name: string, value: object | null): void {
    if (this.cleared || (value === null && !(name in this.sections))) return;
    if (value === null) delete this.sections[name];
    else this.sections[name] = value;
    this.cancel();
    this.timer = setTimeout(() => this.flush(), SAVE_DELAY_MS);
  }

  private cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}

/** The saved sections, or none when the value is missing, unreadable or from another version. */
function readSections(storage: Storage | null): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(STATE_KEY) ?? 'null');
    if (isRecord(parsed) && parsed['version'] === STATE_VERSION && isRecord(parsed['sections'])) {
      return { ...parsed['sections'] };
    }
  } catch {
    // Corrupt JSON: start from the defaults.
  }
  return {};
}
