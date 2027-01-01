import { BUDGET_SETTINGS_DEFAULT, sanitiseBudgetSettings } from '../budget/budget-inputs';
import type { BudgetSentLines } from '../budget/budget-inputs';
import { type BudgetLocalState, type BudgetSlice, freshBudgetSlice } from '../budget/budget-slice';
import {
  BUDGET_GROUPS,
  BUDGET_PRESETS,
  type BudgetCategory,
  type BudgetKind,
  type BudgetPresetId,
} from '../engine';
import { type JourneyPlanFields, sanitiseJourneyPlan } from '../journey/journey-inputs';
import type { BudgetContext, JourneySlice } from '../journey/journey-slice';
import { HANDOFF_SOURCE_LABELS, type HandoffSource } from '../plan/handoff';
import { type RaHandoffValues, profileFromSalary, raHandoffFrom } from '../plan/plan-profile';
import { sanitiseRaProfile } from '../ra/ra-inputs';
import { DEFAULT_SALARY_INPUTS, sanitiseSalaryInputs } from '../salary/salary-inputs';
import { isRecord } from './restore';

const DEFAULT_PROFILE = raHandoffFrom(profileFromSalary(DEFAULT_SALARY_INPUTS, null));

interface PlanState<P> {
  readonly plan: P;
  readonly profile: RaHandoffValues | null;
  readonly planEdited: boolean;
}

type PlanSlice<P> = PlanState<P> & {
  readonly from: HandoffSource | null;
  readonly undo: PlanState<P> | null;
};

function sourceOf(value: unknown): HandoffSource | null {
  return typeof value === 'string' && Object.hasOwn(HANDOFF_SOURCE_LABELS, value)
    ? (value as HandoffSource)
    : null;
}

function planState<P>(
  saved: Record<string, unknown>,
  defaults: P,
  sanitise: (patch: Partial<P>, current: P) => P,
): PlanState<P> {
  const planEdited = saved['planEdited'] === true;
  const plan = saved['plan'];
  const profile = saved['profile'];
  return {
    // Why: an untouched plan takes today's defaults, so it keeps following the published rates.
    plan: planEdited && isRecord(plan) ? sanitise(plan as Partial<P>, defaults) : defaults,
    profile: isRecord(profile) ? sanitiseRaProfile(profile, DEFAULT_PROFILE) : null,
    planEdited,
  };
}

/** The RA and Retire slices (and the shared part of the Journey slice). */
export function restorePlanSlice<P>(
  saved: Record<string, unknown>,
  defaults: P,
  sanitise: (patch: Partial<P>, current: P) => P,
): PlanSlice<P> {
  const undo = saved['undo'];
  return {
    ...planState(saved, defaults, sanitise),
    from: sourceOf(saved['from']),
    undo: isRecord(undo) ? planState(undo, defaults, sanitise) : null,
  };
}

function budgetContext(value: unknown): BudgetContext | null {
  if (!isRecord(value) || !isAmount(value['emergencyMonthly'])) return null;
  const net = value['netMonthly'];
  return {
    netMonthly: isAmount(net) ? net : null,
    emergencyMonthly: value['emergencyMonthly'],
  };
}

export function restoreJourneySlice(
  saved: Record<string, unknown>,
  defaults: JourneyPlanFields,
): JourneySlice {
  const base = restorePlanSlice(saved, defaults, sanitiseJourneyPlan);
  const undo = saved['undo'];
  return {
    ...base,
    budgetContext: budgetContext(saved['budgetContext']),
    undo:
      base.undo && isRecord(undo)
        ? { ...base.undo, budgetContext: budgetContext(undo['budgetContext']) }
        : null,
  };
}

// A Record, so that adding a kind to the engine without listing it here fails the build.
const KINDS: Record<BudgetKind, true> = {
  housing: true,
  groceries: true,
  transport: true,
  insurance: true,
  utilities: true,
  'needs-other': true,
  wants: true,
  ra: true,
  tfsa: true,
  emergency: true,
  debt: true,
  'savings-other': true,
  custom: true,
};

function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isCategory(value: unknown): value is BudgetCategory {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['name'] === 'string' &&
    BUDGET_GROUPS.some((group) => group === value['group']) &&
    typeof value['kind'] === 'string' &&
    Object.hasOwn(KINDS, value['kind']) &&
    isAmount(value['amount']) &&
    isAmount(value['share'])
  );
}

function sentLines(value: unknown): BudgetSentLines | null {
  if (!isRecord(value)) return null;
  const pick = (key: string) => (isAmount(value[key]) ? value[key] : undefined);
  return {
    raMonthly: pick('raMonthly'),
    tfsaMonthly: pick('tfsaMonthly'),
    emergencyMonthly: pick('emergencyMonthly'),
  };
}

function budgetState(saved: Record<string, unknown>): BudgetLocalState {
  const income = saved['income'];
  const categories = saved['categories'];
  const settings = saved['settings'];
  const nextCustomId = saved['nextCustomId'];
  const presetId = saved['presetId'];
  const lines =
    Array.isArray(categories) && categories.every(isCategory) ? categories.slice() : null;
  const sent = sentLines(saved['sentLines']);
  const known =
    typeof presetId === 'string' &&
    (Object.hasOwn(BUDGET_PRESETS, presetId) || (presetId === 'custom' && (!!lines || !!sent)));
  return {
    income: isRecord(income) ? sanitiseSalaryInputs(income, DEFAULT_SALARY_INPUTS) : null,
    categories: lines,
    sentLines: sent,
    presetId: known ? (presetId as BudgetPresetId | 'custom') : freshBudgetSlice().presetId,
    settings: sanitiseBudgetSettings(isRecord(settings) ? settings : {}, BUDGET_SETTINGS_DEFAULT),
    edited: saved['edited'] === true,
    nextCustomId:
      typeof nextCustomId === 'number' && Number.isInteger(nextCustomId) && nextCustomId > 0
        ? nextCustomId
        : 1,
  };
}

export function restoreBudgetSlice(saved: Record<string, unknown>): BudgetSlice {
  const undo = saved['undo'];
  return {
    ...budgetState(saved),
    from: sourceOf(saved['from']),
    undo: isRecord(undo) ? budgetState(undo) : null,
  };
}
