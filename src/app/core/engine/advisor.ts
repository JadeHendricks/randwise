/**
 * Turns the facts about one person into a ranked list of actions and a health score. The order of
 * the rules below is the order of urgency. Pure TypeScript.
 */
import { formatRand } from './format';
import { raProjection } from './ra';
import { netOfFee } from './rates';

export interface AdvisorFacts {
  readonly netMonthly: number;
  readonly grossAnnual: number;
  /** Essentials, housing and minimum debt repayments. */
  readonly essentialsMonthly: number;
  readonly wantsMonthly: number;
  /** Payroll retirement contributions, yours and your employer's. */
  readonly payrollRetirementMonthly: number;
  readonly raMonthly: number;
  readonly tfsaMonthly: number;
  readonly emergencyFund: number;
  readonly emergencyMonths: number;
  readonly debts: readonly {
    readonly label: string;
    readonly balance: number;
    readonly ratePercent: number;
  }[];
  readonly primePercent: number;
  readonly unmatchedEmployerAnnual: number;
  readonly raHeadroomAnnual: number;
  readonly raSuggestedAnnual: number;
  readonly raSuggestedSaving: number;
  readonly marginalRate: number;
  readonly tfsaRoom: number;
  readonly daysToTaxYearEnd: number;
  readonly additionalMedicalCredit: number;
  readonly bondBalance: number;
  readonly bondRatePercent: number;
  readonly expectedReturnPercent: number;
  /** Null when retirement cannot be worked out. */
  readonly retirementFundedPercent: number | null;
  readonly retirementRequiredMonthly: number | null;
  readonly dependants: number;
  readonly lifeCover: number;
  readonly disabilityCover: number;
  readonly hasWill: boolean;
  readonly raSavingsPot: number;
  readonly ownsSomething: boolean;
}

export interface AdvisorThresholds {
  readonly highDebtAbovePrimePercent: number;
  readonly starterEmergencyFund: number;
  readonly lifeCoverIncomeMultiple: number;
}

export type RecommendationStatus = 'attention' | 'todo' | 'done';

export interface Recommendation {
  readonly id: string;
  readonly title: string;
  readonly why: string;
  /** What it is worth, in words with the rand amount; empty when there is none. */
  readonly impact: string;
  readonly route: string;
  readonly status: RecommendationStatus;
}

const rand = (value: number) => formatRand(Math.round(value));

const leftOver = (f: AdvisorFacts) =>
  f.netMonthly - f.essentialsMonthly - f.wantsMonthly - f.raMonthly - f.tfsaMonthly;

const highDebts = (f: AdvisorFacts, t: AdvisorThresholds) =>
  f.debts
    .filter((d) => d.balance > 0 && d.ratePercent > f.primePercent + t.highDebtAbovePrimePercent)
    .sort((a, b) => b.ratePercent - a.ratePercent);

const starterTarget = (f: AdvisorFacts, t: AdvisorThresholds) =>
  f.essentialsMonthly > 0 ? f.essentialsMonthly : t.starterEmergencyFund;

const fullTarget = (f: AdvisorFacts) => f.essentialsMonthly * f.emergencyMonths;

/** Every recommendation that applies, most urgent first; finished ones last. */
export function advise(f: AdvisorFacts, t: AdvisorThresholds): Recommendation[] {
  const list: Recommendation[] = [];
  const add = (
    id: string,
    status: RecommendationStatus,
    title: string,
    why: string,
    route: string,
    impact = '',
  ) => list.push({ id, status, title, why, route, impact });

  const spare = leftOver(f);
  if (spare < 0) {
    add('deficit', 'attention', 'Stop spending more than you earn',
      'Your spending and saving come to more than your take-home pay.', '/budget',
      `${rand(-spare)} short every month`);
  }

  const starter = starterTarget(f, t);
  if (f.emergencyFund < starter) {
    add('starter-fund', 'attention', 'Build a starter emergency fund',
      'A month of essentials keeps a surprise off your credit card.', '/toolbox/emergency-fund',
      `${rand(starter - f.emergencyFund)} to go`);
  }

  const dear = highDebts(f, t);
  if (dear.length > 0) {
    const [worst] = dear;
    const yearly = dear.reduce((sum, d) => sum + (d.balance * d.ratePercent) / 100, 0);
    add('high-debt', 'attention', `Clear the ${worst.label.toLowerCase()}`,
      `At ${worst.ratePercent}% it costs more than any investment is likely to earn.`,
      '/toolbox/debt', `About ${rand(yearly)} a year in interest`);
  } else if (f.debts.length > 0) {
    add('high-debt', 'done', 'No expensive debt', 'Nothing you owe is far above prime.',
      '/toolbox/debt');
  }

  if (f.unmatchedEmployerAnnual > 0) {
    add('employer-match', 'attention', 'Claim your full employer match',
      'It is money your employer adds only if you contribute.', '/pay',
      `Worth ${rand(f.unmatchedEmployerAnnual)} a year`);
  }

  if (f.raSuggestedAnnual > 0 && f.raSuggestedSaving > 0) {
    add('ra-top-up', 'todo', 'Top up your retirement annuity',
      `${rand(f.raSuggestedAnnual / 12)} more a month stays within your ${rand(f.raHeadroomAnnual)} of unused deduction.`,
      '/ra', `Saves ${rand(f.raSuggestedSaving)} tax a year`);
  } else if (f.raHeadroomAnnual <= 0) {
    add('ra-top-up', 'done', 'Retirement deduction fully used', 'Nothing more to deduct this year.',
      '/ra');
  }

  if (f.tfsaRoom > 0) {
    const r = f.expectedReturnPercent / 100;
    const avoided = f.tfsaRoom * ((1 + r) ** 10 - 1) * f.marginalRate * 0.4;
    add('tfsa', 'todo', 'Use your tax-free savings limit',
      `${rand(f.tfsaRoom)} of this year's limit is unused and lapses in ${f.daysToTaxYearEnd} days.`,
      '/toolbox/tfsa-vs-taxable',
      avoided > 0 ? `About ${rand(avoided)} less tax over 10 years` : '');
  } else {
    add('tfsa', 'done', 'Tax-free limit used', 'You have used this year\u2019s allowance.',
      '/toolbox/tfsa-vs-taxable');
  }

  const full = fullTarget(f);
  if (full > 0 && f.emergencyFund >= starter) {
    if (f.emergencyFund < full) {
      add('emergency-fund', 'todo', `Grow your emergency fund to ${f.emergencyMonths} months`,
        'Enough to get through a lost job or a big repair.', '/toolbox/emergency-fund',
        `${rand(full - f.emergencyFund)} to go`);
    } else {
      add('emergency-fund', 'done', 'Emergency fund in place',
        `It covers ${f.emergencyMonths} months.`, '/toolbox/emergency-fund');
    }
  }

  if (f.additionalMedicalCredit >= 1) {
    add('medical-credit', 'todo', 'Claim your additional medical credit',
      'PAYE does not apply it; you claim it when you file.', '/pay',
      `${rand(f.additionalMedicalCredit)} back`);
  }

  if (f.bondBalance > 0) {
    // A bond rate is earned risk-free and after tax; shares are taxed on the gain.
    const afterTax = f.expectedReturnPercent * (1 - f.marginalRate * 0.4);
    if (f.bondRatePercent >= afterTax) {
      add('bond', 'todo', 'Put spare money into your bond',
        `Your ${f.bondRatePercent}% bond beats an expected ${afterTax.toFixed(1)}% after tax.`,
        '/toolbox/home-loan',
        `R 1 000 extra a month saves about ${rand((12_000 * f.bondRatePercent) / 200)} interest in year one`);
    }
  }

  const funded = f.retirementFundedPercent;
  if (funded !== null) {
    if (funded < 100) {
      const gap = Math.max(0, (f.retirementRequiredMonthly ?? 0) - f.raMonthly);
      add('retirement', funded < 60 ? 'attention' : 'todo', 'Close your retirement gap',
        `You are on track for ${Math.round(funded)}% of the income you want.`, '/retire',
        gap > 0 ? `${rand(gap)} more a month gets you there` : '');
    } else {
      add('retirement', 'done', 'Retirement on track', 'Your current saving reaches your goal.',
        '/retire');
    }
  }

  if (spare > 0 && dear.length === 0 && f.tfsaRoom <= 0 && f.emergencyFund >= full) {
    add('invest', 'todo', 'Invest what is left, some of it offshore',
      'A low-cost world index fund spreads your risk beyond South Africa.',
      '/toolbox/tfsa-vs-taxable', `${rand(spare)} a month to put to work`);
  }

  const cover = f.grossAnnual * t.lifeCoverIncomeMultiple;
  if (f.dependants > 0) {
    if (f.lifeCover < cover) {
      add('life-cover', 'attention', 'Check your life cover',
        `With dependants, a rule of thumb is ${t.lifeCoverIncomeMultiple} times your yearly pay.`,
        '/profile', `${rand(cover - f.lifeCover)} short`);
    } else {
      add('life-cover', 'done', 'Life cover in place', 'It meets the rule of thumb.', '/profile');
    }
  }
  if (f.disabilityCover <= 0) {
    add('disability-cover', 'todo', 'Consider disability cover',
      'Your income is your largest asset and nothing replaces it today.', '/profile');
  }

  if (f.raSavingsPot > 0 && f.emergencyFund < full) {
    add('two-pot', 'todo', 'Leave your savings pot alone',
      'A two-pot withdrawal is taxed at your top rate and shrinks your retirement.',
      '/toolbox/two-pot-withdrawal',
      `R 10 000 withdrawn would cost about ${rand(10_000 * f.marginalRate)} in tax`);
  }

  if (!f.hasWill && (f.dependants > 0 || f.ownsSomething)) {
    add('will', 'attention', 'Write a will',
      'Without one the law decides who gets what, and it takes longer.', '/profile');
  } else if (f.hasWill) {
    add('will', 'done', 'You have a will', 'Review it after big life changes.', '/profile');
  }

  // Stable sort: urgency order is kept, finished items move to the end.
  return list.sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'));
}

export interface HealthScore {
  readonly total: number;
  readonly parts: readonly { readonly label: string; readonly score: number; readonly max: number }[];
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Out of 100: saving 25, emergency fund 20, debt 20, retirement 25, protection 10. */
export function healthScore(
  f: AdvisorFacts,
  debtMinimumsMonthly: number,
  t: AdvisorThresholds,
): HealthScore {
  const grossMonthly = f.grossAnnual / 12;
  const saved = f.raMonthly + f.tfsaMonthly + f.payrollRetirementMonthly;
  const months = f.essentialsMonthly > 0 ? f.emergencyFund / f.essentialsMonthly : 0;
  const cover =
    f.dependants > 0 ? clamp01(f.lifeCover / (f.grossAnnual * t.lifeCoverIncomeMultiple || 1)) : 1;
  const parts = [
    // 15% of gross pay saved earns full marks.
    { label: 'Saving', max: 25, share: grossMonthly > 0 ? saved / (grossMonthly * 0.15) : 0 },
    { label: 'Emergency fund', max: 20, share: months / f.emergencyMonths },
    // No repayments is full marks; 40% of gross or more is none.
    { label: 'Debt', max: 20, share: grossMonthly > 0 ? 1 - debtMinimumsMonthly / (grossMonthly * 0.4) : 0 },
    { label: 'Retirement', max: 25, share: (f.retirementFundedPercent ?? 0) / 100 },
    { label: 'Protection', max: 10, share: (cover + (f.hasWill ? 1 : 0)) / 2 },
  ].map(({ label, max, share }) => ({ label, max, score: Math.round(max * clamp01(share)) }));
  return { total: parts.reduce((sum, p) => sum + p.score, 0), parts };
}

/** What a yearly fee costs over the years: the balance without it, less the balance with it. */
export function feeCost(
  monthly: number,
  years: number,
  annualReturn: number,
  annualFee: number,
): number {
  const balance = (fee: number) =>
    raProjection(
      {
        monthlyContribution: monthly,
        escalation: 0,
        startingBalance: 0,
        annualReturn: netOfFee(annualReturn, fee),
        inflation: 0,
        years,
      },
      { savingsShare: 0, retirementShare: 1 },
    ).final.nominal;
  return balance(0) - balance(annualFee);
}
