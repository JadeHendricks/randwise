import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
} from '@angular/core';

import { ProfileTax } from '../../../core/profile/profile-tax';
import { Card } from '../../atoms/card/card';
import { formatRand } from '../../format/format-rand';

/** Your whole tax year from the profile: what the monthly payslip does not show. */
@Component({
  selector: 'rw-tax-year-summary',
  imports: [Card],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'rw-tax-year-summary' },
  template: `
    @if (rows(); as list) {
      <rw-card padding="lg">
        <h2 class="rw-tax-year-summary__title">Your full tax year</h2>
        <dl class="rw-tax-year-summary__list">
          @for (row of list; track row.label) {
            <div class="rw-tax-year-summary__row">
              <dt>{{ row.label }}</dt>
              <dd class="rw-tax-year-summary__value">{{ row.value }}</dd>
            </div>
          }
        </dl>
        @if (provisional(); as note) {
          <p class="rw-tax-year-summary__note">{{ note }}</p>
        }
      </rw-card>
    }
  `,
})
export class TaxYearSummary {
  private readonly tax = inject(ProfileTax);

  protected readonly rows = computed(() => {
    const p = this.tax.position();
    if (!p) return null;
    const rows = [{ label: 'Tax on your salary', value: formatRand(p.salaryTax) }];
    const add = (amount: number, label: string, value = formatRand(amount)) => {
      if (amount > 0.005) rows.push({ label, value });
    };
    add(p.bonusTax, 'Tax on your bonus');
    add(p.bonusTax, 'Bonus after tax', formatRand(p.bonusAfterTax));
    add(p.otherIncomeTax, 'Tax on side, rental and interest income');
    add(p.additionalMedicalCredit, 'Less additional medical credit (claim when you file)');
    rows.push({ label: 'Total tax for the year', value: formatRand(p.totalTax) });
    return rows;
  });

  protected readonly provisional = computed(() => {
    const p = this.tax.position();
    if (!p?.provisionalTaxpayer) return null;
    const half = formatRand(p.otherIncomeTax / 2);
    return `You are likely a provisional taxpayer. Set aside about ${half} for each of the August and February payments.`;
  });
}
