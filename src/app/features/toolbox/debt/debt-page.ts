import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { type DebtStrategy, debtPlan, roundRand } from '../../../core/engine';
import { ReportModel, rand, text } from '../../../core/pdf/report-model';
import { DEBT_TYPES } from '../../../core/profile/financial-profile';
import { FinancialProfileStore } from '../../../core/profile/financial-profile.store';
import { AmountField } from '../../../shared/atoms/amount-field/amount-field';
import { Button } from '../../../shared/atoms/button/button';
import { Card } from '../../../shared/atoms/card/card';
import { LineChart, LineSeries } from '../../../shared/atoms/line-chart/line-chart';
import { formatRand } from '../../../shared/format/format-rand';
import { DownloadPdf } from '../../../shared/molecules/download-pdf/download-pdf';

const span = (months: number | null): string => {
  if (months === null) return 'more than 50 years';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years ? `${years} years` : '', rest || !years ? `${rest} months` : '']
    .filter(Boolean)
    .join(' ');
};

/** Avalanche against snowball for the debts in the profile. */
@Component({
  selector: 'rw-debt-page',
  imports: [AmountField, Button, Card, DownloadPdf, LineChart, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tool-simple">
      <rw-card padding="lg">
        <h2 class="tool-simple__title">Your debts</h2>
        @if (debts().length === 0) {
          <p>No debts in your profile yet.</p>
          <a rw-button routerLink="/profile">Add them to your profile</a>
        } @else {
          <ul class="tool-simple__list">
            @for (debt of debts(); track debt.id) {
              <li class="tool-simple__row">
                <span>{{ debt.name }} at {{ debt.rate }}%</span>
                <span class="tool-simple__value">{{ debt.balance }}</span>
              </li>
            }
          </ul>
          <rw-amount-field
            label="Extra you can pay each month"
            prefix="R"
            [value]="extra()"
            [max]="100000"
            [step]="100"
            (valueChange)="extra.set($event)"
          />
        }
      </rw-card>

      @if (result(); as r) {
        <rw-card padding="lg" variant="hero-yellow">
          <h2 class="tool-simple__title">Debt free in {{ r.best.time }}</h2>
          <p>
            Paying the highest rate first saves {{ r.saved }} in interest compared with paying only
            the minimums.
          </p>
        </rw-card>

        @for (plan of r.plans; track plan.name) {
          <rw-card padding="lg">
            <h2 class="tool-simple__title">{{ plan.name }}</h2>
            <p class="tool-simple__note">{{ plan.about }}</p>
            <ul class="tool-simple__list">
              <li class="tool-simple__row">
                <span>Debt free in</span>
                <span class="tool-simple__value">{{ plan.time }}</span>
              </li>
              <li class="tool-simple__row">
                <span>Interest paid</span>
                <span class="tool-simple__value">{{ plan.interest }}</span>
              </li>
              <li class="tool-simple__row">
                <span>Order</span>
                <span class="tool-simple__value">{{ plan.order }}</span>
              </li>
            </ul>
          </rw-card>
        }

        <rw-card padding="lg">
          <h2 class="tool-simple__title">What you still owe</h2>
          <rw-line-chart
            data-pdf-chart="debt-balance"
            label="Total owed by month"
            [series]="r.series"
            [secondSeries]="r.minimumSeries"
            [formatX]="month"
            xLabel="Month"
            yLabel="Owed"
          />
        </rw-card>
        <rw-download-pdf [report]="report()" />
      }
    </div>
  `,
  styleUrl: '../tool-simple.scss',
})
export class DebtPage {
  private readonly person = inject(FinancialProfileStore);
  protected readonly extra = signal(500);

  protected readonly debts = computed(() =>
    this.person.profile().debts.map((d) => ({
      id: d.id,
      name: DEBT_TYPES.find((t) => t.value === d.type)?.label ?? 'Debt',
      rate: d.ratePercent,
      balance: formatRand(d.balance),
    })),
  );

  protected readonly month = (m: number): string => `${Math.round(m)}`;

  protected readonly result = computed(() => {
    const debts = this.person.profile().debts.map((d) => ({
      id: d.id,
      balance: d.balance,
      annualRate: d.ratePercent / 100,
      minimumMonthly: d.minimumMonthly,
    }));
    if (!debts.some((d) => d.balance > 0)) return null;
    const names = new Map(this.debts().map((d) => [d.id, d.name]));
    const run = (strategy: DebtStrategy | 'minimums') => debtPlan(debts, this.extra(), strategy);
    const view = (strategy: DebtStrategy, name: string, about: string) => {
      const plan = run(strategy);
      return {
        name,
        about,
        plan,
        time: span(plan.months),
        interest: formatRand(roundRand(plan.totalInterest)),
        order: plan.payoffs.map((p) => names.get(p.id)).join(', then ') || 'Not cleared',
      };
    };
    const avalanche = view('avalanche', 'Avalanche', 'Highest interest rate first. Costs the least.');
    const snowball = view('snowball', 'Snowball', 'Smallest balance first. Quicker early wins.');
    const minimums = run('minimums');
    const series = (name: string, balances: readonly number[]): LineSeries => ({
      name,
      points: balances.map((y, x) => ({ x, y: roundRand(y) })),
    });
    return {
      best: avalanche,
      plans: [avalanche, snowball],
      saved: formatRand(
        roundRand(Math.max(0, minimums.totalInterest - avalanche.plan.totalInterest)),
      ),
      series: series('Avalanche', avalanche.plan.balances),
      minimumSeries: series('Minimums only', minimums.balances),
    };
  });

  protected readonly report = computed<ReportModel | null>(() => {
    const r = this.result();
    if (!r) return null;
    return {
      id: 'debt',
      title: 'Debt payoff',
      subtitle: `${this.debts().length} debts, ${formatRand(this.extra())} extra a month`,
      inputs: [
        {
          rows: [
            ...this.debts().map((d) => ({
              label: `${d.name} at ${d.rate}%`,
              value: text(d.balance),
            })),
            { label: 'Extra each month', value: rand(this.extra()) },
          ],
        },
      ],
      results: r.plans.map((plan) => ({
        heading: plan.name,
        rows: [
          { label: 'Debt free in', value: text(plan.time), emphasis: true },
          { label: 'Interest paid', value: text(plan.interest) },
          { label: 'Order', value: text(plan.order) },
        ],
      })),
      charts: [{ id: 'debt-balance', title: 'What you still owe' }],
      warnings: [],
      notes: ['Interest is a twelfth of the yearly rate each month. Fees are not included.'],
    };
  });
}
