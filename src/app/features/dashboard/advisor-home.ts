import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TODAY } from '../../core/data/data-source';
import { formatShortDate } from '../../core/data/format-date';
import { LiveDataService } from '../../core/data/live-data.service';
import { toLocalIsoDate } from '../../core/data/tax-calendar';
import { upcomingTaxDates } from '../../core/data/tax-dates';
import { AdvisorService } from '../../core/profile/advisor.service';
import { totalDebt } from '../../core/profile/financial-profile';
import { FinancialProfileStore } from '../../core/profile/financial-profile.store';
import { netWorthOf } from '../../core/profile/profile-net-worth';
import { Button } from '../../shared/atoms/button/button';
import { Card } from '../../shared/atoms/card/card';
import { RingGauge } from '../../shared/atoms/ring-gauge/ring-gauge';
import { formatRand } from '../../shared/format/format-rand';
import { describeOrigin } from '../../shared/molecules/data-badge/describe-origin';
import { ActionList } from '../../shared/organisms/action-list/action-list';

/** The dashboard once there is a profile: where you are and what to do next. */
@Component({
  selector: 'rw-advisor-home',
  imports: [ActionList, Button, Card, RingGauge, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="advisor">
      @if (month(); as m) {
        <rw-card class="advisor__card" variant="hero-yellow" padding="lg">
          <h2 class="advisor__title">This month</h2>
          <p class="advisor__figure">{{ m.left }}</p>
          <p>left over from {{ m.takeHome }} take-home pay, after {{ m.out }} going out.</p>
        </rw-card>
      } @else {
        <rw-card class="advisor__card" padding="lg">
          <p>Your figures could not be worked out. Check your profile.</p>
          <a rw-button routerLink="/profile">Open your profile</a>
        </rw-card>
      }

      @if (advisor.health(); as health) {
        <rw-card class="advisor__card" padding="lg">
          <h2 class="advisor__title">Financial health</h2>
          <rw-ring-gauge
            label="Financial health score"
            [value]="health.total"
            [centreLabel]="health.total + ''"
            caption="out of 100"
          />
          <ul class="advisor__list">
            @for (part of health.parts; track part.label) {
              <li class="advisor__row">
                <span>{{ part.label }}</span>
                <span class="advisor__value">{{ part.score }} / {{ part.max }}</span>
              </li>
            }
          </ul>
        </rw-card>
      }

      <rw-card class="advisor__wide" padding="lg">
        <h2 class="advisor__title">Do these next</h2>
        <rw-action-list [items]="top()" />
        <a class="advisor__more" rw-button routerLink="/plan">See your full plan</a>
      </rw-card>

      <rw-card class="advisor__card" padding="lg">
        <h2 class="advisor__title">Net worth</h2>
        <p class="advisor__figure">{{ wealth().net }}</p>
        <p>Debt owed: {{ wealth().debt }}</p>
        <a rw-button variant="secondary" size="sm" routerLink="/toolbox/net-worth">Details</a>
      </rw-card>

      <rw-card class="advisor__card" padding="lg">
        <h2 class="advisor__title">Goals</h2>
        <ul class="advisor__list">
          @for (goal of goals(); track goal.label) {
            <li class="advisor__row">
              <span>{{ goal.label }}</span>
              <span class="advisor__value">{{ goal.progress }}</span>
            </li>
          }
        </ul>
      </rw-card>

      <rw-card class="advisor__wide" padding="lg">
        <h2 class="advisor__title">Coming up</h2>
        <ul class="advisor__list">
          @for (item of dates; track item.title) {
            <li class="advisor__row">
              <span>{{ item.title }}{{ item.approximate ? ' (usual date)' : '' }}</span>
              <span class="advisor__value">{{ item.when }}</span>
            </li>
          }
        </ul>
        <p class="advisor__source">{{ source() }}</p>
      </rw-card>
    </div>
  `,
  styleUrl: './advisor-home.scss',
})
export class AdvisorHome {
  protected readonly advisor = inject(AdvisorService);
  private readonly person = inject(FinancialProfileStore);
  private readonly live = inject(LiveDataService);

  protected readonly dates = upcomingTaxDates(toLocalIsoDate(inject(TODAY)())).map((item) => ({
    ...item,
    when: `${formatShortDate(item.date)}, in ${item.daysAway} days`,
  }));

  protected readonly top = computed(() => this.advisor.recommendations().slice(0, 3));

  protected readonly month = computed(() => {
    const f = this.advisor.facts();
    if (!f) return null;
    const out = f.essentialsMonthly + f.wantsMonthly + f.raMonthly + f.tfsaMonthly;
    return {
      takeHome: formatRand(Math.round(f.netMonthly)),
      out: formatRand(Math.round(out)),
      left: formatRand(Math.round(f.netMonthly - out)),
    };
  });

  protected readonly wealth = computed(() => {
    const p = this.person.profile();
    return {
      net: formatRand(Math.round(netWorthOf(p).net)),
      debt: formatRand(Math.round(totalDebt(p))),
    };
  });

  protected readonly goals = computed(() => {
    const f = this.advisor.facts();
    if (!f) return [];
    const full = f.essentialsMonthly * f.emergencyMonths;
    const percent = (value: number) => `${Math.round(Math.min(100, Math.max(0, value)))}%`;
    return [
      {
        label: 'Emergency fund',
        progress: full > 0 ? percent((f.emergencyFund / full) * 100) : 'Add your spending',
      },
      {
        label: 'Retirement',
        progress:
          f.retirementFundedPercent === null ? 'Not yet' : percent(f.retirementFundedPercent),
      },
      {
        label: 'Tax-free lifetime limit',
        progress: percent((this.person.profile().tfsaLifetimeUsed / 500_000) * 100),
      },
    ];
  });

  protected readonly source = computed(() => {
    const origin = this.live.origin();
    return origin ? describeOrigin(origin).sentence : 'Using the tax values shipped with the app.';
  });
}
