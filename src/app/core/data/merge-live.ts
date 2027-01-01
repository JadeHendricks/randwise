/**
 * Combines a bundled tax-year file with the one read live from SARS, field by field. A live value
 * is used only when SARS confirmed it and the result still passes the app's own validation.
 */
import { TAX_YEAR_FIELD_KEYS, TaxYearData, TaxYearFieldKey } from './tax-year.schema';
import { validateTaxYearFile } from './tax-year.validator';
import { isRecord } from '../session/restore';

// The brackets, rebates and thresholds cross-check each other, so they move as one.
const TRIO: readonly TaxYearFieldKey[] = ['incomeTaxBrackets', 'rebates', 'thresholds'];
const UNITS: readonly (readonly TaxYearFieldKey[])[] = [
  TRIO,
  ...TAX_YEAR_FIELD_KEYS.filter((key) => !TRIO.includes(key)).map((key) => [key]),
];

export interface MergedTaxYear {
  readonly data: TaxYearData;
  /** The fields whose value came from the live read. */
  readonly confirmed: readonly TaxYearFieldKey[];
}

export function mergeTaxYear(bundled: TaxYearData, live: unknown): MergedTaxYear {
  const unchanged = { data: bundled, confirmed: [] };
  if (!isRecord(live) || live['taxYear'] !== bundled.taxYear) return unchanged;
  let data = bundled;
  const confirmed: TaxYearFieldKey[] = [];
  for (const unit of UNITS) {
    const fields = unit.map((key) => live[key]);
    if (!fields.every((field) => isRecord(field) && field['carriedForward'] === false)) continue;
    const candidate = withFields(data, unit, fields, live['verifiedOn']);
    const checked = validateTaxYearFile(candidate, `${bundled.taxYear}.json`);
    if (!checked.ok) continue;
    data = checked.value;
    confirmed.push(...unit);
  }
  return confirmed.length > 0 ? { data, confirmed } : unchanged;
}

/** `data` with the unit's fields swapped for the live ones, and its sources brought up to date. */
function withFields(
  data: TaxYearData,
  unit: readonly TaxYearFieldKey[],
  fields: readonly unknown[],
  verifiedOn: unknown,
): unknown {
  const next: Record<string, unknown> = { ...data, verifiedOn };
  unit.forEach((key, i) => (next[key] = fields[i]));
  const sources = TAX_YEAR_FIELD_KEYS.map((key) => (next[key] as { source?: unknown }).source);
  next['sources'] = [...new Set([...data.sources, ...sources])];
  return next;
}
