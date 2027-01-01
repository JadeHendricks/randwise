import { Injectable, computed, inject, signal } from '@angular/core';

import { deriveAssumptions } from './assumptions';
import { DATA_SOURCE } from './data-source';
import { RatesFile } from './rates.schema';
import { validateRatesFile } from './rates.validator';

/** Validated SARB rates snapshot and the planning assumptions derived from it. In memory. */
@Injectable({ providedIn: 'root' })
export class RatesService {
  // The bundled snapshot is validated once; `applyLive` may replace it after startup.
  private readonly source = inject(DATA_SOURCE).rates;
  private readonly result = validateRatesFile(this.source.data, this.source.fileName);
  private readonly file = signal<RatesFile | null>(this.result.ok ? this.result.value : null);

  /** Null when the file failed validation. */
  readonly rates = computed(() => this.file()?.rates ?? null);
  /**
   * The date the snapshot was taken from SARB (`fetchedOn`), not any single rate's own date.
   * Each rate keeps its own `asOf` (CPI is monthly, yields lag a day). Task 11 refreshes the
   * file when this is older than 7 days.
   */
  readonly ratesAsOf = computed(() => this.file()?.fetchedOn ?? null);
  /** Null when the rates are unavailable. */
  readonly assumptions = computed(() => {
    const rates = this.rates();
    return rates ? deriveAssumptions(rates) : null;
  });
  /** Takes the snapshot read from SARB unless it is invalid or older than the one in use. */
  applyLive(data: unknown): boolean {
    const result = validateRatesFile(data, 'rates.json');
    const current = this.file();
    if (!result.ok || (current && result.value.fetchedOn < current.fetchedOn)) return false;
    this.file.set(result.value);
    return true;
  }

  readonly validationErrors = computed<readonly string[]>(() =>
    this.result.ok ? [] : this.result.errors,
  );
}
