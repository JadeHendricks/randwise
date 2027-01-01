import { PRODUCTS, validateProducts } from '../data/products';
import { AdvisorFacts, advise, feeCost, healthScore } from './advisor';

const rules = PRODUCTS.rules;

/** Someone with nothing to fix. */
const sorted: AdvisorFacts = {
  netMonthly: 30_000,
  grossAnnual: 480_000,
  essentialsMonthly: 15_000,
  wantsMonthly: 5_000,
  payrollRetirementMonthly: 3_000,
  raMonthly: 4_000,
  tfsaMonthly: 2_000,
  emergencyFund: 50_000,
  emergencyMonths: 3,
  debts: [],
  primePercent: 10.75,
  unmatchedEmployerAnnual: 0,
  raHeadroomAnnual: 0,
  raSuggestedAnnual: 0,
  raSuggestedSaving: 0,
  marginalRate: 0.31,
  tfsaRoom: 0,
  daysToTaxYearEnd: 58,
  additionalMedicalCredit: 0,
  bondBalance: 0,
  bondRatePercent: 0,
  expectedReturnPercent: 10,
  retirementFundedPercent: 120,
  retirementRequiredMonthly: 3_000,
  dependants: 0,
  lifeCover: 0,
  disabilityCover: 1_000_000,
  hasWill: true,
  raSavingsPot: 0,
  ownsSomething: true,
};
const ids = (patch: Partial<AdvisorFacts>) =>
  advise({ ...sorted, ...patch }, rules)
    .filter((r) => r.status !== 'done')
    .map((r) => r.id);

describe('advise', () => {
  it('only suggests investing the rest when everything is in order', () => {
    expect(ids({})).toEqual(['invest']);
  });

  it.each<[string, Partial<AdvisorFacts>]>([
    ['deficit', { wantsMonthly: 20_000 }],
    ['starter-fund', { emergencyFund: 5_000 }],
    ['high-debt', { debts: [{ label: 'Credit card', balance: 9_000, ratePercent: 21 }] }],
    ['employer-match', { unmatchedEmployerAnnual: 6_000 }],
    ['ra-top-up', { raHeadroomAnnual: 50_000, raSuggestedAnnual: 12_000, raSuggestedSaving: 3_720 }],
    ['tfsa', { tfsaRoom: 20_000 }],
    ['emergency-fund', { emergencyFund: 20_000 }],
    ['medical-credit', { additionalMedicalCredit: 2_000 }],
    ['bond', { bondBalance: 800_000, bondRatePercent: 11 }],
    ['retirement', { retirementFundedPercent: 40 }],
    ['life-cover', { dependants: 2 }],
    ['disability-cover', { disabilityCover: 0 }],
    ['two-pot', { raSavingsPot: 30_000, emergencyFund: 20_000 }],
    ['will', { hasWill: false }],
  ])('raises %s only when it applies', (id, patch) => {
    expect(ids({})).not.toContain(id);
    expect(ids(patch)).toContain(id);
  });

  it('does not call debt near prime expensive', () => {
    const debts = [{ label: 'Vehicle finance', balance: 100_000, ratePercent: 12.5 }];
    expect(ids({ debts })).not.toContain('high-debt');
  });

  it('puts the card before the RA top-up and TFSA, with the rand saved', () => {
    const list = advise(
      {
        ...sorted,
        debts: [{ label: 'Credit card', balance: 28_000, ratePercent: 21 }],
        raHeadroomAnnual: 60_000,
        raSuggestedAnnual: 24_000,
        raSuggestedSaving: 7_440,
        tfsaRoom: 46_000,
      },
      rules,
    );
    expect(list.slice(0, 3).map((r) => r.id)).toEqual(['high-debt', 'ra-top-up', 'tfsa']);
    expect(list[0].title).toBe('Clear the credit card');
    expect(list[1].impact).toBe('Saves R\u00a07\u00a0440 tax a year');
  });
});

describe('healthScore', () => {
  it('gives full marks when every part is met', () => {
    expect(healthScore(sorted, 0, rules).total).toBe(100);
  });

  it('weighs each part', () => {
    const score = healthScore(
      {
        ...sorted,
        raMonthly: 0,
        tfsaMonthly: 0,
        payrollRetirementMonthly: 0,
        emergencyFund: 0,
        retirementFundedPercent: 0,
        hasWill: false,
        dependants: 1,
      },
      16_000,
      rules,
    );
    // Nothing saved, no fund, repayments at 40% of gross, no cover and no will.
    expect(score.total).toBe(0);
    expect(score.parts.map((p) => p.max)).toEqual([25, 20, 20, 25, 10]);
  });
});

describe('fees and providers', () => {
  it('costs a fee as the balance it takes away', () => {
    expect(feeCost(1_000, 20, 0.1, 0)).toBe(0);
    expect(feeCost(1_000, 20, 0.1, 0.01)).toBeGreaterThan(70_000);
  });

  it('validates the shipped provider list and rejects a bad one', () => {
    expect(validateProducts(PRODUCTS).ok).toBe(true);
    const bad = { ...PRODUCTS, products: [{ ...PRODUCTS.products[0], source: 'http://x' }] };
    expect(validateProducts(bad).ok).toBe(false);
    expect(validateProducts(null).ok).toBe(false);
  });
});
