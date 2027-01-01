import { TestBed } from '@angular/core/testing';

import { FinancialProfileStore } from '../../../core/profile/financial-profile.store';
import { provideTestData } from '../../../testing/tax-data-fixtures';
import { normaliseSpaces } from '../../../testing/text';
import { TaxYearSummary } from './tax-year-summary';

describe('TaxYearSummary', () => {
  async function render(setUp: (store: FinancialProfileStore) => void) {
    TestBed.configureTestingModule({ providers: [provideTestData({ today: '2026-12-01' })] });
    setUp(TestBed.inject(FinancialProfileStore));
    const fixture = TestBed.createComponent(TaxYearSummary);
    await fixture.whenStable();
    return normaliseSpaces((fixture.nativeElement as HTMLElement).textContent);
  }

  it('shows nothing without a profile', async () => {
    expect(await render(() => undefined)).toBe('');
  });

  it('adds the bonus, side income and the provisional tax warning', async () => {
    const text = await render((store) =>
      store.update('income', { bonusAnnual: 30_000, sideIncomeMonthly: 4_000 }),
    );
    expect(text).toContain('Tax on your bonus');
    expect(text).toContain('Tax on side, rental and interest income');
    expect(text).toContain('provisional taxpayer');
  });
});
