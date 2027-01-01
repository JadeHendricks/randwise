/** Assets minus liabilities. Pure TypeScript. */
import { assertAmount } from './money';

export interface NetWorthItem {
  readonly label: string;
  readonly value: number;
}

export interface NetWorth {
  readonly assets: readonly NetWorthItem[];
  readonly liabilities: readonly NetWorthItem[];
  readonly totalAssets: number;
  readonly totalLiabilities: number;
  readonly net: number;
}

/** Items of 0 are left out. */
export function netWorth(
  assets: readonly NetWorthItem[],
  liabilities: readonly NetWorthItem[],
): NetWorth {
  const clean = (items: readonly NetWorthItem[]) =>
    items.filter((item) => {
      assertAmount(item.label, item.value);
      return item.value > 0;
    });
  const held = clean(assets);
  const owed = clean(liabilities);
  const sum = (items: readonly NetWorthItem[]) => items.reduce((total, i) => total + i.value, 0);
  return {
    assets: held,
    liabilities: owed,
    totalAssets: sum(held),
    totalLiabilities: sum(owed),
    net: sum(held) - sum(owed),
  };
}
