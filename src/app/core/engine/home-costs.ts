/** What buying a home costs up front. Pure TypeScript. */
import { findBracket } from './income-tax';
import { assertAmount } from './money';
import type { TaxBracket } from './tax-tables';

/** SARS transfer duty on a property bought without VAT. */
export function transferDuty(price: number, table: readonly TaxBracket[]): number {
  assertAmount('price', price);
  const row = findBracket(price, table);
  return row.base + row.rate * (price - row.above);
}

/**
 * Rough attorney and Deeds Office costs including VAT, by property or bond value. These are NOT
 * official tariffs: they are illustrative estimates to budget with until you have a quote.
 */
const TRANSFER_COSTS = [
  [500_000, 18_000],
  [1_000_000, 25_000],
  [2_000_000, 40_000],
  [3_000_000, 52_000],
  [5_000_000, 72_000],
] as const;

const BOND_COSTS = [
  [500_000, 17_000],
  [1_000_000, 24_000],
  [2_000_000, 37_000],
  [3_000_000, 48_000],
  [5_000_000, 66_000],
] as const;

/** Straight line between the points; flat beyond the ends. */
function interpolate(table: readonly (readonly [number, number])[], value: number): number {
  const above = table.findIndex(([at]) => value <= at);
  if (above === 0) return table[0][1];
  if (above < 0) return table[table.length - 1][1];
  const [x0, y0] = table[above - 1];
  const [x1, y1] = table[above];
  return y0 + ((value - x0) / (x1 - x0)) * (y1 - y0);
}

export interface UpfrontCosts {
  readonly transferDuty: number;
  readonly transferAttorney: number;
  readonly bondRegistration: number;
  readonly deposit: number;
  readonly total: number;
}

export function upfrontCosts(
  price: number,
  deposit: number,
  table: readonly TaxBracket[],
): UpfrontCosts {
  assertAmount('price', price);
  assertAmount('deposit', deposit);
  const bond = Math.max(0, price - deposit);
  const duty = transferDuty(price, table);
  const transferAttorney = price > 0 ? interpolate(TRANSFER_COSTS, price) : 0;
  const bondRegistration = bond > 0 ? interpolate(BOND_COSTS, bond) : 0;
  const paidDown = Math.min(deposit, price);
  return {
    transferDuty: duty,
    transferAttorney,
    bondRegistration,
    deposit: paidDown,
    total: duty + transferAttorney + bondRegistration + paidDown,
  };
}
