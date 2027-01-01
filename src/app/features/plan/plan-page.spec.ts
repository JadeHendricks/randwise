import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { routes } from '../../app.routes';
import { upcomingTaxDates } from '../../core/data/tax-dates';
import { AdvisorService } from '../../core/profile/advisor.service';
import { FinancialProfileStore } from '../../core/profile/financial-profile.store';
import { FakeMatchMedia, installFakeMatchMedia } from '../../testing/fake-match-media';
import { provideTestData } from '../../testing/tax-data-fixtures';
import { normaliseSpaces } from '../../testing/text';
import { AdvisorHome } from '../dashboard/advisor-home';
import { PlanPage } from './plan-page';

describe('advisor pages', () => {
  let fake: FakeMatchMedia;

  beforeEach(() => {
    fake = installFakeMatchMedia({ reducedMotion: true });
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideTestData({ today: '2026-12-01' })],
    });
  });
  afterEach(() => fake.uninstall());

  function addFigures(): void {
    const person = TestBed.inject(FinancialProfileStore);
    person.update('about', { dependants: 2, age: 38 });
    person.update('income', { amount: 45_000 });
    person.update('debts', {
      debts: [
        { id: 1, type: 'credit-card', balance: 28_000, ratePercent: 21, minimumMonthly: 1_400 },
      ],
    });
    person.update('spending', { essentialsMonthly: 12_000, wantsMonthly: 5_000 });
  }

  async function text(page: typeof PlanPage | typeof AdvisorHome) {
    const fixture = TestBed.createComponent(page as typeof PlanPage);
    await fixture.whenStable();
    return normaliseSpaces((fixture.nativeElement as HTMLElement).textContent);
  }

  it('asks for a profile first', async () => {
    expect(await text(PlanPage)).toContain('Set up your profile');
  });

  it('ranks the card first and lists providers with what their fees cost', async () => {
    addFigures();
    const content = await text(PlanPage);
    expect(content).toContain('Clear the credit card');
    expect(content).toContain('This fee would cost about');
    expect(content).toContain('Fee not verified');
  });

  it('shows this month, the score, the next actions and coming dates', async () => {
    addFigures();
    const content = await text(AdvisorHome);
    for (const part of ['This month', 'Financial health', 'Do these next', 'Net worth', 'Coming up']) {
      expect(content).toContain(part);
    }
  });

  it('only links recommendations to pages that exist', () => {
    addFigures();
    TestBed.inject(FinancialProfileStore).update('home', {
      homeStatus: 'own',
      bondBalance: 900_000,
      bondRatePercent: 12,
    });
    const known = new Set(routes.map((route) => `/${route.path}`));
    const links = TestBed.inject(AdvisorService)
      .recommendations()
      .map((r) => r.route);
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) expect(known.has(link), link).toBe(true);
  });
});

describe('upcomingTaxDates', () => {
  it('lists the next dates soonest first, across the tax year end', () => {
    const dates = upcomingTaxDates('2027-01-01', 3);
    expect(dates.map((d) => d.date)).toEqual(['2027-02-28', '2027-02-28', '2027-07-01']);
    expect(dates[0].daysAway).toBe(58);
  });
});
