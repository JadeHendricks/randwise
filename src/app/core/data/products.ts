/** The provider list and advisor thresholds in assets/data/products.json. Pure TypeScript. */
import productsFile from '../../../assets/data/products.json';
import { isIsoDate } from './tax-calendar';
import { ValidationResult, isHttpsUrl, isRecord } from './validation';

export type ProductCategory = 'tfsa' | 'ra' | 'etf' | 'money-market';

export interface Product {
  readonly id: string;
  readonly category: ProductCategory;
  readonly provider: string;
  readonly name: string;
  /** Null when the fee could not be verified. */
  readonly annualFeePercent: number | null;
  readonly feeNote: string;
  readonly source: string;
}

export interface AdvisorRules {
  readonly highDebtAbovePrimePercent: number;
  readonly starterEmergencyFund: number;
  readonly lifeCoverIncomeMultiple: number;
}

export interface ProductsFile {
  readonly checkedOn: string;
  readonly rules: AdvisorRules;
  readonly products: readonly Product[];
}

const CATEGORIES: readonly string[] = ['tfsa', 'ra', 'etf', 'money-market'];
const RULES = ['highDebtAbovePrimePercent', 'starterEmergencyFund', 'lifeCoverIncomeMultiple'];

export function validateProducts(data: unknown): ValidationResult<ProductsFile> {
  const errors: string[] = [];
  const fail = (message: string) => errors.push(`products.json: ${message}`);
  if (!isRecord(data)) return { ok: false, errors: ['products.json: is not a JSON object.'] };
  if (!isIsoDate(data['checkedOn'])) fail('checkedOn must be a date as YYYY-MM-DD.');
  const rules = data['rules'];
  for (const key of RULES) {
    const value = isRecord(rules) ? rules[key] : undefined;
    if (typeof value !== 'number' || !(value >= 0)) fail(`rules.${key} must be 0 or more.`);
  }
  const products = data['products'];
  if (!Array.isArray(products)) fail('products must be a list.');
  else {
    const ids = new Set<unknown>();
    products.forEach((p, i) => {
      const where = `products[${i}]`;
      if (!isRecord(p)) {
        fail(`${where} must be an object.`);
        return;
      }
      for (const key of ['id', 'provider', 'name', 'feeNote']) {
        if (typeof p[key] !== 'string' || !p[key]) fail(`${where}.${key} is required.`);
      }
      if (ids.has(p['id'])) fail(`${where}.id is used twice.`);
      ids.add(p['id']);
      if (!CATEGORIES.includes(p['category'] as string)) fail(`${where}.category is unknown.`);
      const fee = p['annualFeePercent'];
      if (fee !== null && (typeof fee !== 'number' || !(fee >= 0 && fee <= 10))) {
        fail(`${where}.annualFeePercent must be null or from 0 to 10.`);
      }
      if (!isHttpsUrl(p['source'])) fail(`${where}.source must be an https URL.`);
    });
  }
  return errors.length === 0
    ? { ok: true, value: data as unknown as ProductsFile }
    : { ok: false, errors };
}

const checked = validateProducts(productsFile);
// Why throw: the file ships with the app, so a bad one must fail the tests, not the person.
if (!checked.ok) throw new Error(checked.errors.join(' '));
export const PRODUCTS: ProductsFile = checked.value;
