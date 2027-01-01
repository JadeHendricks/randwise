import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FinancialProfileStore } from '../../../core/profile/financial-profile.store';
import { FakeMatchMedia, installFakeMatchMedia } from '../../../testing/fake-match-media';
import { provideTestData } from '../../../testing/tax-data-fixtures';
import { normaliseSpaces } from '../../../testing/text';
import { NetWorthPage } from '../net-worth/net-worth-page';
import { DebtPage } from './debt-page';

describe('debt and net worth pages', () => {
  let fake: FakeMatchMedia;

  beforeEach(() => {
    fake = installFakeMatchMedia({ reducedMotion: true });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideTestData({ today: '2026-12-01' })],
    });
  });
  afterEach(() => fake.uninstall());

  async function render<T>(page: Type<T>) {
    const fixture = TestBed.createComponent(page);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    return { fixture, text: () => normaliseSpaces(root.textContent) };
  }

  function addFigures(): void {
    const store = TestBed.inject(FinancialProfileStore);
    store.update('debts', {
      debts: [
        { id: 1, type: 'vehicle', balance: 90_000, ratePercent: 12, minimumMonthly: 2_500 },
        { id: 2, type: 'credit-card', balance: 10_000, ratePercent: 21, minimumMonthly: 500 },
      ],
    });
    store.update('savings', { tfsaBalance: 40_000 });
  }

  it('asks for debts when there are none', async () => {
    const page = await render(DebtPage);
    expect(page.text()).toContain('No debts in your profile yet.');
  });

  it('orders the debts by each method and offers a PDF', async () => {
    addFigures();
    const page = await render(DebtPage);
    expect(page.text()).toContain('Credit card, then Vehicle finance');
    expect(page.text()).toContain('Download PDF');
  });

  it('shows what is owned, owed and left', async () => {
    addFigures();
    const page = await render(NetWorthPage);
    expect(page.text()).toMatch(/Net worth -R ?60 000,00|Net worth R ?-60 000,00/);
    expect(page.text()).toContain('Tax-free savings');
  });
});
