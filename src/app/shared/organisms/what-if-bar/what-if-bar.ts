import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
  input,
} from '@angular/core';

import { PlanContextStore } from '../../../core/plan/plan-context.store';
import { SalaryInputsStore } from '../../../core/salary/salary-inputs.store';
import { ToolboxStore } from '../../../core/toolbox/toolbox.store';
import { Button } from '../../atoms/button/button';
import { Chip } from '../../atoms/chip/chip';

/**
 * Says when the current page differs from the profile, and puts it back. One bar in the shell, so
 * every calculator behaves the same way.
 */
@Component({
  selector: 'rw-what-if-bar',
  imports: [Button, Chip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'rw-what-if-bar' },
  template: `
    @if (page()?.active()) {
      <div class="rw-what-if-bar__bar" role="status">
        <rw-chip label="What-if" tone="info" />
        <p class="rw-what-if-bar__text">
          This page differs from your profile. Your profile has not changed.
        </p>
        <button type="button" rw-button variant="secondary" size="sm" (click)="page()?.reset()">
          Back to my figures
        </button>
      </div>
    }
  `,
})
export class WhatIfBar {
  /** The current URL, without a leading slash. */
  readonly path = input.required<string>();

  private readonly salary = inject(SalaryInputsStore);
  private readonly plan = inject(PlanContextStore);
  private readonly toolbox = inject(ToolboxStore);

  protected readonly page = computed(() => {
    const { salary, plan, toolbox } = this;
    const pages: Record<string, { active: () => boolean; reset: () => void }> = {
      pay: { active: salary.isWhatIf, reset: () => salary.reset() },
      ra: { active: plan.raWhatIf, reset: () => plan.resetRa() },
      retire: { active: plan.retireWhatIf, reset: () => plan.resetRetire() },
      budget: { active: plan.budgetWhatIf, reset: () => plan.resetBudget() },
      journey: { active: plan.journeyWhatIf, reset: () => plan.resetJourney() },
      'toolbox/emergency-fund': {
        active: toolbox.emergencyFundWhatIf,
        reset: () => toolbox.resetEmergencyFund(),
      },
      'toolbox/home-loan': {
        active: toolbox.homeLoanWhatIf,
        reset: () => toolbox.resetHomeLoan(),
      },
      'toolbox/two-pot-withdrawal': {
        active: toolbox.twoPotWhatIf,
        reset: () => toolbox.resetTwoPot(),
      },
      'toolbox/tfsa-vs-taxable': {
        active: toolbox.investmentWhatIf,
        reset: () => toolbox.resetInvestment(),
      },
    };
    return pages[this.path()] ?? null;
  });
}
