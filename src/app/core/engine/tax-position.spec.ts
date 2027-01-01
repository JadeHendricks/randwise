import { shippedTaxTables2027 } from '../../testing/tax-tables';
import { TaxPositionInput, additionalMedicalCredit, taxPosition } from './tax-position';

const tables = shippedTaxTables2027();
const rules = {
  interestExemption: { under65: 23_800, age65plus: 34_500 },
  provisionalTaxExemption: 30_000,
};
const base: TaxPositionInput = {
  age: 40,
  disability: false,
  medicalMembers: 0,
  medicalContributionAnnual: 0,
  medicalOutOfPocketAnnual: 0,
  remunerationAnnual: 360_000,
  retirementContributionsAnnual: 0,
  bonusAnnual: 0,
  sideIncomeAnnual: 0,
  rentalIncomeAnnual: 0,
  interestAnnual: 0,
};
const position = (patch: Partial<TaxPositionInput>) =>
  taxPosition({ ...base, ...patch }, tables, rules);

describe('additionalMedicalCredit (s6B)', () => {
  const claim = {
    age: 40,
    disability: false,
    contributions: 60_000,
    outOfPocket: 10_000,
    schemeCredits: 9_024,
    taxableIncome: 300_000,
  };

  it('under 65: 25% of what is left above 7.5% of taxable income', () => {
    // 60 000 - 4 x 9 024 = 23 904; + 10 000 = 33 904; - 22 500 = 11 404; x 25% = 2 851
    expect(additionalMedicalCredit(claim)).toBeCloseTo(2_851, 2);
    expect(additionalMedicalCredit({ ...claim, outOfPocket: 0, contributions: 0 })).toBe(0);
  });

  it('from 65, or with a disability: 33.3% with no income floor', () => {
    // 60 000 - 3 x 9 024 = 32 928; + 10 000 = 42 928; x 33.3% = 14 295.02
    expect(additionalMedicalCredit({ ...claim, age: 65 })).toBeCloseTo(14_295.02, 2);
    expect(additionalMedicalCredit({ ...claim, disability: true })).toBeCloseTo(14_295.02, 2);
  });
});

describe('taxPosition', () => {
  it('taxes a bonus at the rates it pushes the income into', () => {
    // Tax on 360 000: 44 118 + 26% x (360 000 - 245 100) - 17 820 = 56 172
    // Tax on 390 000: 79 998 + 31% x (390 000 - 383 100) - 17 820 = 64 317
    const result = position({ bonusAnnual: 30_000 });
    expect(result.salaryTax).toBeCloseTo(56_172, 2);
    expect(result.bonusTax).toBeCloseTo(8_145, 2);
    expect(result.bonusAfterTax).toBeCloseTo(21_855, 2);
  });

  it('adds side income and flags a provisional taxpayer', () => {
    const result = position({ sideIncomeAnnual: 12_000 });
    // 12 000 x 26% up to 383 100
    expect(result.otherIncomeTax).toBeCloseTo(3_120, 2);
    expect(result.provisionalTaxpayer).toBe(true);
    expect(position({}).provisionalTaxpayer).toBe(false);
  });

  it('taxes only interest above the exemption, which is higher from 65', () => {
    expect(position({ interestAnnual: 23_800 }).taxableInterest).toBe(0);
    expect(position({ interestAnnual: 40_000 }).taxableInterest).toBe(16_200);
    expect(position({ interestAnnual: 40_000, age: 66 }).taxableInterest).toBe(5_500);
    // Rental and interest under R30 000 together do not make you provisional.
    expect(position({ interestAnnual: 30_000 }).provisionalTaxpayer).toBe(false);
    expect(position({ rentalIncomeAnnual: 36_000 }).provisionalTaxpayer).toBe(true);
  });

  it('deducts retirement contributions and takes the s6B credit off the total', () => {
    const result = position({
      retirementContributionsAnnual: 36_000,
      medicalMembers: 3,
      medicalContributionAnnual: 72_000,
      age: 66,
    });
    expect(result.taxableIncome).toBe(324_000);
    expect(result.additionalMedicalCredit).toBeGreaterThan(0);
    expect(result.totalTax).toBeCloseTo(
      result.salaryTax - result.additionalMedicalCredit,
      2,
    );
  });
});
