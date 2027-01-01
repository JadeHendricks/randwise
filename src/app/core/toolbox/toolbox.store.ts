import { Injectable, computed, inject, signal } from '@angular/core';

import { RatesService } from '../data/rates.service';
import { TaxYearService } from '../data/tax-year.service';
import {
  type InvestmentTaxRules,
  type TwoPotRules,
  roundRand,
  toInvestmentTaxRules,
  toRaRules,
} from '../engine';
import { PlanContextStore } from '../plan/plan-context.store';
import { debtMinimums, essentialOutgoings } from '../profile/financial-profile';
import { FinancialProfileStore } from '../profile/financial-profile.store';
import { SalaryEstimator } from '../salary/salary-estimator';
import { DEFAULT_SALARY_INPUTS } from '../salary/salary-inputs';
import { restoreOverrides } from '../session/restore';
import { SessionState } from '../session/session-state';
import { type EmergencyFundEstimate, estimateEmergencyFund } from './estimate-emergency-fund';
import { type HomeLoanEstimate, estimateHomeLoan } from './estimate-home-loan';
import { type InvestmentEstimate, estimateInvestment } from './estimate-investment';
import { type TwoPotEstimate, estimateTwoPot } from './estimate-two-pot';
import {
  type EmergencyFundInputs,
  type HomeLoanInputs,
  type InvestmentInputs,
  type TwoPotInputs,
  emergencyFundDefaults,
  homeLoanDefaults,
  investmentDefaults,
  overridesAfter,
  percentFromFraction,
  sanitiseEmergencyFund,
  sanitiseHomeLoan,
  sanitiseInvestment,
  sanitiseTwoPot,
  twoPotDefaults,
} from './toolbox-inputs';

/**
 * The inputs and answers of the four Toolbox calculators. Each tool keeps an `overrides` object
 * with only the fields the user typed, and its inputs are `{ ...defaults, ...overrides }`, so a
 * field that has not been touched keeps following the published-rate assumptions and the Pay page
 * (income, age, medical aid, marginal rate) and stops following once it is edited. This store is
 * wiring only: the maths is in the pure files under `core/toolbox` and `core/engine`. The overrides
 * are kept for the tab's session.
 */
@Injectable({ providedIn: 'root' })
export class ToolboxStore {
  private readonly rates = inject(RatesService);
  private readonly taxYears = inject(TaxYearService);
  private readonly estimator = inject(SalaryEstimator);
  private readonly plan = inject(PlanContextStore);
  private readonly person = inject(FinancialProfileStore);
  readonly hasProfile = this.person.isSetUp;
  /** The profile once there is one; null keeps every tool on its example. */
  private readonly mine = computed(() => (this.person.isSetUp() ? this.person.profile() : null));
  private readonly session = inject(SessionState);
  private readonly saved = this.session.read('toolbox') ?? {};

  /** Prime lending rate as a percent, or null when the rates are unavailable. */
  readonly prime = computed<number | null>(() => this.rates.rates()?.prime.valuePercent ?? null);

  /**
   * What the Budget counts as needs, rands a month, for the emergency fund target; null while the
   * Budget has no good estimate.
   */
  readonly budgetNeeds = computed<number | null>(() => {
    const estimate = this.plan.budgetEstimate();
    return estimate?.ok ? estimate.limits.emergency.needsMonthly : null;
  });

  /** The Pay page figures the tools follow, resolved once. */
  private readonly pay = computed(() => {
    const profile = this.plan.profile();
    const estimate = this.plan.sharedSalary();
    const slip = estimate?.ok ? estimate.payslip : null;
    return {
      grossMonthly: profile.grossMonthly,
      age: profile.age,
      medicalMembers: profile.medicalMembers,
      employeeRetirementMonthly: profile.employeeRetirementMonthly,
      employerRetirementMonthly: profile.employerRetirementMonthly,
      // Without a good Pay estimate there is no taxable income or marginal rate to follow.
      taxableIncomeAnnual: slip ? roundRand(slip.annual.taxableIncome) : 0,
      marginalRatePercent: slip ? percentFromFraction(slip.marginalRate) : 0,
    };
  });

  /** True when the published rates could not be read, so rate defaults start at 0. */
  private readonly ratesUnavailable = computed(() => this.rates.assumptions() === null);

  /** Two-pot withdrawal rules and the investment tax rules; null without tax data. */
  private readonly twoPotRules = computed<TwoPotRules | null>(() => {
    const data = this.taxYears.taxYear();
    return data ? toRaRules(data) : null;
  });
  private readonly investmentRules = computed<InvestmentTaxRules | null>(() => {
    const data = this.taxYears.taxYear();
    return data ? toInvestmentTaxRules(data) : null;
  });

  constructor() {
    this.session.keep('toolbox', () => {
      const all = {
        emergencyFund: this.emergencyFundOverrides(),
        homeLoan: this.homeLoanOverrides(),
        twoPot: this.twoPotOverrides(),
        investment: this.investmentOverrides(),
      };
      return Object.values(all).some((overrides) => Object.keys(overrides).length > 0) ? all : null;
    });
  }

  private emergencyFromProfile(): Partial<EmergencyFundInputs> {
    const p = this.mine();
    if (!p) return {};
    const essentials = essentialOutgoings(p);
    return {
      ...(essentials > 0 ? { monthlyExpenses: essentials } : {}),
      targetMonths: p.incomeVaries ? 6 : 3,
      currentSavings: p.emergencyFund,
    };
  }

  private homeFromProfile(): Partial<HomeLoanInputs> {
    const p = this.mine();
    return p ? { existingDebtMonthly: debtMinimums(p) } : {};
  }

  private twoPotFromProfile(): Partial<TwoPotInputs> {
    const p = this.mine();
    if (!p) return {};
    return {
      yearsToRetirement: Math.max(0, p.retirementAge - p.age),
      ...(p.raSavingsPot > 0 ? { withdrawal: Math.min(20_000, p.raSavingsPot) } : {}),
    };
  }

  private investmentFromProfile(): Partial<InvestmentInputs> {
    const p = this.mine();
    return p
      ? { tfsaLifetimeUsed: p.tfsaLifetimeUsed, annualFeePercent: p.annualFeePercent }
      : {};
  }

  // Emergency fund ----------------------------------------------------------------------------

  private readonly emergencyFundOverrides = signal<Partial<EmergencyFundInputs>>(
    restoreOverrides(
      this.saved['emergencyFund'],
      emergencyFundDefaults(null),
      sanitiseEmergencyFund,
    ),
  );

  readonly emergencyFundInputs = computed<EmergencyFundInputs>(() => ({
    ...emergencyFundDefaults(this.rates.assumptions()),
    ...this.emergencyFromProfile(),
    ...this.emergencyFundOverrides(),
  }));
  /** True while no field has been edited. */
  readonly emergencyFundIsExample = computed(
    () => !this.mine() && Object.keys(this.emergencyFundOverrides()).length === 0,
  );
  readonly emergencyFundWhatIf = computed(
    () => !!this.mine() && Object.keys(this.emergencyFundOverrides()).length > 0,
  );
  /** Needs no tax data, so it is never null. */
  readonly emergencyFundEstimate = computed<EmergencyFundEstimate>(() =>
    estimateEmergencyFund(this.emergencyFundInputs()),
  );

  updateEmergencyFund(patch: Partial<EmergencyFundInputs>): void {
    const before = this.emergencyFundInputs();
    const after = sanitiseEmergencyFund(patch, before);
    this.emergencyFundOverrides.update((all) => overridesAfter(all, patch, before, after));
  }

  resetEmergencyFund(): void {
    this.emergencyFundOverrides.set({});
  }

  // Home loan ---------------------------------------------------------------------------------

  private readonly homeLoanOverrides = signal<Partial<HomeLoanInputs>>(
    restoreOverrides(
      this.saved['homeLoan'],
      { ...homeLoanDefaults(null), grossMonthly: 0 },
      sanitiseHomeLoan,
    ),
  );

  readonly homeLoanInputs = computed<HomeLoanInputs>(() => ({
    ...homeLoanDefaults(this.prime()),
    grossMonthly: this.pay().grossMonthly,
    ...this.homeFromProfile(),
    ...this.homeLoanOverrides(),
  }));
  readonly homeLoanIsExample = computed(
    () => !this.mine() && Object.keys(this.homeLoanOverrides()).length === 0,
  );
  readonly homeLoanWhatIf = computed(
    () => !!this.mine() && Object.keys(this.homeLoanOverrides()).length > 0,
  );
  /** Null only without tax data (take-home pay needs the tables). */
  readonly homeLoanEstimate = computed<HomeLoanEstimate | null>(() => {
    const tables = this.estimator.tables();
    return tables
      ? estimateHomeLoan(this.homeLoanInputs(), this.pay(), tables, this.prime() !== null)
      : null;
  });

  updateHomeLoan(patch: Partial<HomeLoanInputs>): void {
    const before = this.homeLoanInputs();
    const after = sanitiseHomeLoan(patch, before);
    this.homeLoanOverrides.update((all) => overridesAfter(all, patch, before, after));
  }

  resetHomeLoan(): void {
    this.homeLoanOverrides.set({});
  }

  // Two-pot withdrawal ------------------------------------------------------------------------

  private readonly twoPotOverrides = signal<Partial<TwoPotInputs>>(
    restoreOverrides(
      this.saved['twoPot'],
      {
        ...twoPotDefaults(null),
        taxableIncomeAnnual: 0,
        age: DEFAULT_SALARY_INPUTS.age,
        medicalMembers: 0,
      },
      sanitiseTwoPot,
    ),
  );

  readonly twoPotInputs = computed<TwoPotInputs>(() => {
    const { taxableIncomeAnnual, age, medicalMembers } = this.pay();
    return {
      ...twoPotDefaults(this.rates.assumptions()),
      taxableIncomeAnnual,
      age,
      medicalMembers,
      ...this.twoPotFromProfile(),
      ...this.twoPotOverrides(),
    };
  });
  readonly twoPotIsExample = computed(
    () => !this.mine() && Object.keys(this.twoPotOverrides()).length === 0,
  );
  /** What the profile says is in the savings pot; null without a profile. */
  readonly savingsPot = computed(() => this.mine()?.raSavingsPot ?? null);
  readonly twoPotWhatIf = computed(
    () => !!this.mine() && Object.keys(this.twoPotOverrides()).length > 0,
  );
  /** Null only without tax data. */
  readonly twoPotEstimate = computed<TwoPotEstimate | null>(() => {
    const tables = this.estimator.tables();
    const rules = this.twoPotRules();
    return tables && rules ? estimateTwoPot(this.twoPotInputs(), tables, rules) : null;
  });

  updateTwoPot(patch: Partial<TwoPotInputs>): void {
    const before = this.twoPotInputs();
    const after = sanitiseTwoPot(patch, before);
    this.twoPotOverrides.update((all) => overridesAfter(all, patch, before, after));
  }

  resetTwoPot(): void {
    this.twoPotOverrides.set({});
  }

  // TFSA against a taxable account ------------------------------------------------------------

  private readonly investmentOverrides = signal<Partial<InvestmentInputs>>(
    restoreOverrides(
      this.saved['investment'],
      { ...investmentDefaults(null), marginalRatePercent: 0, age: DEFAULT_SALARY_INPUTS.age },
      sanitiseInvestment,
    ),
  );

  readonly investmentInputs = computed<InvestmentInputs>(() => {
    const { marginalRatePercent, age } = this.pay();
    return {
      ...investmentDefaults(this.rates.assumptions()),
      marginalRatePercent,
      age,
      ...this.investmentFromProfile(),
      ...this.investmentOverrides(),
    };
  });
  readonly investmentIsExample = computed(
    () => !this.mine() && Object.keys(this.investmentOverrides()).length === 0,
  );
  readonly investmentWhatIf = computed(
    () => !!this.mine() && Object.keys(this.investmentOverrides()).length > 0,
  );
  /** Null only without tax data. */
  readonly investmentEstimate = computed<InvestmentEstimate | null>(() => {
    const rules = this.investmentRules();
    return rules
      ? estimateInvestment(this.investmentInputs(), rules, !this.ratesUnavailable())
      : null;
  });

  updateInvestment(patch: Partial<InvestmentInputs>): void {
    const before = this.investmentInputs();
    const after = sanitiseInvestment(patch, before);
    this.investmentOverrides.update((all) => overridesAfter(all, patch, before, after));
  }

  resetInvestment(): void {
    this.investmentOverrides.set({});
  }
}
