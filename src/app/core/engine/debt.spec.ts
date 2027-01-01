import { debtPlan } from './debt';
import { transferDuty, upfrontCosts } from './home-costs';
import { netWorth } from './net-worth';
import { shippedTaxYear2027 } from '../../testing/tax-tables';

describe('debtPlan', () => {
  // A small expensive card and a large cheap loan.
  const debts = [
    { id: 1, balance: 30_000, annualRate: 0.12, minimumMonthly: 1_000 },
    { id: 2, balance: 5_000, annualRate: 0.24, minimumMonthly: 250 },
  ];

  it('clears the highest rate first with the avalanche', () => {
    const plan = debtPlan(debts, 1_000, 'avalanche');
    expect(plan.payoffs.map((p) => p.id)).toEqual([2, 1]);
    expect(plan.months).toBeGreaterThan(0);
    expect(plan.balances[0]).toBe(35_000);
    expect(plan.balances.at(-1)).toBeCloseTo(0, 2);
  });

  it('costs no more interest than the snowball, and far less than minimums only', () => {
    const avalanche = debtPlan(debts, 1_000, 'avalanche');
    const snowball = debtPlan([debts[0], { ...debts[1], annualRate: 0.05 }], 1_000, 'snowball');
    const avalancheSame = debtPlan(
      [debts[0], { ...debts[1], annualRate: 0.05 }],
      1_000,
      'avalanche',
    );
    expect(avalancheSame.totalInterest).toBeLessThan(snowball.totalInterest);
    expect(avalanche.totalInterest).toBeLessThan(debtPlan(debts, 1_000, 'minimums').totalInterest);
  });

  it('works out one month by hand', () => {
    // 1 000 at 12%: 10 interest, 1 010 owed, 510 paid.
    const plan = debtPlan(
      [{ id: 1, balance: 1_000, annualRate: 0.12, minimumMonthly: 10 }],
      500,
      'avalanche',
    );
    expect(plan.balances[1]).toBeCloseTo(500, 6);
  });

  it('says so when a debt never clears', () => {
    const plan = debtPlan(
      [{ id: 1, balance: 10_000, annualRate: 0.24, minimumMonthly: 100 }],
      0,
      'avalanche',
    );
    expect(plan.months).toBeNull();
    expect(debtPlan([], 100, 'snowball').months).toBe(0);
  });
});

describe('home costs', () => {
  const table = shippedTaxYear2027().transferDuty.value;

  it('charges SARS transfer duty by bracket', () => {
    expect(transferDuty(1_000_000, table)).toBe(0);
    // 13 614 + 6% x (2 000 000 - 1 663 800)
    expect(transferDuty(2_000_000, table)).toBeCloseTo(33_786, 2);
  });

  it('adds duty, estimated legal costs and the deposit', () => {
    const costs = upfrontCosts(2_000_000, 200_000, table);
    expect(costs.transferAttorney).toBe(40_000);
    // Bond of 1 800 000 sits 80% of the way from 24 000 to 37 000.
    expect(costs.bondRegistration).toBeCloseTo(34_400, 2);
    expect(costs.total).toBeCloseTo(33_786 + 40_000 + 34_400 + 200_000, 2);
    expect(upfrontCosts(2_000_000, 2_000_000, table).bondRegistration).toBe(0);
  });
});

describe('netWorth', () => {
  it('subtracts what is owed and leaves out empty lines', () => {
    const result = netWorth(
      [
        { label: 'Cash', value: 10_000 },
        { label: 'Property', value: 0 },
      ],
      [{ label: 'Card', value: 15_000 }],
    );
    expect(result.net).toBe(-5_000);
    expect(result.assets).toHaveLength(1);
  });
});
