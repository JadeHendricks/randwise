import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

import { isRecord } from '../session/restore';
import { RatesService } from './rates.service';
import { TaxYearService } from './tax-year.service';

/** Served by scripts/live-data through the dev server's proxy. */
export const LIVE_DATA_URL = '/api/live-data';

// The first read of the SARS pages takes a while; the app is already usable while it does.
const TIMEOUT_MS = 30_000;

/**
 * Where the figures in use came from. `rates-only` means SARB answered but no tax value could be
 * confirmed; `unreachable` means the helper answered with nothing usable from either.
 */
export type DataOriginKind = 'live' | 'cache' | 'rates-only' | 'unreachable' | 'offline';

export interface DataOrigin {
  readonly kind: DataOriginKind;
  /** ISO time SARS and SARB were read; null when nothing from them is in use. */
  readonly checkedAt: string | null;
}

/** Asks the local helper for today's values once, and hands them to the data services. */
@Injectable({ providedIn: 'root' })
export class LiveDataService {
  private readonly http = inject(HttpClient);
  private readonly taxYears = inject(TaxYearService);
  private readonly rates = inject(RatesService);

  private readonly state = signal<DataOrigin | null>(null);
  /** Null until the helper has answered or failed. */
  readonly origin = this.state.asReadonly();
  /** Labels of the selected year's fields that still hold the bundled value. */
  readonly fallbackFields = computed<readonly string[]>(() =>
    this.state() === null ? [] : this.taxYears.bundledFields(),
  );

  async load(): Promise<void> {
    try {
      const answer = await firstValueFrom(
        this.http.get<unknown>(LIVE_DATA_URL).pipe(timeout(TIMEOUT_MS)),
      );
      this.state.set(this.apply(answer));
    } catch {
      this.state.set({ kind: 'offline', checkedAt: null });
    }
  }

  private apply(answer: unknown): DataOrigin {
    const checkedAt = isRecord(answer) ? answer['checkedAt'] : null;
    if (!isRecord(answer) || typeof checkedAt !== 'string' || Number.isNaN(Date.parse(checkedAt))) {
      return { kind: 'offline', checkedAt: null };
    }
    const taxApplied = this.taxYears.applyLive(answer['taxYears']);
    const ratesApplied = this.rates.applyLive(answer['rates']);
    if (taxApplied) {
      return { kind: answer['source'] === 'cache' ? 'cache' : 'live', checkedAt };
    }
    return ratesApplied
      ? { kind: 'rates-only', checkedAt }
      : { kind: 'unreachable', checkedAt: null };
  }
}
