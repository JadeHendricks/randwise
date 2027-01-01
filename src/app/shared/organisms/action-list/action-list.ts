import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Recommendation, RecommendationStatus } from '../../../core/engine';
import { Button } from '../../atoms/button/button';
import { Chip, ChipTone } from '../../atoms/chip/chip';

const STATUS: Record<RecommendationStatus, { readonly label: string; readonly tone: ChipTone }> = {
  attention: { label: 'Needs attention', tone: 'warning' },
  todo: { label: 'To do', tone: 'info' },
  done: { label: 'Done', tone: 'success' },
};

/** Recommendations in the order the advisor ranked them. */
@Component({
  selector: 'rw-action-list',
  imports: [Button, Chip, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'rw-action-list' },
  template: `
    <ol class="rw-action-list__list">
      @for (item of items(); track item.id) {
        <li class="rw-action-list__item">
          <rw-chip [label]="status[item.status].label" [tone]="status[item.status].tone" />
          <h3 class="rw-action-list__title">{{ item.title }}</h3>
          <p class="rw-action-list__why">{{ item.why }}</p>
          @if (item.impact) {
            <p class="rw-action-list__impact">{{ item.impact }}</p>
          }
          <a
            rw-button
            variant="secondary"
            size="sm"
            [routerLink]="item.route"
            [attr.aria-label]="'Open: ' + item.title"
          >
            Open
          </a>
        </li>
      }
    </ol>
  `,
})
export class ActionList {
  readonly items = input.required<readonly Recommendation[]>();
  protected readonly status = STATUS;
}
