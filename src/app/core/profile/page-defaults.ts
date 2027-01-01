/**
 * What each calculator starts from once a profile exists. A page's own edits sit on top as a
 * "what-if" and never write back. Pure TypeScript.
 */
import type { BudgetSettings } from '../budget/budget-inputs';
import type { Assumptions } from '../data/assumptions';
import {
  type BudgetCategory,
  defaultBudgetCategories,
  distributeToGroups,
} from '../engine';
import type { JourneyPlanFields } from '../journey/journey-inputs';
import { riskReturnPercent, retirementReturnPercent } from '../plan/plan-answers';
import type { RaPlanFields } from '../ra/ra-inputs';
import type { RetirePlanFields } from '../retire/retire-inputs';
import { FinancialProfile, raBalance } from './financial-profile';

export function raFromProfile(
  p: FinancialProfile,
  base: RaPlanFields,
  assumptions: Assumptions | null,
): RaPlanFields {
  return {
    ...base,
    contributionMonthly: p.raMonthly,
    startingBalance: raBalance(p),
    retirementAge: p.retirementAge,
    returnPercent: assumptions ? riskReturnPercent(p.risk, assumptions) : base.returnPercent,
    annualFeePercent: p.annualFeePercent,
  };
}

export function retireFromProfile(
  p: FinancialProfile,
  base: RetirePlanFields,
  assumptions: Assumptions | null,
): RetirePlanFields {
  return {
    ...base,
    contributionMonthly: p.raMonthly,
    startingBalance: raBalance(p),
    retirementAge: p.retirementAge,
    goalNetMonthly: p.retirementIncomeMonthly > 0 ? p.retirementIncomeMonthly : base.goalNetMonthly,
    returnPercent: assumptions ? riskReturnPercent(p.risk, assumptions) : base.returnPercent,
    retirementReturnPercent: assumptions
      ? retirementReturnPercent(p.risk, assumptions)
      : base.retirementReturnPercent,
    annualFeePercent: p.annualFeePercent,
    indexTax: p.indexTax,
  };
}

export function journeyFromProfile(
  p: FinancialProfile,
  base: JourneyPlanFields,
  assumptions: Assumptions | null,
): JourneyPlanFields {
  const growth = assumptions ? riskReturnPercent(p.risk, assumptions) : base.returnPercent;
  return {
    ...base,
    contributionMonthly: p.raMonthly,
    startingBalance: raBalance(p),
    retirementAge: p.retirementAge,
    tfsaBalance: p.tfsaBalance,
    tfsaLifetimeUsed: p.tfsaLifetimeUsed,
    tfsaTopUpMonthly: p.tfsaMonthly,
    returnPercent: growth,
    tfsaReturnPercent: growth,
    annualFeePercent: p.annualFeePercent,
    indexTax: p.indexTax,
  };
}

export function budgetSettingsFromProfile(
  p: FinancialProfile,
  base: BudgetSettings,
): BudgetSettings {
  return {
    emergencyMonths: p.incomeVaries ? 6 : base.emergencyMonths,
    emergencySaved: p.emergencyFund,
    tfsaLifetimeUsed: p.tfsaLifetimeUsed,
  };
}

/** Budget lines from the profile's spending, or null when no spending has been entered. */
export function budgetLinesFromProfile(
  p: FinancialProfile,
  netMonthly: number,
): BudgetCategory[] | null {
  const needs = p.essentialsMonthly + p.housingMonthly;
  if (needs + p.wantsMonthly <= 0) return null;
  return distributeToGroups(defaultBudgetCategories(), {
    needs,
    wants: p.wantsMonthly,
    savings: Math.max(0, netMonthly - needs - p.wantsMonthly),
  });
}
