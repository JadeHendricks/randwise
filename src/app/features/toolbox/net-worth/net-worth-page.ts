import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ReportModel, rand } from '../../../core/pdf/report-model';
import { FinancialProfileStore } from '../../../core/profile/financial-profile.store';
import { netWorthOf } from '../../../core/profile/profile-net-worth';
import { Button } from '../../../shared/atoms/button/button';
import { Card } from '../../../shared/atoms/card/card';
import { Donut, DonutSegment, DonutTone } from '../../../shared/atoms/donut/donut';
import { formatRand } from '../../../shared/format/format-rand';
import { DownloadPdf } from '../../../shared/molecules/download-pdf/download-pdf';

const TONES: readonly DonutTone[] = ['accent', 'sky', 'violet', 'sun', 'rose', 'muted'];

/** What you own minus what you owe, from the profile. */
@Component({
  selector: 'rw-net-worth-page',
  imports: [Button, Card, Donut, DownloadPdf, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tool-simple">
      <rw-card padding="lg" variant="hero-yellow">
        <h2 class="tool-simple__title">Net worth {{ money(worth().net) }}</h2>
        <p>
          You own {{ money(worth().totalAssets) }} and owe {{ money(worth().totalLiabilities) }}.
        </p>
      </rw-card>

      @if (worth().totalAssets === 0 && worth().totalLiabilities === 0) {
        <rw-card padding="lg">
          <p>Add your savings, property and debts to see this.</p>
          <a rw-button routerLink="/profile">Open your profile</a>
        </rw-card>
      } @else {
        <rw-card padding="lg">
          <h2 class="tool-simple__title">What you own</h2>
          <rw-donut label="What you own" [segments]="assets()">
            {{ money(worth().totalAssets) }}
          </rw-donut>
        </rw-card>
        <rw-card padding="lg">
          <h2 class="tool-simple__title">What you owe</h2>
          <ul class="tool-simple__list">
            @for (item of worth().liabilities; track item.label) {
              <li class="tool-simple__row">
                <span>{{ item.label }}</span>
                <span class="tool-simple__value">{{ money(item.value) }}</span>
              </li>
            } @empty {
              <li class="tool-simple__row">Nothing. Well done.</li>
            }
          </ul>
        </rw-card>
        <rw-download-pdf [report]="report()" />
      }
    </div>
  `,
  styleUrl: '../tool-simple.scss',
})
export class NetWorthPage {
  private readonly person = inject(FinancialProfileStore);
  protected readonly worth = computed(() => netWorthOf(this.person.profile()));
  protected readonly money = formatRand;

  protected readonly assets = computed<DonutSegment[]>(() =>
    this.worth().assets.map((item, i) => ({ ...item, tone: TONES[i % TONES.length] })),
  );

  protected readonly report = computed<ReportModel>(() => {
    const worth = this.worth();
    const rows = (items: typeof worth.assets) =>
      items.map((item) => ({ label: item.label, value: rand(item.value) }));
    return {
      id: 'net-worth',
      title: 'Net worth',
      subtitle: 'What you own minus what you owe',
      inputs: [
        { heading: 'What you own', rows: rows(worth.assets) },
        { heading: 'What you owe', rows: rows(worth.liabilities) },
      ],
      results: [{ rows: [{ label: 'Net worth', value: rand(worth.net), emphasis: true }] }],
      charts: [],
      warnings: [],
      notes: ['From the values in your profile. Property and investments are your own estimates.'],
    };
  });
}
