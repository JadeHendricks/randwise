/** What the setup wizard and the profile page ask, section by section. Pure TypeScript. */
import type { FinancialProfile } from './financial-profile';

export type SectionId =
  | 'about'
  | 'income'
  | 'deductions'
  | 'retirement'
  | 'savings'
  | 'debts'
  | 'home'
  | 'spending'
  | 'insurance'
  | 'goals';

type KeysOfType<T> = {
  [K in keyof FinancialProfile]: FinancialProfile[K] extends T ? K : never;
}[keyof FinancialProfile];

export type FieldSpec =
  | {
      readonly kind: 'amount';
      readonly key: KeysOfType<number>;
      readonly label: string;
      readonly hint?: string;
      readonly max?: number;
      readonly min?: number;
      readonly step?: number;
      /** 'R' unless the number is a count, an age or a percent. */
      readonly unit?: 'rand' | 'count' | 'percent';
    }
  | {
      readonly kind: 'choice';
      readonly key: KeysOfType<string>;
      readonly label: string;
      readonly options: readonly { readonly value: string; readonly label: string }[];
    }
  | { readonly kind: 'toggle'; readonly key: KeysOfType<boolean>; readonly label: string };

export interface ProfileSectionSpec {
  readonly id: SectionId;
  readonly title: string;
  readonly intro: string;
  readonly fields: readonly FieldSpec[];
}

export const PROFILE_SECTIONS: readonly ProfileSectionSpec[] = [
  {
    id: 'about',
    title: 'About you',
    intro: 'Your age sets your tax rebates and how long your money has to grow.',
    fields: [
      { kind: 'amount', key: 'age', label: 'Age', min: 18, max: 100, unit: 'count' },
      { kind: 'amount', key: 'dependants', label: 'People who depend on you', max: 20, unit: 'count' },
      { kind: 'toggle', key: 'disability', label: 'You, a spouse or a child has a disability' },
    ],
  },
  {
    id: 'income',
    title: 'Income',
    intro: 'Your salary and anything else you earn.',
    fields: [
      {
        kind: 'choice',
        key: 'basis',
        label: 'Salary amount is',
        options: [
          { value: 'gross', label: 'Gross pay' },
          { value: 'net', label: 'Take-home pay' },
        ],
      },
      {
        kind: 'choice',
        key: 'period',
        label: 'Salary is per',
        options: [
          { value: 'monthly', label: 'Month' },
          { value: 'annual', label: 'Year' },
        ],
      },
      { kind: 'amount', key: 'amount', label: 'Salary', max: 10_000_000 },
      { kind: 'amount', key: 'bonusAnnual', label: 'Bonus or 13th cheque a year', max: 5_000_000 },
      { kind: 'amount', key: 'sideIncomeMonthly', label: 'Side income a month', max: 1_000_000 },
      { kind: 'amount', key: 'rentalIncomeMonthly', label: 'Rental profit a month', max: 1_000_000 },
      { kind: 'toggle', key: 'incomeVaries', label: 'Your income changes from month to month' },
    ],
  },
  {
    id: 'deductions',
    title: 'Deductions and medical',
    intro: 'What comes off your pay slip, and your medical aid.',
    fields: [
      { kind: 'amount', key: 'medicalMembers', label: 'People on your medical aid', max: 10, unit: 'count', hint: 'You plus dependants. 0 is no medical aid.' },
      { kind: 'amount', key: 'medicalContributionMonthly', label: 'Medical aid contribution a month', max: 50_000 },
      { kind: 'amount', key: 'medicalOutOfPocketAnnual', label: 'Medical costs not refunded, a year', max: 1_000_000 },
      { kind: 'amount', key: 'employeeRetirementMonthly', label: 'Your pension or provident contribution (payroll)', max: 500_000 },
      { kind: 'amount', key: 'employerRetirementMonthly', label: 'Employer retirement contribution', max: 500_000 },
      { kind: 'amount', key: 'unmatchedEmployerMonthly', label: 'Employer match you do not claim yet, a month', max: 100_000 },
      { kind: 'amount', key: 'otherDeductionsMonthly', label: 'Other payroll deductions a month', max: 500_000 },
    ],
  },
  {
    id: 'retirement',
    title: 'Retirement',
    intro: 'Your retirement annuity and what you want later.',
    fields: [
      { kind: 'amount', key: 'raMonthly', label: 'RA contribution you pay yourself, a month', max: 500_000 },
      { kind: 'amount', key: 'raVested', label: 'RA vested pot', max: 100_000_000 },
      { kind: 'amount', key: 'raSavingsPot', label: 'RA savings pot', max: 100_000_000 },
      { kind: 'amount', key: 'raRetirementPot', label: 'RA retirement pot', max: 100_000_000 },
      { kind: 'amount', key: 'retirementAge', label: 'Age you want to retire', min: 55, max: 80, unit: 'count' },
      { kind: 'amount', key: 'retirementIncomeMonthly', label: 'Monthly take-home you want in retirement', max: 1_000_000, hint: "In today's money. 0 if you have not decided." },
    ],
  },
  {
    id: 'savings',
    title: 'Savings',
    intro: 'What you have put away.',
    fields: [
      { kind: 'amount', key: 'emergencyFund', label: 'Emergency savings', max: 10_000_000 },
      { kind: 'amount', key: 'tfsaBalance', label: 'Tax-free savings balance', max: 10_000_000 },
      { kind: 'amount', key: 'tfsaLifetimeUsed', label: 'TFSA contributions so far, all years', max: 500_000 },
      { kind: 'amount', key: 'tfsaThisYear', label: 'TFSA contributions this tax year', max: 100_000 },
      { kind: 'amount', key: 'tfsaMonthly', label: 'TFSA debit order a month', max: 50_000 },
      { kind: 'amount', key: 'otherInvestments', label: 'Other investments', max: 100_000_000 },
      { kind: 'amount', key: 'interestBearing', label: 'Cash earning interest outside a TFSA', max: 100_000_000, hint: 'Include your emergency savings if they earn interest.' },
    ],
  },
  { id: 'debts', title: 'Debts', intro: 'Everything you owe, apart from a home loan.', fields: [] },
  {
    id: 'home',
    title: 'Home',
    intro: 'Where you live and what it costs.',
    fields: [
      {
        kind: 'choice',
        key: 'homeStatus',
        label: 'You',
        options: [
          { value: 'rent', label: 'Rent' },
          { value: 'own', label: 'Own' },
        ],
      },
      { kind: 'amount', key: 'housingMonthly', label: 'Rent or bond repayment a month', max: 500_000 },
      { kind: 'amount', key: 'propertyValue', label: 'Property value', max: 100_000_000 },
      { kind: 'amount', key: 'bondBalance', label: 'Bond balance', max: 100_000_000 },
      { kind: 'amount', key: 'bondRatePercent', label: 'Bond interest rate', max: 30, step: 0.25, unit: 'percent' },
    ],
  },
  {
    id: 'spending',
    title: 'Spending',
    intro: 'A normal month, leaving out housing and debt repayments.',
    fields: [
      { kind: 'amount', key: 'essentialsMonthly', label: 'Essentials a month', max: 1_000_000, hint: 'Food, transport, utilities, insurance, school.' },
      { kind: 'amount', key: 'wantsMonthly', label: 'Nice-to-haves a month', max: 1_000_000 },
    ],
  },
  {
    id: 'insurance',
    title: 'Insurance and will',
    intro: 'What protects the people who rely on you.',
    fields: [
      { kind: 'amount', key: 'lifeCover', label: 'Life cover', max: 100_000_000 },
      { kind: 'amount', key: 'disabilityCover', label: 'Disability cover', max: 100_000_000 },
      { kind: 'toggle', key: 'hasWill', label: 'You have a signed will' },
    ],
  },
  {
    id: 'goals',
    title: 'Goals',
    intro: 'What you are working towards, and how much risk you are comfortable with.',
    fields: [
      {
        kind: 'choice',
        key: 'risk',
        label: 'Investment risk',
        options: [
          { value: 'cautious', label: 'Cautious' },
          { value: 'balanced', label: 'Balanced' },
          { value: 'adventurous', label: 'Adventurous' },
        ],
      },
      {
        kind: 'amount',
        key: 'annualFeePercent',
        label: 'Yearly investment fees',
        hint: 'Fund, platform and advice fees together. Check your statements.',
        max: 5,
        step: 0.1,
        unit: 'percent',
      },
      {
        kind: 'toggle',
        key: 'indexTax',
        label: 'Assume tax brackets rise with inflation in projections',
      },
    ],
  },
];
