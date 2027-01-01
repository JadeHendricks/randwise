import { MONTHS_PER_YEAR } from './money';

/**
 * The one place an annual rate becomes a monthly one.
 * - `nominal`: a lender or bank quotes the yearly rate and applies a twelfth each month.
 * - `effective`: an investment return, where twelve months compound to the yearly figure.
 */
export function monthlyRate(annualRate: number, convention: 'nominal' | 'effective'): number {
  return convention === 'nominal'
    ? annualRate / MONTHS_PER_YEAR
    : (1 + annualRate) ** (1 / MONTHS_PER_YEAR) - 1;
}

/**
 * The yearly return left after fees charged as a share of the balance. Never below 0: the
 * projections do not model money being lost.
 */
export function netOfFee(annualReturn: number, annualFee: number): number {
  // Why: with no fee the figure passes through exactly, so the engines still see bad input.
  if (annualFee <= 0) return annualReturn;
  return Math.max(0, (1 + annualReturn) * (1 - annualFee) - 1);
}

/** How far the bad and good scenarios sit from the expected return. */
export const SCENARIO_SPREAD = 0.02;
