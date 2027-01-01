import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FinancialProfileStore } from '../../core/profile/financial-profile.store';
import { FakeMatchMedia, installFakeMatchMedia } from '../../testing/fake-match-media';
import { provideTestData } from '../../testing/tax-data-fixtures';
import { StartPage } from './start-page';

describe('StartPage', () => {
  let fake: FakeMatchMedia;

  beforeEach(() => {
    fake = installFakeMatchMedia({ reducedMotion: true });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideTestData({ today: '2026-12-01' })],
    });
  });
  afterEach(() => fake.uninstall());

  async function render() {
    const fixture = TestBed.createComponent(StartPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const press = async (label: string) => {
      const button = Array.from(root.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === label,
      );
      button?.click();
      await fixture.whenStable();
    };
    const title = () => root.querySelector('h2')?.textContent?.trim();
    return { root, press, title, store: TestBed.inject(FinancialProfileStore) };
  }

  it('walks the sections, counting only those confirmed', async () => {
    const page = await render();
    expect(page.title()).toBe('About you');
    await page.press('Next');
    expect(page.title()).toBe('Income');
    await page.press('Skip');
    await page.press('Back');
    expect(page.title()).toBe('Income');
    expect(page.store.done()).toEqual(['about']);
    expect(page.store.completeness()).toBe(10);
  });

  it('ends on a review that lists skipped sections and jumps back to them', async () => {
    const page = await render();
    await page.press('Next');
    for (let i = 0; i < 9; i++) await page.press('Skip');
    expect(page.title()).toBe('Check your details');
    expect(page.root.querySelectorAll('.setup__row')).toHaveLength(10);
    expect(page.root.textContent).toContain('Skipped');
    await page.press('Change debts');
    expect(page.title()).toBe('Debts');
    await page.press('Add a debt');
    expect(page.store.profile().debts).toHaveLength(1);
  });
});
