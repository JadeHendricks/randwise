/**
 * Paying off debts. Interest is a yearly rate applied a twelfth at a time. Every debt gets its
 * minimum; everything spare goes to one target debt, and a cleared debt's minimum joins the spare.
 * Pure TypeScript.
 */
import { assertAmount } from './money';
import { monthlyRate } from './rates';

export const DEBT_HORIZON_MONTHS = 600;

/** `avalanche` clears the highest rate first; `snowball` the smallest balance. */
export type DebtStrategy = 'avalanche' | 'snowball';

export interface DebtInput {
  readonly id: number;
  readonly balance: number;
  /** Yearly rate as a fraction. */
  readonly annualRate: number;
  readonly minimumMonthly: number;
}

export interface DebtPlan {
  /** Months until nothing is owed; null if that does not happen within the horizon. */
  readonly months: number | null;
  readonly totalInterest: number;
  /** Debt ids in the order they are cleared, with the month each one goes. */
  readonly payoffs: readonly { readonly id: number; readonly month: number }[];
  /** What is still owed at the end of each month, from month 0. */
  readonly balances: readonly number[];
}

const DUST = 0.005;

export function debtPlan(
  debts: readonly DebtInput[],
  extraMonthly: number,
  strategy: DebtStrategy | 'minimums',
): DebtPlan {
  assertAmount('extraMonthly', extraMonthly);
  for (const debt of debts) {
    assertAmount('balance', debt.balance);
    assertAmount('annualRate', debt.annualRate);
    assertAmount('minimumMonthly', debt.minimumMonthly);
  }
  const open = debts.filter((d) => d.balance > DUST).map((d) => ({ ...d }));
  // With 'minimums' nothing rolls over, which is what happens if you only pay what is asked.
  const order = [...open].sort((a, b) =>
    strategy === 'snowball'
      ? a.balance - b.balance || b.annualRate - a.annualRate
      : b.annualRate - a.annualRate || a.balance - b.balance,
  );
  const budget = open.reduce((sum, d) => sum + d.minimumMonthly, 0) + extraMonthly;
  const total = () => open.reduce((sum, d) => sum + d.balance, 0);
  const balances = [total()];
  const payoffs: { id: number; month: number }[] = [];
  let totalInterest = 0;

  for (let month = 1; month <= DEBT_HORIZON_MONTHS && total() > DUST; month++) {
    let spare = budget;
    for (const debt of open) {
      if (debt.balance <= DUST) continue;
      const interest = debt.balance * monthlyRate(debt.annualRate, 'nominal');
      totalInterest += interest;
      debt.balance += interest;
      const paid = Math.min(debt.balance, debt.minimumMonthly);
      debt.balance -= paid;
      spare -= paid;
    }
    if (strategy !== 'minimums') {
      for (const debt of order) {
        const paid = Math.min(debt.balance, Math.max(0, spare));
        debt.balance -= paid;
        spare -= paid;
      }
    }
    for (const debt of order) {
      if (debt.balance <= DUST && !payoffs.some((p) => p.id === debt.id)) {
        debt.balance = 0;
        payoffs.push({ id: debt.id, month });
      }
    }
    balances.push(total());
  }
  return {
    months: total() > DUST ? null : balances.length - 1,
    totalInterest,
    payoffs,
    balances,
  };
}
