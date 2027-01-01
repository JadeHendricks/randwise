import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { essentialOutgoings, totalDebt } from '../../core/profile/financial-profile';
import { FinancialProfileStore } from '../../core/profile/financial-profile.store';
import { PROFILE_SECTIONS } from '../../core/profile/profile-sections';
import { PlanContextStore } from '../../core/plan/plan-context.store';
import { SalaryInputsStore } from '../../core/salary/salary-inputs.store';
import { Button } from '../../shared/atoms/button/button';
import { Card } from '../../shared/atoms/card/card';
import { formatRand } from '../../shared/format/format-rand';
import { StepProgress } from '../../shared/molecules/step-progress/step-progress';
import { ProfileSection } from '../../shared/organisms/profile-section/profile-section';

/** One guided setup of the profile. Every step can be skipped. */
@Component({
  selector: 'rw-start-page',
  imports: [Button, Card, ProfileSection, RouterLink, StepProgress],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="setup">
      <rw-step-progress label="Setup progress" [current]="index() + 1" [total]="steps" />
      <rw-card padding="lg">
        <h2 #heading class="setup__title" tabindex="-1">
          {{ section()?.title ?? 'Check your details' }}
        </h2>

        @if (section(); as current) {
          <p class="setup__intro">{{ current.intro }}</p>
          <rw-profile-section [section]="current" />
        } @else {
          <dl class="setup__summary">
            @for (row of summary(); track row.title) {
              <div class="setup__row">
                <dt class="setup__term">{{ row.title }}</dt>
                <dd class="setup__value">{{ row.value }}</dd>
                <dd>
                  <button type="button" rw-button variant="ghost" size="sm" (click)="go(row.step)">
                    Change {{ row.title.toLowerCase() }}
                  </button>
                </dd>
              </div>
            }
          </dl>
        }

        <p class="setup__take-home" aria-live="polite">
          Take-home pay: <strong>{{ takeHome() }}</strong> a month
        </p>

        <div class="setup__actions">
          @if (index() > 0) {
            <button type="button" rw-button variant="secondary" (click)="go(index() - 1)">
              Back
            </button>
          }
          @if (section()) {
            <button type="button" rw-button variant="ghost" (click)="go(index() + 1)">Skip</button>
            <button type="button" rw-button (click)="next()">Next</button>
          } @else {
            <a rw-button routerLink="/">Go to my dashboard</a>
          }
        </div>
      </rw-card>
    </div>
  `,
  styleUrl: './setup.scss',
})
export class StartPage {
  private readonly store = inject(FinancialProfileStore);
  private readonly context = inject(PlanContextStore);
  private readonly salary = inject(SalaryInputsStore);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  /** The sections, then the review. */
  protected readonly steps = PROFILE_SECTIONS.length + 1;
  protected readonly index = signal(0);
  protected readonly section = computed(() => PROFILE_SECTIONS[this.index()] ?? null);
  protected readonly takeHome = computed(() => {
    const estimate = this.context.sharedSalary();
    return estimate?.ok ? formatRand(estimate.payslip.monthly.netPay) : 'not available';
  });

  protected readonly summary = computed(() => {
    const p = this.store.profile();
    const values: Record<string, string> = {
      about: `Age ${p.age}, ${p.dependants} dependants`,
      income: `${formatRand(p.amount)} ${p.basis} a ${p.period === 'monthly' ? 'month' : 'year'}`,
      deductions: `${p.medicalMembers} on medical aid`,
      retirement: `${formatRand(p.raMonthly)} a month to an RA, retire at ${p.retirementAge}`,
      savings: `Emergency ${formatRand(p.emergencyFund)}, TFSA ${formatRand(p.tfsaBalance)}`,
      debts: `${p.debts.length} debts, ${formatRand(totalDebt(p))} owed`,
      home: `${p.homeStatus === 'own' ? 'Owning' : 'Renting'}, ${formatRand(p.housingMonthly)} a month`,
      spending: `${formatRand(essentialOutgoings(p))} a month on essentials`,
      insurance: `Life cover ${formatRand(p.lifeCover)}, ${p.hasWill ? 'has a will' : 'no will'}`,
      goals: `${p.goals.length} goals, ${p.risk} risk`,
    };
    return PROFILE_SECTIONS.map((section, step) => ({
      step,
      title: section.title,
      value: this.store.done().includes(section.id) ? values[section.id] : 'Skipped',
    }));
  });

  constructor() {
    // Figures already typed on the Pay page start the profile off.
    if (!this.salary.isExample() && !this.store.isSetUp()) this.store.seed(this.salary.inputs());
  }

  protected next(): void {
    const section = this.section();
    if (section) {
      this.store.confirm(section.id);
      // Pay's own edits are now in the profile; keeping them would mark Pay as a what-if.
      if (section.id === 'income') this.salary.reset();
    }
    this.go(this.index() + 1);
  }

  protected go(step: number): void {
    this.index.set(Math.min(this.steps - 1, Math.max(0, step)));
    // Why: the step changes in place, so move focus to its heading for keyboard and screen readers.
    this.heading().nativeElement.focus();
  }
}
