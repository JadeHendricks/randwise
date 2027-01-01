import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { formatShortDate } from '../../core/data/format-date';
import { ReportModel, text } from '../../core/pdf/report-model';
import { AdvisorService } from '../../core/profile/advisor.service';
import { FinancialProfileStore } from '../../core/profile/financial-profile.store';
import { Button } from '../../shared/atoms/button/button';
import { Card } from '../../shared/atoms/card/card';
import { formatRand } from '../../shared/format/format-rand';
import { DownloadPdf } from '../../shared/molecules/download-pdf/download-pdf';
import { ActionList } from '../../shared/organisms/action-list/action-list';

const CATEGORY = {
  tfsa: 'Tax-free savings',
  ra: 'Retirement annuity',
  etf: 'Index fund (ETF)',
  'money-market': 'Money market',
} as const;

/** Everything the advisor suggests, and what each provider would cost. */
@Component({
  selector: 'rw-plan-page',
  imports: [ActionList, Button, Card, DownloadPdf, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tool-simple">
      @if (!person.isSetUp()) {
        <rw-card padding="lg">
          <h2 class="tool-simple__title">Your action plan starts with your profile</h2>
          <p class="tool-simple__note">A few minutes of questions, every one of them skippable.</p>
          <a rw-button routerLink="/start">Set up your profile</a>
        </rw-card>
      } @else {
        <rw-card padding="lg">
          <h2 class="tool-simple__title">To do</h2>
          @if (open().length > 0) {
            <rw-action-list [items]="open()" />
          } @else {
            <p>Nothing outstanding.</p>
          }
        </rw-card>
        @if (done().length > 0) {
          <rw-card padding="lg">
            <h2 class="tool-simple__title">Done</h2>
            <rw-action-list [items]="done()" />
          </rw-card>
        }

        <rw-card padding="lg">
          <h2 class="tool-simple__title">Where you could invest</h2>
          <p class="tool-simple__note">{{ providerNote() }}</p>
          <ul class="tool-simple__list">
            @for (product of providers(); track product.id) {
              <li>
                <h3>{{ product.name }}</h3>
                <p>{{ product.category }} · {{ product.provider }}</p>
                <p class="tool-simple__note">{{ product.feeNote }} {{ product.cost }}</p>
                <a class="tool-simple__link" [href]="product.source" target="_blank" rel="noopener noreferrer">
                  {{ product.provider }} source
                </a>
              </li>
            }
          </ul>
        </rw-card>
        <rw-download-pdf [report]="report()" />
      }
    </div>
  `,
  styleUrl: '../toolbox/tool-simple.scss',
})
export class PlanPage {
  protected readonly person = inject(FinancialProfileStore);
  private readonly advisor = inject(AdvisorService);

  protected readonly open = computed(() =>
    this.advisor.recommendations().filter((r) => r.status !== 'done'),
  );
  protected readonly done = computed(() =>
    this.advisor.recommendations().filter((r) => r.status === 'done'),
  );

  protected readonly providerNote = computed(() => {
    const { checkedOn, monthly, years } = this.advisor.products();
    return `Fees checked ${formatShortDate(checkedOn)}. Cost shown for ${formatRand(Math.round(monthly))} a month over ${years} years. Confirm with the provider before you invest.`;
  });

  protected readonly providers = computed(() =>
    this.advisor.products().items.map((item) => ({
      ...item,
      category: CATEGORY[item.category],
      cost:
        item.cost === null
          ? ''
          : `This fee would cost about ${formatRand(Math.round(item.cost))}.`,
    })),
  );

  protected readonly report = computed<ReportModel>(() => ({
    id: 'plan',
    title: 'Your action plan',
    subtitle: `${this.open().length} things to do`,
    inputs: [],
    results: [
      {
        heading: 'To do',
        rows: this.open().map((r, i) => ({
          label: `${i + 1}. ${r.title}`,
          value: text(r.impact || '-'),
          detail: r.why,
        })),
      },
      {
        heading: 'Done',
        rows: this.done().map((r) => ({ label: r.title, value: text('Done'), detail: r.why })),
      },
    ],
    charts: [],
    warnings: [],
    notes: ['General guidance from your own figures. Estimates only.'],
  }));
}
