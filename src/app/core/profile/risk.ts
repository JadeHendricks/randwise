/** Goals, risk comfort and what each risk level assumes about returns. Pure TypeScript. */
import type { Assumptions } from '../data/assumptions';
import { RETIREMENT_PREMIUM_PP } from '../retire/retire-inputs';

export type PlanGoal =
  | 'retire-early'
  | 'pay-less-tax'
  | 'build-tfsa'
  | 'emergency-fund'
  | 'buy-home';

export type PlanRisk = 'cautious' | 'balanced' | 'adventurous';

/** Growth above CPI, in percentage points. */
const PREMIUM_PP: Record<PlanRisk, number> = { cautious: 2, balanced: 5, adventurous: 7 };

/** Avoids float noise such as 4.5 + 5 = 9.500000000000002. */
const round2 = (n: number) => Math.round(n * 100) / 100;

const cpiPercent = (assumptions: Assumptions | null) =>
  assumptions ? assumptions.inflation.valuePercent : 0;

/** The yearly return before retirement for a risk comfort: CPI plus its premium. */
export function riskReturnPercent(risk: PlanRisk, assumptions: Assumptions | null): number {
  return round2(cpiPercent(assumptions) + PREMIUM_PP[risk]);
}

/** The yearly return once retired: never above the return before retirement. */
export function retirementReturnPercent(risk: PlanRisk, assumptions: Assumptions | null): number {
  return Math.min(
    riskReturnPercent(risk, assumptions),
    round2(cpiPercent(assumptions) + RETIREMENT_PREMIUM_PP),
  );
}
