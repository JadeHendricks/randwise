/**
 * Everything about one person's money that the app keeps. Flat on purpose: each field has one
 * rule, so sanitising typed and saved values is one loop. Pure TypeScript.
 */
import type { PayPeriod } from '../engine';
import type { PlanGoal, PlanRisk } from '../plan/plan-answers';
import type { AmountBasis, SalaryInputs } from '../salary/salary-inputs';
import { isRecord } from '../session/restore';

export type DebtType = 'credit-card' | 'store-card' | 'personal-loan' | 'vehicle' | 'student' | 'other';

export const DEBT_TYPES: readonly { readonly value: DebtType; readonly label: string }[] = [
  { value: 'credit-card', label: 'Credit card' },
  { value: 'store-card', label: 'Store card' },
  { value: 'personal-loan', label: 'Personal loan' },
  { value: 'vehicle', label: 'Vehicle finance' },
  { value: 'student', label: 'Student loan' },
  { value: 'other', label: 'Other' },
];

export interface Debt {
  readonly id: number;
  readonly type: DebtType;
  readonly balance: number;
  readonly ratePercent: number;
  readonly minimumMonthly: number;
}

export interface FinancialProfile {
  // Income
  readonly basis: AmountBasis;
  readonly period: PayPeriod;
  readonly amount: number;
  readonly bonusAnnual: number;
  readonly sideIncomeMonthly: number;
  readonly rentalIncomeMonthly: number;
  readonly incomeVaries: boolean;
  // About you
  readonly age: number;
  readonly dependants: number;
  readonly disability: boolean;
  // Deductions and medical
  readonly medicalMembers: number;
  readonly medicalContributionMonthly: number;
  readonly medicalOutOfPocketAnnual: number;
  readonly employeeRetirementMonthly: number;
  readonly employerRetirementMonthly: number;
  /** Employer matching you are not yet claiming, rands a month. */
  readonly unmatchedEmployerMonthly: number;
  readonly otherDeductionsMonthly: number;
  // Retirement
  readonly raMonthly: number;
  readonly raVested: number;
  readonly raSavingsPot: number;
  readonly raRetirementPot: number;
  readonly retirementAge: number;
  /** Take-home wanted in retirement, a month in today's money; 0 when not decided. */
  readonly retirementIncomeMonthly: number;
  // Savings
  readonly emergencyFund: number;
  readonly tfsaBalance: number;
  readonly tfsaLifetimeUsed: number;
  readonly tfsaThisYear: number;
  readonly tfsaMonthly: number;
  readonly otherInvestments: number;
  /** Money outside a TFSA that earns interest, for the yearly interest exemption. */
  readonly interestBearing: number;
  // Debts
  readonly debts: readonly Debt[];
  // Home
  readonly homeStatus: 'rent' | 'own';
  /** Rent, or the bond repayment when owning. */
  readonly housingMonthly: number;
  readonly propertyValue: number;
  readonly bondBalance: number;
  readonly bondRatePercent: number;
  // Spending (housing and debt repayments excluded)
  readonly essentialsMonthly: number;
  readonly wantsMonthly: number;
  // Insurance
  readonly lifeCover: number;
  readonly disabilityCover: number;
  readonly hasWill: boolean;
  // Goals
  readonly goals: readonly PlanGoal[];
  readonly risk: PlanRisk;
  /** Yearly investment fees as a percent: fund, platform and advice together. */
  readonly annualFeePercent: number;
  readonly indexTax: boolean;
}

export const DEFAULT_PROFILE: FinancialProfile = {
  basis: 'gross',
  period: 'monthly',
  amount: 30_000,
  bonusAnnual: 0,
  sideIncomeMonthly: 0,
  rentalIncomeMonthly: 0,
  incomeVaries: false,
  age: 35,
  dependants: 0,
  disability: false,
  medicalMembers: 0,
  medicalContributionMonthly: 0,
  medicalOutOfPocketAnnual: 0,
  employeeRetirementMonthly: 0,
  employerRetirementMonthly: 0,
  unmatchedEmployerMonthly: 0,
  otherDeductionsMonthly: 0,
  raMonthly: 0,
  raVested: 0,
  raSavingsPot: 0,
  raRetirementPot: 0,
  retirementAge: 65,
  retirementIncomeMonthly: 0,
  emergencyFund: 0,
  tfsaBalance: 0,
  tfsaLifetimeUsed: 0,
  tfsaThisYear: 0,
  tfsaMonthly: 0,
  otherInvestments: 0,
  interestBearing: 0,
  debts: [],
  homeStatus: 'rent',
  housingMonthly: 0,
  propertyValue: 0,
  bondBalance: 0,
  bondRatePercent: 0,
  essentialsMonthly: 0,
  wantsMonthly: 0,
  lifeCover: 0,
  disabilityCover: 0,
  hasWill: false,
  goals: [],
  risk: 'balanced',
  annualFeePercent: 1,
  indexTax: true,
};

/** Whole-number and bounded fields; every other number is a finite amount of 0 or more. */
const RANGES: Partial<Record<keyof FinancialProfile, { min: number; max: number; whole: boolean }>> =
  {
    age: { min: 18, max: 100, whole: true },
    dependants: { min: 0, max: 20, whole: true },
    medicalMembers: { min: 0, max: 10, whole: true },
    retirementAge: { min: 55, max: 80, whole: true },
    bondRatePercent: { min: 0, max: 30, whole: false },
    annualFeePercent: { min: 0, max: 5, whole: false },
  };

const CHOICES: Partial<Record<keyof FinancialProfile, readonly string[]>> = {
  basis: ['gross', 'net'],
  period: ['monthly', 'annual'],
  homeStatus: ['rent', 'own'],
  risk: ['cautious', 'balanced', 'adventurous'],
};

const GOALS: readonly PlanGoal[] = [
  'retire-early',
  'pay-less-tax',
  'build-tfsa',
  'emergency-fund',
  'buy-home',
];

const MAX_DEBTS = 20;

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

function sanitiseDebts(value: unknown, fallback: readonly Debt[]): readonly Debt[] {
  if (!Array.isArray(value)) return fallback;
  const seen = new Set<number>();
  return value.slice(0, MAX_DEBTS).flatMap((raw): Debt[] => {
    if (!isRecord(raw) || !isAmount(raw['id']) || seen.has(raw['id'])) return [];
    seen.add(raw['id']);
    const amount = (key: string) => (isAmount(raw[key]) ? (raw[key] as number) : 0);
    const type = DEBT_TYPES.find((t) => t.value === raw['type'])?.value ?? 'other';
    return [
      {
        id: raw['id'],
        type,
        balance: amount('balance'),
        ratePercent: Math.min(100, amount('ratePercent')),
        minimumMonthly: amount('minimumMonthly'),
      },
    ];
  });
}

/** `patch` applied to `current`; anything unusable keeps the current value. */
export function sanitiseProfile(patch: unknown, current: FinancialProfile): FinancialProfile {
  if (!isRecord(patch)) return current;
  const next: Record<string, unknown> = { ...current };
  for (const key of Object.keys(current) as (keyof FinancialProfile)[]) {
    const value = patch[key];
    if (value === undefined) continue;
    const before = current[key];
    if (key === 'debts') {
      next[key] = sanitiseDebts(value, current.debts);
    } else if (key === 'goals') {
      if (Array.isArray(value)) next[key] = GOALS.filter((goal) => value.includes(goal));
    } else if (typeof before === 'boolean') {
      if (typeof value === 'boolean') next[key] = value;
    } else if (typeof before === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) continue;
      const range = RANGES[key];
      if (range) {
        const rounded = range.whole ? Math.round(value) : value;
        next[key] = Math.min(range.max, Math.max(range.min, rounded));
      } else if (value >= 0) {
        next[key] = value;
      }
    } else if (CHOICES[key]?.includes(value as string)) {
      next[key] = value;
    }
  }
  return next as unknown as FinancialProfile;
}

/** The part of the profile the Pay calculation works from. */
export function salaryFromProfile(p: FinancialProfile): SalaryInputs {
  return {
    basis: p.basis,
    period: p.period,
    amount: p.amount,
    age: p.age,
    medicalMembers: p.medicalMembers,
    employeeRetirementMonthly: p.employeeRetirementMonthly,
    employerRetirementMonthly: p.employerRetirementMonthly,
    otherDeductionsMonthly: p.otherDeductionsMonthly,
  };
}

export const raBalance = (p: FinancialProfile): number =>
  p.raVested + p.raSavingsPot + p.raRetirementPot;

export const totalDebt = (p: FinancialProfile): number =>
  p.debts.reduce((sum, debt) => sum + debt.balance, 0);

export const debtMinimums = (p: FinancialProfile): number =>
  p.debts.reduce((sum, debt) => sum + debt.minimumMonthly, 0);

/** Everything needed to live on in a month: essentials, housing and minimum debt repayments. */
export const essentialOutgoings = (p: FinancialProfile): number =>
  p.essentialsMonthly + p.housingMonthly + debtMinimums(p);
