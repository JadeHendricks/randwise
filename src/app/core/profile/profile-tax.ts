import { Injectable, computed, inject } from '@angular/core';

import { RatesService } from '../data/rates.service';
import { TaxYearService } from '../data/tax-year.service';
import { MONTHS_PER_YEAR, TaxPosition, taxPosition } from '../engine';
import { PlanContextStore } from '../plan/plan-context.store';
import { SalaryEstimator } from '../salary/salary-estimator';
import { FinancialProfileStore } from './financial-profile.store';

/** The profile's whole-year tax position, for any page that needs it. */
@Injectable({ providedIn: 'root' })
export class ProfileTax {
  private readonly person = inject(FinancialProfileStore);
  private readonly plan = inject(PlanContextStore);
  private readonly estimator = inject(SalaryEstimator);
  private readonly taxYears = inject(TaxYearService);
  private readonly rates = inject(RatesService);

  /** Null without a profile, tax data or a salary that can be worked out. */
  readonly position = computed<TaxPosition | null>(() => {
    const data = this.taxYears.taxYear();
    const tables = this.estimator.tables();
    const salary = this.plan.sharedSalary();
    if (!this.person.isSetUp() || !data || !tables || !salary?.ok) return null;
    const p = this.person.profile();
    const gross = salary.payslip.annual.gross;
    const employer = p.employerRetirementMonthly * MONTHS_PER_YEAR;
    const cash = this.rates.assumptions()?.cashReturn.valuePercent ?? 0;
    return taxPosition(
      {
        age: p.age,
        disability: p.disability,
        medicalMembers: p.medicalMembers,
        medicalContributionAnnual: p.medicalContributionMonthly * MONTHS_PER_YEAR,
        medicalOutOfPocketAnnual: p.medicalOutOfPocketAnnual,
        remunerationAnnual: gross + employer,
        retirementContributionsAnnual:
          (p.employeeRetirementMonthly + p.employerRetirementMonthly + p.raMonthly) *
          MONTHS_PER_YEAR,
        bonusAnnual: p.bonusAnnual,
        sideIncomeAnnual: p.sideIncomeMonthly * MONTHS_PER_YEAR,
        rentalIncomeAnnual: p.rentalIncomeMonthly * MONTHS_PER_YEAR,
        interestAnnual: (p.interestBearing * cash) / 100,
      },
      tables,
      {
        interestExemption: data.interestExemption.value,
        provisionalTaxExemption: data.provisionalTaxExemption.value,
      },
    );
  });
}
