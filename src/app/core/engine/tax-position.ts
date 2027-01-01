/**
 * The whole tax year, beyond the monthly payslip: a bonus, income nobody withholds tax on, the
 * additional medical credit and tax on interest. Pure TypeScript.
 */
import { annuityIncomeTax } from './retire';
import { medicalCredit } from './medical-credit';
import { assertAmount } from './money';
import { retirementDeduction } from './retirement';
import type { TaxTables } from './tax-tables';

/** SARS: rebates and the higher interest exemption apply from this age. */
const SENIOR_AGE = 65;

// s6B, as worded in the Budget tax guide.
const S6B = {
  standard: { multiple: 4, share: 0.25, floorShare: 0.075 },
  higher: { multiple: 3, share: 0.333 },
} as const;

export interface AdditionalMedicalInput {
  readonly age: number;
  readonly disability: boolean;
  /** Medical scheme contributions paid in the year. */
  readonly contributions: number;
  /** Qualifying costs paid and not refunded. */
  readonly outOfPocket: number;
  /** The year's s6A credits. */
  readonly schemeCredits: number;
  readonly taxableIncome: number;
}

/** The s6B additional medical expenses tax credit for a year. */
export function additionalMedicalCredit(input: AdditionalMedicalInput): number {
  const { age, disability, contributions, outOfPocket, schemeCredits, taxableIncome } = input;
  const higher = disability || age >= SENIOR_AGE;
  const rule = higher ? S6B.higher : S6B.standard;
  const excess = Math.max(0, contributions - rule.multiple * schemeCredits);
  if (higher) return (excess + outOfPocket) * S6B.higher.share;
  const claim = excess + outOfPocket - taxableIncome * S6B.standard.floorShare;
  return Math.max(0, claim) * S6B.standard.share;
}

export interface TaxPositionInput {
  readonly age: number;
  readonly disability: boolean;
  readonly medicalMembers: number;
  readonly medicalContributionAnnual: number;
  readonly medicalOutOfPocketAnnual: number;
  /** Salary plus the employer's retirement contribution, for the year. */
  readonly remunerationAnnual: number;
  /** Retirement contributions by you and your employer, including any RA, for the year. */
  readonly retirementContributionsAnnual: number;
  readonly bonusAnnual: number;
  readonly sideIncomeAnnual: number;
  readonly rentalIncomeAnnual: number;
  readonly interestAnnual: number;
}

export interface TaxPositionRules {
  readonly interestExemption: { readonly under65: number; readonly age65plus: number };
  readonly provisionalTaxExemption: number;
}

export interface TaxPosition {
  /** Tax on the salary alone, after rebates and the scheme credit. */
  readonly salaryTax: number;
  readonly bonusTax: number;
  readonly bonusAfterTax: number;
  readonly taxableInterest: number;
  /** Extra tax from side income, rental and taxable interest. */
  readonly otherIncomeTax: number;
  readonly additionalMedicalCredit: number;
  readonly totalTax: number;
  readonly taxableIncome: number;
  readonly provisionalTaxpayer: boolean;
}

export function taxPosition(
  input: TaxPositionInput,
  tables: TaxTables,
  rules: TaxPositionRules,
): TaxPosition {
  for (const [name, value] of Object.entries(input)) {
    if (typeof value === 'number') assertAmount(name, value);
  }
  const exemption =
    input.age >= SENIOR_AGE
      ? rules.interestExemption.age65plus
      : rules.interestExemption.under65;
  const taxableInterest = Math.max(0, input.interestAnnual - exemption);
  const other = input.sideIncomeAnnual + input.rentalIncomeAnnual + taxableInterest;

  const taxableFor = (remuneration: number, extra: number) => {
    const before = remuneration + extra;
    const { deductible } = retirementDeduction(
      {
        contributions: input.retirementContributionsAnnual,
        remuneration,
        taxableIncomeBeforeDeduction: before,
      },
      tables,
    );
    return Math.max(0, before - deductible);
  };
  const taxOn = (taxable: number) =>
    annuityIncomeTax(taxable, input.age, tables, input.medicalMembers);

  const withBonus = input.remunerationAnnual + input.bonusAnnual;
  const salaryTax = taxOn(taxableFor(input.remunerationAnnual, 0));
  const bonusTax = taxOn(taxableFor(withBonus, 0)) - salaryTax;
  const taxableIncome = taxableFor(withBonus, other);
  const fullTax = taxOn(taxableIncome);
  const credit = Math.min(
    fullTax,
    additionalMedicalCredit({
      age: input.age,
      disability: input.disability,
      contributions: input.medicalContributionAnnual,
      outOfPocket: input.medicalOutOfPocketAnnual,
      schemeCredits: medicalCredit(input.medicalMembers, tables),
      taxableIncome,
    }),
  );

  // A business always counts above the threshold; interest and rental only above the exemption.
  const passive = input.rentalIncomeAnnual + taxableInterest;
  const provisionalTaxpayer =
    fullTax > 0 && (input.sideIncomeAnnual > 0 || passive > rules.provisionalTaxExemption);

  return {
    salaryTax,
    bonusTax,
    bonusAfterTax: input.bonusAnnual - bonusTax,
    taxableInterest,
    otherIncomeTax: fullTax - salaryTax - bonusTax,
    additionalMedicalCredit: credit,
    totalTax: fullTax - credit,
    taxableIncome,
    provisionalTaxpayer,
  };
}
