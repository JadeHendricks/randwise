import { TestBed } from '@angular/core/testing';

import { SessionState } from '../../../core/session/session-state';
import { AppFooter } from './app-footer';

describe('AppFooter', () => {
  it('always shows the disclaimer inside a footer landmark', async () => {
    const fixture = TestBed.createComponent(AppFooter);
    await fixture.whenStable();
    const footer = (fixture.nativeElement as HTMLElement).querySelector('footer');
    expect(footer?.textContent).toContain('Estimates only, not financial advice.');
    expect(footer?.textContent).toContain('Your figures are kept for this tab only.');

    // "Clear my data" asks first and does nothing when refused.
    const clear = vi.spyOn(TestBed.inject(SessionState), 'clear').mockImplementation(() => undefined);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const button = footer?.querySelector<HTMLButtonElement>('.rw-app-footer__clear');
    button?.click();
    expect(clear).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    button?.click();
    expect(clear).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });
});
