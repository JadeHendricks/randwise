import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  input,
} from '@angular/core';

import { formatRand } from '../../format/format-rand';

export type DonutTone = 'accent' | 'sun' | 'sky' | 'rose' | 'violet' | 'muted';

export interface DonutSegment {
  readonly label: string;
  readonly value: number;
  readonly tone: DonutTone;
}

/**
 * Parts of a whole as a ring, with a legend that states every value, so colour is never the only
 * way to tell the parts apart. Segments that are zero, negative or not finite are left out.
 */
@Component({
  selector: 'rw-donut',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'rw-donut' },
  template: `
    <div class="rw-donut__figure">
      <svg class="rw-donut__svg" viewBox="0 0 42 42" role="img" [attr.aria-label]="summary()">
        <circle class="rw-donut__track" cx="21" cy="21" r="15.915" />
        @for (arc of view().arcs; track arc.label) {
          <circle
            class="rw-donut__arc rw-donut__arc--{{ arc.tone }}"
            cx="21"
            cy="21"
            r="15.915"
            [attr.stroke-dasharray]="arc.share + ' ' + (100 - arc.share)"
            [attr.stroke-dashoffset]="25 - arc.start"
          />
        }
      </svg>
      <div class="rw-donut__centre"><ng-content /></div>
    </div>
    <ul class="rw-donut__legend">
      @for (arc of view().arcs; track arc.label) {
        <li class="rw-donut__item">
          <span class="rw-donut__swatch rw-donut__swatch--{{ arc.tone }}" aria-hidden="true"></span>
          <span class="rw-donut__name">{{ arc.label }}</span>
          <span class="rw-donut__value">{{ format()(arc.value) }}</span>
        </li>
      }
    </ul>
  `,
})
export class Donut {
  readonly label = input.required<string>();
  readonly segments = input.required<readonly DonutSegment[]>();
  readonly format = input<(value: number) => string>(formatRand);

  protected readonly view = computed(() => {
    const parts = this.segments().filter((s) => Number.isFinite(s.value) && s.value > 0);
    const total = parts.reduce((sum, s) => sum + s.value, 0);
    let start = 0;
    const arcs = parts.map((part) => {
      // The circle's circumference is 100, so a share is also its dash length.
      const share = (part.value / total) * 100;
      const arc = { ...part, share, start };
      start += share;
      return arc;
    });
    return { arcs, total };
  });

  protected readonly summary = computed(() => {
    const { arcs, total } = this.view();
    if (arcs.length === 0) return `${this.label()}: no data`;
    const parts = arcs.map((a) => `${a.label} ${Math.round(a.share)}%`).join(', ');
    return `${this.label()}: ${this.format()(total)} in total. ${parts}.`;
  });
}
