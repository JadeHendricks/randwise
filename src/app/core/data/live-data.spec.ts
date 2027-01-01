import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { makeRates, makeTaxYear, provideTestData } from '../../testing/tax-data-fixtures';
import { PlanContextStore } from '../plan/plan-context.store';
import { LIVE_DATA_URL, LiveDataService } from './live-data.service';
import { mergeTaxYear } from './merge-live';
import { RatesService } from './rates.service';
import { TaxYearService } from './tax-year.service';

const CHECKED_AT = '2026-12-01T08:42:00.000Z';

/** Bundled: a draft with one carried value. Live: new UIF and medical figures, TFSA unread. */
function bundledYear() {
  const data = makeTaxYear(2027, { status: 'draft' });
  data.uif.carriedForward = true;
  return data;
}

function liveYear() {
  const data = makeTaxYear(2027, { status: 'draft', verifiedOn: '2026-12-01' });
  data.uif.value.monthlyEarningsCeiling = 20_000;
  data.medicalCredits.value.mainMember = 400;
  data.tfsa.value.annualLimit = 99_000;
  data.tfsa.carriedForward = true;
  return data;
}

function liveRates(cpi = 6) {
  const rates = makeRates({ fetchedOn: '2026-12-01' });
  rates.rates.cpi.valuePercent = cpi;
  return rates;
}

const payload = (patch: object = {}) => ({
  taxYears: { '2027': liveYear() },
  rates: liveRates(),
  checkedAt: CHECKED_AT,
  source: 'live',
  notes: [],
  ...patch,
});

describe('mergeTaxYear', () => {
  it('takes confirmed live fields and keeps the bundled value for carried ones', () => {
    const { data, confirmed } = mergeTaxYear(bundledYear(), liveYear());
    expect(data.uif).toMatchObject({ carriedForward: false });
    expect(data.uif.value.monthlyEarningsCeiling).toBe(20_000);
    expect(data.medicalCredits.value.mainMember).toBe(400);
    expect(data.tfsa.value.annualLimit).toBe(10_000);
    expect(confirmed).toContain('uif');
    expect(confirmed).not.toContain('tfsa');
    expect(data.verifiedOn).toBe('2026-12-01');
    // A person marks data verified; a live read never does.
    expect(data.status).toBe('draft');
  });

  it('keeps the bundled value for an invalid live field, and accepts the rest', () => {
    const live = liveYear();
    live.uif.value.employeeRate = 7;
    const { data, confirmed } = mergeTaxYear(bundledYear(), live);
    expect(data.uif.value.employeeRate).toBe(0.01);
    expect(confirmed).not.toContain('uif');
    expect(confirmed).toContain('medicalCredits');
  });

  it('changes nothing for something that is not a tax year, or is another year', () => {
    const bundled = bundledYear();
    for (const live of [null, 'x', {}, makeTaxYear(2028)]) {
      expect(mergeTaxYear(bundled, live)).toEqual({ data: bundled, confirmed: [] });
    }
  });
});

describe('LiveDataService', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTestData({
          today: '2026-12-01',
          taxYears: [{ fileName: '2027.json', data: bundledYear() }],
        }),
      ],
    });
    const service = TestBed.inject(LiveDataService);
    const http = TestBed.inject(HttpTestingController);
    return {
      service,
      taxYears: TestBed.inject(TaxYearService),
      rates: TestBed.inject(RatesService),
      async answer(body: object) {
        const done = service.load();
        http.expectOne(LIVE_DATA_URL).flush(body);
        await done;
      },
      async fail() {
        const done = service.load();
        http.expectOne(LIVE_DATA_URL).flush('', { status: 504, statusText: 'Gateway Timeout' });
        await done;
      },
    };
  }

  it('switches the tax year and rates over and reports what fell back', async () => {
    const app = setup();
    expect(app.service.origin()).toBeNull();
    await app.answer(payload());
    expect(app.taxYears.taxYear()?.medicalCredits.value.mainMember).toBe(400);
    expect(app.rates.assumptions()?.inflation.valuePercent).toBe(6);
    expect(app.service.origin()).toEqual({ kind: 'live', checkedAt: CHECKED_AT });
    expect(app.service.fallbackFields()).toContain('Tax-free savings limits');
    expect(app.service.fallbackFields()).not.toContain('UIF');
  });

  it('says "cache" for a cached answer', async () => {
    const app = setup();
    await app.answer(payload({ source: 'cache' }));
    expect(app.service.origin()?.kind).toBe('cache');
  });

  it('keeps the bundled data when the helper is offline', async () => {
    const app = setup();
    await app.fail();
    expect(app.service.origin()).toEqual({ kind: 'offline', checkedAt: null });
    expect(app.taxYears.taxYear()?.medicalCredits.value.mainMember).toBe(100);
    expect(app.rates.assumptions()?.inflation.valuePercent).toBe(4.5);
  });

  it('keeps the bundled data when the answer is nonsense', async () => {
    const app = setup();
    await app.answer({ taxYears: 5, rates: 'x' });
    expect(app.service.origin()?.kind).toBe('offline');
    expect(app.taxYears.validationErrors()).toEqual([]);
  });

  it('says so when SARS could not be read but SARB could', async () => {
    const app = setup();
    await app.answer(payload({ taxYears: {} }));
    expect(app.service.origin()?.kind).toBe('rates-only');
    expect(app.rates.assumptions()?.inflation.valuePercent).toBe(6);
  });

  it('ignores rates older than the bundled ones', async () => {
    const app = setup();
    const old = makeRates({ fetchedOn: '2026-01-01' });
    for (const rate of Object.values(old.rates)) rate.asOf = '2026-01-01';
    old.rates.cpi.valuePercent = 9;
    await app.answer(payload({ rates: old }));
    expect(app.rates.assumptions()?.inflation.valuePercent).toBe(4.5);
  });

  it('moves untouched plan figures to the live rates and leaves edited ones alone', async () => {
    const app = setup();
    const plan = TestBed.inject(PlanContextStore);
    plan.updateRetire({ inflationPercent: 3 });
    expect(plan.ra().inflationPercent).toBe(4.5);
    expect(plan.journey().inflationPercent).toBe(4.5);

    await app.answer(payload());
    expect(plan.ra().inflationPercent).toBe(6);
    expect(plan.journey().inflationPercent).toBe(6);
    expect(plan.retire().inflationPercent).toBe(3);

    plan.resetRetire();
    expect(plan.retire().inflationPercent).toBe(6);
  });
});
