// Builds the tax years and rates from SARS and SARB in memory. It never writes the app's data
// files; the only thing written is its own cache.
// Loaded after register-ts.mjs (or inside Vitest), which is why the .ts imports work.
import { validateRatesFile } from '../../../src/app/core/data/rates.validator.ts';
import {
  nextTaxYearToScout,
  taxYearEndingOn,
  toLocalIsoDate,
} from '../../../src/app/core/data/tax-calendar.ts';
import { TAX_YEAR_FIELD_KEYS } from '../../../src/app/core/data/tax-year.schema.ts';
import { validateTaxYearFile } from '../../../src/app/core/data/tax-year.validator.ts';
import { buildCandidate } from '../../tax-season/lib/build-candidate.mjs';
import { extractAll, sourceUrlsFor } from '../../tax-season/lib/parse-sars.mjs';
import { parseSarbRates } from '../../tax-season/lib/rates-refresh.mjs';

const MAX_AGE_MS = 6 * 60 * 60 * 1000;
const silent = { warn() {} };
const messageOf = (error) => (error instanceof Error ? error.message : String(error));

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Returns `{ get }`. `get()` resolves to
 * `{ taxYears: { [year]: file }, rates, checkedAt, source: 'live' | 'cache', notes }`.
 *
 * A field that could not be read from SARS holds the bundled value with `carriedForward: true`
 * and has a note `{ year, key, reason }`. `rates` is null when SARB could not be read.
 */
export function createLiveData({
  fs,
  fetchText,
  sources,
  paths,
  cacheFile,
  now = () => new Date(),
  log = silent,
}) {
  let memory = null;
  let pending = null;

  async function get() {
    pending ??= resolve().finally(() => (pending = null));
    return pending;
  }

  async function resolve() {
    const time = now().getTime();
    const today = toLocalIsoDate(now());
    // The years asked for change on 20 February and 1 March, which must not wait for the cache.
    const years = [taxYearEndingOn(today), nextTaxYearToScout(today)].filter(Boolean);
    const key = years.join(',');

    memory ??= await readCache();
    const cached = memory?.key === key ? memory : null;
    if (cached && time - Date.parse(cached.payload.checkedAt) < MAX_AGE_MS) {
      return { ...cached.payload, source: 'cache' };
    }

    const { payload, fetched } = await build(today, years);
    if (!fetched) {
      // Offline: an older answer beats one made only of bundled values.
      return cached ? { ...cached.payload, source: 'cache' } : payload;
    }
    memory = { key, payload };
    await writeCache(memory);
    return payload;
  }

  async function build(today, years) {
    const notes = [];
    // Most pages serve every year; the Budget guide has one address per year.
    const urlsByYear = new Map(years.map((year) => [year, sourceUrlsFor(sources.sars, year)]));
    const urls = [...new Set([...urlsByYear.values()].flatMap((all) => Object.values(all)))];
    const [sarb, ...settled] = await Promise.allSettled(
      [sources.sarb.url, ...urls].map((url) => Promise.resolve().then(() => fetchText(url))),
    );
    const texts = new Map();
    settled.forEach((result, i) => {
      if (result.status === 'fulfilled') texts.set(urls[i], result.value);
      else log.warn(`live data: ${messageOf(result.reason)}`);
    });

    let rates = null;
    try {
      if (sarb.status === 'rejected') throw sarb.reason;
      rates = parseSarbRates(JSON.parse(sarb.value), { sources, today });
    } catch (error) {
      notes.push({ key: 'rates', reason: messageOf(error) });
    }

    const taxYears = {};
    const [current] = years;
    for (const year of years) {
      const sourceUrls = urlsByYear.get(year);
      const pages = Object.fromEntries(
        Object.entries(sourceUrls)
          .filter(([, url]) => texts.has(url))
          .map(([key, url]) => [key, texts.get(url)]),
      );
      const file = await buildYear(year, today, { pages, sourceUrls }, notes, year !== current);
      if (file) taxYears[year] = file;
    }

    return {
      payload: { taxYears, rates, checkedAt: now().toISOString(), source: 'live', notes },
      fetched: rates !== null || texts.size > 0,
    };
  }

  async function buildYear(year, today, { pages, sourceUrls }, notes, isNext) {
    const previous = (await readTaxYear(year)) ?? (await readTaxYear(year - 1));
    if (!previous) {
      notes.push({ year, key: 'taxYear', reason: 'no bundled file to compare with' });
      return null;
    }
    const extraction = extractAll(pages, year, sourceUrls);
    const { file, decisions } = buildCandidate({
      year,
      today,
      previous,
      extracted: extraction.extracted,
      notes: extraction.notes,
    });
    // Why: without its own brackets, next year would only be this year under a new number.
    if (isNext && decisions.incomeTaxBrackets.origin === 'carried-forward') {
      notes.push({ year, key: 'taxYear', reason: 'SARS has not published this tax year yet' });
      return null;
    }
    const checked = validateTaxYearFile(file, `${year}.json`);
    if (!checked.ok) {
      notes.push({ year, key: 'taxYear', reason: checked.errors.join(' ') });
      return null;
    }
    for (const key of TAX_YEAR_FIELD_KEYS) {
      if (file[key].carriedForward) {
        notes.push({ year, key, reason: decisions[key].reasons.join(' ') });
      }
    }
    return file;
  }

  async function readTaxYear(year) {
    const text = await fs.readText(paths.taxYearFile(year));
    if (text === null) return null;
    const checked = validateTaxYearFile(parseJson(text), `${year}.json`);
    return checked.ok ? checked.value : null;
  }

  /** The cached answer, only if everything in it still passes validation. */
  async function readCache() {
    try {
      const cached = parseJson(await fs.readText(cacheFile));
      const { taxYears, rates, checkedAt } = cached.payload;
      const valid =
        typeof cached.key === 'string' &&
        !Number.isNaN(Date.parse(checkedAt)) &&
        Object.entries(taxYears).every(
          ([year, file]) => validateTaxYearFile(file, `${year}.json`).ok,
        ) &&
        (rates === null || validateRatesFile(rates, 'rates.json').ok);
      return valid ? cached : null;
    } catch {
      return null;
    }
  }

  async function writeCache(value) {
    try {
      await fs.writeText(cacheFile, JSON.stringify(value));
    } catch (error) {
      log.warn(`live data: could not write the cache (${messageOf(error)})`);
    }
  }

  return { get };
}
