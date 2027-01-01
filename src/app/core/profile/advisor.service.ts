import { Injectable, computed, inject } from '@angular/core';

import { TODAY } from '../data/data-source';
import { PRODUCTS } from '../data/products';
import { RatesService } from '../data/rates.service';
import { daysBetween, toLocalIsoDate } from '../data/tax-calendar';
import { TaxYearService } from '../data/tax-year.service';
import {
  type AdvisorFacts,
  MONTHS_PER_YEAR,
  advise,
  feeCost,
  healthScore,
  raHeadroom,
  raTaxSaving,
} from '../engine';
import { PlanContextStore } from '../plan/plan-context.store';
import { SalaryEstimator } from '../salary/salary-estimator';
import {
  DEBT_TYPES,
  debtMinimums,
  essentialOutgoings,
} from './financial-profile';
import { FinancialProfileStore } from './financial-profile.store';
import { netWorthOf } from './profile-net-worth';
import { ProfileTax } from './profile-tax';

const FEE_YEARS = 20;

/** Gathers the profile's facts and asks the advisor engine what to do about them. */
@Injectable({ providedIn: 'root' })
export class AdvisorService {
  private readonly person = inject(FinancialProfileStore);
  private readonly plan = inject(PlanContextStore);
  private readonly tax = inject(ProfileTax);
  private readonly estimator = inject(SalaryEstimator);
  private readonly taxYears = inject(TaxYearService);
  private readonly rates = inject(RatesService);
  private readonly today = toLocalIsoDate(inject(TODAY)());

  /** Null without a profile, tax data or a salary that can be worked out. */
  readonly facts = computed<AdvisorFacts | null>(() => {
    const data = this.taxYears.taxYear();
    const tables = this.estimator.tables();
    const salary = this.plan.sharedSalary();
    if (!this.person.isSetUp() || !data || !tables || !salary?.ok) return null;
    const p = this.person.profile();
    const slip = salary.payslip;
    const raSalary = {
      grossMonthly: slip.monthly.gross,
      age: p.age,
      medicalMembers: p.medicalMembers,
      employeeRetirementMonthly: p.employeeRetirementMonthly,
      employerRetirementMonthly: p.employerRetirementMonthly,
    };
    const headroom = Math.max(
      0,
      raHeadroom(raSalary, tables).headroom - p.raMonthly * MONTHS_PER_YEAR,
    );
    const spare =
      slip.monthly.netPay - essentialOutgoings(p) - p.wantsMonthly - p.raMonthly - p.tfsaMonthly;
    // Suggest half of what is spare, within the room that is left.
    const suggested = Math.round(Math.min(headroom, Math.max(0, spare) * 0.5 * MONTHS_PER_YEAR));
    const saving =
      suggested > 0
        ? raTaxSaving(raSalary, p.raMonthly + suggested / MONTHS_PER_YEAR, tables).saving -
          raTaxSaving(raSalary, p.raMonthly, tables).saving
        : 0;
    const { annualLimit, lifetimeLimit } = data.tfsa.value;
    const retire = this.plan.retireOutputs();
    const cpi = this.rates.assumptions()?.growthReturn.valuePercent ?? 0;
    return {
      netMonthly: slip.monthly.netPay,
      grossAnnual: slip.annual.gross,
      essentialsMonthly: essentialOutgoings(p),
      wantsMonthly: p.wantsMonthly,
      payrollRetirementMonthly: p.employeeRetirementMonthly + p.employerRetirementMonthly,
      raMonthly: p.raMonthly,
      tfsaMonthly: p.tfsaMonthly,
      emergencyFund: p.emergencyFund,
      emergencyMonths: p.incomeVaries ? 6 : 3,
      debts: p.debts.map((d) => ({
        label: DEBT_TYPES.find((t) => t.value === d.type)?.label ?? 'Debt',
        balance: d.balance,
        ratePercent: d.ratePercent,
      })),
      primePercent: this.rates.rates()?.prime.valuePercent ?? 0,
      unmatchedEmployerAnnual: p.unmatchedEmployerMonthly * MONTHS_PER_YEAR,
      raHeadroomAnnual: headroom,
      raSuggestedAnnual: suggested,
      raSuggestedSaving: saving,
      marginalRate: slip.marginalRate,
      tfsaRoom: Math.max(
        0,
        Math.min(annualLimit - p.tfsaThisYear, lifetimeLimit - p.tfsaLifetimeUsed),
      ),
      daysToTaxYearEnd: Math.max(0, daysBetween(this.today, data.period.end)),
      additionalMedicalCredit: this.tax.position()?.additionalMedicalCredit ?? 0,
      bondBalance: p.homeStatus === 'own' ? p.bondBalance : 0,
      bondRatePercent: p.bondRatePercent,
      expectedReturnPercent: Math.max(0, cpi - p.annualFeePercent),
      retirementFundedPercent: retire?.fundedPercent ?? null,
      retirementRequiredMonthly: retire?.requiredMonthly ?? null,
      dependants: p.dependants,
      lifeCover: p.lifeCover,
      disabilityCover: p.disabilityCover,
      hasWill: p.hasWill,
      raSavingsPot: p.raSavingsPot,
      ownsSomething: netWorthOf(p).totalAssets > 0,
    };
  });

  readonly recommendations = computed(() => {
    const facts = this.facts();
    return facts ? advise(facts, PRODUCTS.rules) : [];
  });

  readonly health = computed(() => {
    const facts = this.facts();
    return facts
      ? healthScore(facts, debtMinimums(this.person.profile()), PRODUCTS.rules)
      : null;
  });

  /** Each provider with what its fee would cost you over 20 years of your monthly saving. */
  readonly products = computed(() => {
    const p = this.person.profile();
    const monthly = p.raMonthly + p.tfsaMonthly || 1_000;
    const growth = (this.rates.assumptions()?.growthReturn.valuePercent ?? 0) / 100;
    return {
      checkedOn: PRODUCTS.checkedOn,
      monthly,
      years: FEE_YEARS,
      items: PRODUCTS.products.map((product) => ({
        ...product,
        cost:
          product.annualFeePercent === null
            ? null
            : feeCost(monthly, FEE_YEARS, growth, product.annualFeePercent / 100),
      })),
    };
  });
}
