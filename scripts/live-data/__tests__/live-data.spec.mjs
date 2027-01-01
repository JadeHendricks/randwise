import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateTaxYearFile } from '../../../src/app/core/data/tax-year.validator.ts';
import {
  MEMORY_PATHS,
  createMemoryFs,
  fakeFetch,
  loadFixture,
} from '../../tax-season/__tests__/helpers.mjs';
import { sourceUrlsFor } from '../../tax-season/lib/parse-sars.mjs';
import { PATHS } from '../../tax-season/lib/paths.mjs';
import { createLiveData } from '../lib/live-data.mjs';

const sources = JSON.parse(readFileSync(PATHS.sources, 'utf8'));
const taxYearText = readFileSync(PATHS.taxYearFile(2027), 'utf8');
const sarbText = loadFixture('sarb-home-page-rates.json');
const CACHE = '/repo/scripts/live-data/.cache/live-data.json';
const HOUR = 3_600_000;

const FIXTURES = {
  individuals: 'sars-individuals.html',
  medicalCredits: 'sars-medical.html',
  uif: 'sars-uif.html',
  tfsa: 'sars-tfsa.html',
  retirementLumpSum: 'sars-lump-sum.html',
  interestAndDividends: 'sars-interest.html',
  budgetGuide: 'budget-guide-2028.txt',
  livingAnnuity: 'living-annuity-notice.txt',
  transferDuty: 'sars-transfer-duty.html',
  dividendsTax: 'sars-dividends.html',
  twoPot: 'sars-two-pot.html',
  annuitisation: 'sars-annuitisation.html',
};

function responses(overrides = {}) {
  const all = { [sources.sarb.url]: overrides.sarb ?? sarbText };
  // 2027 has its own Budget guide; every other page serves both years.
  for (const year of [2027, 2028]) {
    for (const [key, url] of Object.entries(sourceUrlsFor(sources.sars, year))) {
      const fixture =
        key === 'budgetGuide' && year === 2027 ? 'budget-guide-2027-excerpt.txt' : FIXTURES[key];
      all[url] = overrides[key] ?? loadFixture(fixture);
    }
  }
  return all;
}

const offline = () =>
  Object.fromEntries(
    Object.keys(responses()).map((url) => [url, new Error('getaddrinfo ENOTFOUND')]),
  );

function setup({ pages = responses(), now = '2026-12-01T10:00:00', files = {} } = {}) {
  const clock = { now: new Date(now) };
  const fs = createMemoryFs({ [MEMORY_PATHS.taxYearFile(2027)]: taxYearText, ...files });
  const fetchText = fakeFetch(pages);
  const create = (fetch = fetchText) =>
    createLiveData({
      fs,
      fetchText: fetch,
      sources,
      paths: MEMORY_PATHS,
      cacheFile: CACHE,
      now: () => clock.now,
    });
  return { fs, fetchText, clock, create, live: create() };
}

const noteKeys = (payload) => payload.notes.map((note) => note.key);

describe('live data', () => {
  it('builds the current tax year and the rates from the pages', async () => {
    const { live } = setup();
    const payload = await live.get();
    expect(payload.source).toBe('live');
    expect(payload.checkedAt).toBe(new Date('2026-12-01T10:00:00').toISOString());
    expect(Object.keys(payload.taxYears)).toEqual(['2027']);
    const file = payload.taxYears['2027'];
    expect(validateTaxYearFile(file, '2027.json')).toMatchObject({ ok: true });
    expect(file.verifiedOn).toBe('2026-12-01');
    expect(file.uif.carriedForward).toBe(false);
    expect(payload.rates.fetchedOn).toBe('2026-12-01');
    expect(file.retirementDeduction.value.annualCap).toBe(430_000);
    expect(file.cgt.value).toEqual({ annualExclusion: 50_000, inclusionRate: 0.4 });
    expect(noteKeys(payload)).not.toContain('retirementDeduction');
    expect(noteKeys(payload)).not.toContain('medicalCredits');
  });

  it('carries a field forward and names it when its page fails', async () => {
    const { live } = setup({ pages: responses({ uif: new Error('HTTP 500') }) });
    const payload = await live.get();
    expect(payload.taxYears['2027'].uif.carriedForward).toBe(true);
    expect(payload.taxYears['2027'].medicalCredits.carriedForward).toBe(false);
    expect(noteKeys(payload)).toContain('uif');
    expect(payload.rates).not.toBeNull();
  });

  it('names every failed field when nothing can be fetched, and does not cache that', async () => {
    const { live, fs } = setup({ pages: offline() });
    const payload = await live.get();
    expect(payload.source).toBe('live');
    expect(payload.rates).toBeNull();
    const fields = Object.entries(payload.taxYears['2027']).filter(
      ([, field]) => field?.carriedForward !== undefined,
    );
    expect(fields.length).toBeGreaterThan(10);
    for (const [key, field] of fields) {
      expect(field.carriedForward, key).toBe(true);
      expect(noteKeys(payload)).toContain(key);
    }
    expect(noteKeys(payload)).toContain('rates');
    expect(fs.files.has(CACHE)).toBe(false);
  });

  it('answers from memory, then from disk, for six hours', async () => {
    const { live, fetchText, clock, create } = setup();
    await live.get();
    const requests = fetchText.calls.length;

    clock.now = new Date(clock.now.getTime() + 5 * HOUR);
    expect((await live.get()).source).toBe('cache');
    expect((await create().get()).source).toBe('cache');
    expect(fetchText.calls).toHaveLength(requests);

    clock.now = new Date(clock.now.getTime() + 2 * HOUR);
    expect((await live.get()).source).toBe('live');
    expect(fetchText.calls).toHaveLength(requests * 2);
  });

  it('serves an old cache rather than nothing when offline', async () => {
    const { live, clock, create } = setup();
    const first = await live.get();
    clock.now = new Date(clock.now.getTime() + 48 * HOUR);
    const payload = await create(fakeFetch(offline())).get();
    expect(payload).toMatchObject({ source: 'cache', checkedAt: first.checkedAt });
    expect(payload.taxYears['2027'].uif.carriedForward).toBe(false);
  });

  it('ignores a corrupt or tampered cache', async () => {
    const corrupt = setup({ files: { [CACHE]: '{oops' } });
    expect((await corrupt.live.get()).source).toBe('live');

    const { live, fs, create } = setup();
    await live.get();
    const cached = JSON.parse(fs.files.get(CACHE));
    cached.payload.taxYears['2027'].uif.value.employeeRate = 'lots';
    fs.files.set(CACHE, JSON.stringify(cached));
    expect((await create().get()).source).toBe('live');
  });

  it('adds next year from 20 February once SARS publishes its brackets', async () => {
    const { live } = setup({ now: '2027-02-20T08:00:00' });
    const payload = await live.get();
    expect(Object.keys(payload.taxYears)).toEqual(['2027', '2028']);
    expect(payload.taxYears['2028'].taxYear).toBe(2028);
  });

  it('leaves next year out while SARS has not published it', async () => {
    const { live } = setup({
      now: '2027-02-20T08:00:00',
      pages: responses({ individuals: loadFixture('sars-individuals-no-2028.html') }),
    });
    const payload = await live.get();
    expect(Object.keys(payload.taxYears)).toEqual(['2027']);
    expect(noteKeys(payload)).toContain('taxYear');
  });

  it('writes nothing but its own cache', async () => {
    const { live, fs } = setup();
    const before = new Set(fs.files.keys());
    await live.get();
    expect([...fs.files.keys()].filter((key) => !before.has(key))).toEqual([CACHE]);
    expect(fs.files.get(MEMORY_PATHS.taxYearFile(2027))).toBe(taxYearText);
  });

  it('shares one fetch between requests that arrive together', async () => {
    const { live, fetchText } = setup();
    await Promise.all([live.get(), live.get()]);
    expect(fetchText.calls).toHaveLength(Object.keys(sources.sars).length + 1);
    expect(new Set(fetchText.calls).size).toBe(fetchText.calls.length);
  });
});
