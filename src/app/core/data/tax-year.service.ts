import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';

import { isRecord } from '../session/restore';
import { DATA_SOURCE, TODAY } from './data-source';
import { mergeTaxYear } from './merge-live';
import { pickTaxYear, toLocalIsoDate } from './tax-calendar';
import {
  TAX_YEAR_FIELD_KEYS,
  TAX_YEAR_FIELD_LABELS,
  TaxYearData,
  TaxYearFieldKey,
} from './tax-year.schema';
import { validateTaxYearFile } from './tax-year.validator';

/**
 * Validated tax-year files, which one applies today, and how trustworthy it is.
 * Reads data only through DATA_SOURCE and today only through TODAY; nothing is persisted.
 */
@Injectable({ providedIn: 'root' })
export class TaxYearService {
  /** Read once: the app does not roll over at midnight while open. */
  private readonly today = toLocalIsoDate(inject(TODAY)());

  // Bundled files, each validated once; `applyLive` may replace values after startup.
  private readonly loaded = signal(this.load());
  /** Per year, the fields that came from the live read. */
  private readonly liveFields = signal<ReadonlyMap<number, ReadonlySet<TaxYearFieldKey>>>(
    new Map(),
  );

  /** Years with a valid file, ascending. */
  readonly availableYears = computed<readonly number[]>(() => this.loaded().years);
  /** Human-readable problems from every rejected file (invalid or duplicate year). */
  readonly validationErrors = computed<readonly string[]>(() => this.loaded().errors);

  private readonly selection = linkedSignal<number | null>(
    () => pickTaxYear(this.availableYears(), this.today)?.year ?? null,
  );
  /** The year in use: today's by default, or the one chosen with `select()`. Null if no valid file. */
  readonly selectedYear = this.selection.asReadonly();

  readonly taxYear = computed<TaxYearData | null>(() => {
    const year = this.selectedYear();
    return year === null ? null : (this.loaded().byYear.get(year) ?? null);
  });
  /** True when no file covers today, so a nearby year's rules are used instead. */
  readonly isFallback = computed(() => {
    const pick = pickTaxYear(this.availableYears(), this.today);
    return pick !== null && this.selectedYear() === pick.year && pick.fallback;
  });
  /** Today is after the selected year's last day (28/29 Feb): its rules are out of date. */
  readonly isStale = computed(() => {
    const data = this.taxYear();
    return data !== null && this.today > data.period.end;
  });
  readonly isDraft = computed(() => this.taxYear()?.status === 'draft');
  /** Labels of fields whose values could not be confirmed for this tax year. */
  readonly carriedForwardFields = computed<readonly string[]>(() => {
    const data = this.taxYear();
    if (data === null) return [];
    return TAX_YEAR_FIELD_KEYS.filter((key) => data[key].carriedForward).map(
      (key) => TAX_YEAR_FIELD_LABELS[key],
    );
  });

  /** Labels of the selected year's fields that did not come from the live read. */
  readonly bundledFields = computed<readonly string[]>(() => {
    const year = this.selectedYear();
    const live = year === null ? undefined : this.liveFields().get(year);
    return TAX_YEAR_FIELD_KEYS.filter((key) => !live?.has(key)).map(
      (key) => TAX_YEAR_FIELD_LABELS[key],
    );
  });

  /**
   * Takes the `{ [year]: file }` read from SARS. Bundled years are merged field by field; a year
   * that is not bundled is added if it validates. Anything else is ignored. Returns whether any
   * value was used.
   */
  applyLive(taxYears: unknown): boolean {
    if (!isRecord(taxYears)) return false;
    const byYear = new Map(this.loaded().byYear);
    const live = new Map<number, ReadonlySet<TaxYearFieldKey>>();
    for (const [name, file] of Object.entries(taxYears)) {
      const bundled = byYear.get(Number(name));
      if (bundled) {
        const { data, confirmed } = mergeTaxYear(bundled, file);
        if (confirmed.length === 0) continue;
        byYear.set(bundled.taxYear, data);
        live.set(bundled.taxYear, new Set(confirmed));
        continue;
      }
      const added = validateTaxYearFile(file, `${name}.json`);
      if (!added.ok) continue;
      const confirmed = TAX_YEAR_FIELD_KEYS.filter((key) => !added.value[key].carriedForward);
      if (confirmed.length === 0) continue;
      byYear.set(added.value.taxYear, added.value);
      live.set(added.value.taxYear, new Set(confirmed));
    }
    if (live.size === 0) return false;
    const years = [...byYear.keys()].sort((a, b) => a - b);
    this.liveFields.set(live);
    this.loaded.update(({ errors }) => ({ byYear, years, errors }));
    return true;
  }

  /** Switches year. Years without a valid file are ignored. */
  select(year: number): void {
    if (this.availableYears().includes(year)) {
      this.selection.set(year);
    }
  }

  private load() {
    const byYear = new Map<number, TaxYearData>();
    const errors: string[] = [];
    for (const file of inject(DATA_SOURCE).taxYears) {
      const result = validateTaxYearFile(file.data, file.fileName);
      if (!result.ok) {
        errors.push(...result.errors);
      } else if (byYear.has(result.value.taxYear)) {
        errors.push(
          `${file.fileName}: tax year ${result.value.taxYear} is already provided by another file, so this one is ignored.`,
        );
      } else {
        byYear.set(result.value.taxYear, result.value);
      }
    }
    const years = [...byYear.keys()].sort((a, b) => a - b);
    return { byYear, years, errors };
  }
}
