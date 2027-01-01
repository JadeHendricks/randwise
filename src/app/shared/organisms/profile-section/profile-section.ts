import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
  input,
} from '@angular/core';

import {
  DEBT_TYPES,
  Debt,
  DebtType,
  FinancialProfile,
} from '../../../core/profile/financial-profile';
import { FinancialProfileStore } from '../../../core/profile/financial-profile.store';
import { FieldSpec, ProfileSectionSpec } from '../../../core/profile/profile-sections';
import type { PlanGoal } from '../../../core/plan/plan-answers';
import { AmountField } from '../../atoms/amount-field/amount-field';
import { Button } from '../../atoms/button/button';
import { SegmentedControl } from '../../molecules/segmented-control/segmented-control';

const YES_NO = [
  { value: 'no', label: 'No' },
  { value: 'yes', label: 'Yes' },
] as const;

const GOALS: readonly { readonly value: PlanGoal; readonly label: string }[] = [
  { value: 'retire-early', label: 'Retire early' },
  { value: 'pay-less-tax', label: 'Pay less tax' },
  { value: 'build-tfsa', label: 'Build tax-free savings' },
  { value: 'emergency-fund', label: 'Build an emergency fund' },
  { value: 'buy-home', label: 'Buy a home' },
];

/** The inputs of one profile section. Every change is written straight to the profile. */
@Component({
  selector: 'rw-profile-section',
  imports: [AmountField, Button, SegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'rw-profile-section' },
  template: `
    @for (field of section().fields; track field.key) {
      @switch (field.kind) {
        @case ('amount') {
          <rw-amount-field
            [label]="field.label"
            [value]="number(field)"
            [min]="field.min ?? 0"
            [max]="field.max ?? 1000000"
            [step]="field.step ?? 1"
            [prefix]="(field.unit ?? 'rand') === 'rand' ? 'R' : ''"
            [suffix]="field.unit === 'percent' ? '%' : ''"
            [hint]="field.hint ?? ''"
            (valueChange)="set(field.key, $event)"
          />
        }
        @case ('choice') {
          <rw-segmented-control
            [legend]="field.label"
            [options]="field.options"
            [value]="text(field)"
            (valueChange)="set(field.key, $event)"
          />
        }
        @case ('toggle') {
          <rw-segmented-control
            [legend]="field.label"
            [options]="yesNo"
            [value]="profile()[field.key] ? 'yes' : 'no'"
            (valueChange)="set(field.key, $event === 'yes')"
          />
        }
      }
    }

    @if (section().id === 'goals') {
      <fieldset class="rw-profile-section__checks">
        <legend class="rw-profile-section__legend">Your goals</legend>
        @for (goal of goals; track goal.value) {
          <label class="rw-profile-section__check">
            <input
              type="checkbox"
              [checked]="profile().goals.includes(goal.value)"
              (change)="toggleGoal(goal.value)"
            />
            <span>{{ goal.label }}</span>
          </label>
        }
      </fieldset>
    }

    @if (section().id === 'debts') {
      @for (debt of profile().debts; track debt.id) {
        <fieldset class="rw-profile-section__debt">
          <legend class="rw-profile-section__legend">Debt {{ $index + 1 }}</legend>
          <label class="rw-profile-section__select-label">
            Type
            <select class="rw-profile-section__select" (change)="setType(debt.id, $event)">
              @for (type of debtTypes; track type.value) {
                <option [value]="type.value" [selected]="type.value === debt.type">
                  {{ type.label }}
                </option>
              }
            </select>
          </label>
          <rw-amount-field
            label="Amount owed"
            prefix="R"
            [value]="debt.balance"
            [max]="5000000"
            (valueChange)="setDebt(debt.id, { balance: $event })"
          />
          <rw-amount-field
            label="Interest rate a year"
            suffix="%"
            [value]="debt.ratePercent"
            [max]="40"
            [step]="0.25"
            (valueChange)="setDebt(debt.id, { ratePercent: $event })"
          />
          <rw-amount-field
            label="Minimum repayment a month"
            prefix="R"
            [value]="debt.minimumMonthly"
            [max]="100000"
            (valueChange)="setDebt(debt.id, { minimumMonthly: $event })"
          />
          <button type="button" rw-button variant="ghost" size="sm" (click)="removeDebt(debt.id)">
            Remove debt {{ $index + 1 }}
          </button>
        </fieldset>
      }
      <button
        type="button"
        rw-button
        variant="secondary"
        size="sm"
        class="rw-profile-section__add"
        (click)="addDebt()"
      >
        Add a debt
      </button>
    }
  `,
})
export class ProfileSection {
  readonly section = input.required<ProfileSectionSpec>();

  private readonly store = inject(FinancialProfileStore);
  protected readonly profile = computed(() => this.store.profile());
  protected readonly yesNo = YES_NO;
  protected readonly goals = GOALS;
  protected readonly debtTypes = DEBT_TYPES;

  protected number(field: FieldSpec): number {
    return this.profile()[field.key] as number;
  }

  protected text(field: FieldSpec): string {
    return this.profile()[field.key] as string;
  }

  protected set(key: keyof FinancialProfile, value: unknown): void {
    this.store.update(this.section().id, { [key]: value });
  }

  protected toggleGoal(goal: PlanGoal): void {
    const goals = this.profile().goals;
    this.set('goals', goals.includes(goal) ? goals.filter((g) => g !== goal) : [...goals, goal]);
  }

  protected addDebt(): void {
    const debts = this.profile().debts;
    const id = Math.max(0, ...debts.map((d) => d.id)) + 1;
    this.set('debts', [
      ...debts,
      { id, type: 'credit-card', balance: 0, ratePercent: 20, minimumMonthly: 0 },
    ]);
  }

  protected setDebt(id: number, patch: Partial<Debt>): void {
    this.set(
      'debts',
      this.profile().debts.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    );
  }

  protected setType(id: number, event: Event): void {
    this.setDebt(id, { type: (event.target as HTMLSelectElement).value as DebtType });
  }

  protected removeDebt(id: number): void {
    this.set(
      'debts',
      this.profile().debts.filter((d) => d.id !== id),
    );
  }
}
