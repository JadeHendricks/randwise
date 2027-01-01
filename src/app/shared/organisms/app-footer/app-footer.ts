import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ViewEncapsulation,
  inject,
} from '@angular/core';

import { SessionState } from '../../../core/session/session-state';
import { Button } from '../../atoms/button/button';

@Component({
  selector: 'rw-app-footer',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'rw-app-footer' },
  template: `
    <footer class="rw-app-footer__bar">
      <p class="rw-app-footer__text">Estimates only, not financial advice.</p>
      <p class="rw-app-footer__text">Your figures are kept for this tab only.</p>
      <button
        type="button"
        rw-button
        variant="ghost"
        size="sm"
        class="rw-app-footer__clear"
        (click)="clearData()"
      >
        Clear my data
      </button>
    </footer>
  `,
})
export class AppFooter {
  private readonly session = inject(SessionState);
  private readonly view = inject(DOCUMENT).defaultView;

  protected clearData(): void {
    // Why confirm: there is no undo, and everything typed in this tab goes.
    if (this.view?.confirm('Clear every figure you have entered in this tab?')) {
      this.session.clear();
    }
  }
}
