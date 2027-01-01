import { Injectable, computed, inject, signal } from '@angular/core';

import { MONTHS_PER_YEAR, type PayPeriod, roundRand } from '../engine';
import { salaryFromProfile } from '../profile/financial-profile';
import { FinancialProfileStore } from '../profile/financial-profile.store';
import { isRecord } from '../session/restore';
import { SessionState } from '../session/session-state';
import { DEFAULT_SALARY_INPUTS, type SalaryInputs, sanitiseSalaryInputs } from './salary-inputs';

/**
 * The Pay page's salary: the profile's figures (or the example before a profile exists) with the
 * page's own edits on top. Once a profile exists those edits are a what-if that stays on Pay.
 */
@Injectable({ providedIn: 'root' })
export class SalaryInputsStore {
  private readonly session = inject(SessionState);
  private readonly profile = inject(FinancialProfileStore);
  readonly hasProfile = this.profile.isSetUp;
  private readonly saved = this.session.read('salary')?.['inputs'];
  private readonly overrides = signal<Partial<SalaryInputs>>(restore(this.saved));
  private readonly edited = signal(isRecord(this.saved));

  private readonly base = computed<SalaryInputs>(() =>
    this.profile.isSetUp() ? salaryFromProfile(this.profile.profile()) : DEFAULT_SALARY_INPUTS,
  );
  /** What the Pay page works from. */
  readonly inputs = computed<SalaryInputs>(() => ({ ...this.base(), ...this.overrides() }));
  /** What other pages follow: the profile once there is one, otherwise the Pay page. */
  readonly shared = computed<SalaryInputs>(() =>
    this.profile.isSetUp() ? this.base() : this.inputs(),
  );
  /** True until there is a profile or an edit, so screens can label the figures as an example. */
  readonly isExample = computed(() => !this.edited() && !this.profile.isSetUp());
  /** True while the Pay page differs from the profile. */
  readonly isWhatIf = computed(
    () => this.profile.isSetUp() && !sameSalary(this.inputs(), this.base()),
  );

  constructor() {
    this.session.keep('salary', () => (this.edited() ? { inputs: this.overrides() } : null));
  }

  /** Merges a patch after sanitising it (see `sanitiseSalaryInputs`). */
  update(patch: Partial<SalaryInputs>): void {
    const before = this.inputs();
    const after = sanitiseSalaryInputs(patch, before);
    this.overrides.update((all) => {
      const next: Record<string, unknown> = { ...all };
      for (const key of Object.keys(after) as (keyof SalaryInputs)[]) {
        if (after[key] !== before[key] || patch[key] === after[key]) next[key] = after[key];
      }
      return next as Partial<SalaryInputs>;
    });
    this.edited.set(true);
  }

  /** Switches between monthly and annual, converting `amount` so the same salary is described. */
  setPeriod(period: PayPeriod): void {
    const { period: current, amount } = this.inputs();
    if (period === current) return;
    // Why: round to cents so toggling back and forth never drifts.
    const converted = period === 'annual' ? amount * MONTHS_PER_YEAR : amount / MONTHS_PER_YEAR;
    this.update({ period, amount: roundRand(converted) });
  }

  /** Drops the page's edits: back to the profile, or to the example. */
  reset(): void {
    this.overrides.set({});
    this.edited.set(false);
  }
}

/** The saved edits, each through the same sanitiser a typed value gets. */
function restore(saved: unknown): Partial<SalaryInputs> {
  if (!isRecord(saved)) return {};
  const clean = sanitiseSalaryInputs(saved, DEFAULT_SALARY_INPUTS);
  return Object.fromEntries(
    Object.entries(clean).filter(([key]) => key in saved),
  ) as Partial<SalaryInputs>;
}

/** The same salary, however it is written: R30 000 a month is R360 000 a year. */
function sameSalary(a: SalaryInputs, b: SalaryInputs): boolean {
  const monthly = (s: SalaryInputs) =>
    roundRand(s.period === 'monthly' ? s.amount : s.amount / MONTHS_PER_YEAR);
  return (Object.keys(a) as (keyof SalaryInputs)[]).every((key) =>
    key === 'amount' ? monthly(a) === monthly(b) : key === 'period' || a[key] === b[key],
  );
}
