import { Injectable, computed, inject, signal } from '@angular/core';

import { MONTHS_PER_YEAR, type PayPeriod, roundRand } from '../engine';
import { isRecord } from '../session/restore';
import { SessionState } from '../session/session-state';
import { DEFAULT_SALARY_INPUTS, type SalaryInputs, sanitiseSalaryInputs } from './salary-inputs';

/**
 * The one Salary situation shared by the Pay page and the dashboard card.
 * Kept for the tab's session (see SessionState), so a reload keeps the figures.
 */
@Injectable({ providedIn: 'root' })
export class SalaryInputsStore {
  private readonly session = inject(SessionState);
  private readonly saved = this.session.read('salary')?.['inputs'];
  private readonly state = signal<SalaryInputs>(
    isRecord(this.saved)
      ? sanitiseSalaryInputs(this.saved, DEFAULT_SALARY_INPUTS)
      : DEFAULT_SALARY_INPUTS,
  );
  private readonly edited = signal(isRecord(this.saved));

  readonly inputs = this.state.asReadonly();
  /** True until the first edit, so screens can label the figures as an example. */
  readonly isExample = computed(() => !this.edited());

  constructor() {
    this.session.keep('salary', () => (this.edited() ? { inputs: this.state() } : null));
  }

  /** Merges a patch after sanitising it (see `sanitiseSalaryInputs`). */
  update(patch: Partial<SalaryInputs>): void {
    this.state.update((current) => sanitiseSalaryInputs(patch, current));
    this.edited.set(true);
  }

  /** Switches between monthly and annual, converting `amount` so the same salary is described. */
  setPeriod(period: PayPeriod): void {
    const { period: current, amount } = this.state();
    if (period === current) return;
    // Why: round to cents so toggling back and forth never drifts.
    const converted = period === 'annual' ? amount * MONTHS_PER_YEAR : amount / MONTHS_PER_YEAR;
    this.update({ period, amount: roundRand(converted) });
  }

  reset(): void {
    this.state.set(DEFAULT_SALARY_INPUTS);
    this.edited.set(false);
  }
}
