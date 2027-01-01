import { formatShortDate } from '../../../core/data/format-date';
import type { DataOrigin } from '../../../core/data/live-data.service';
import { toLocalIsoDate } from '../../../core/data/tax-calendar';

/** The words for where the figures came from: a short label and a full sentence. */
export function describeOrigin(
  origin: DataOrigin,
  now: Date = new Date(),
): { readonly label: string; readonly sentence: string } {
  const when = origin.checkedAt === null ? '' : checked(new Date(origin.checkedAt), now);
  switch (origin.kind) {
    case 'live':
      return {
        label: `Live from SARS · checked ${when}`,
        sentence: `Read live from SARS and SARB, checked ${when}.`,
      };
    case 'cache':
      return {
        label: `Cached · checked ${when}`,
        sentence: `From the last read of SARS and SARB, checked ${when}.`,
      };
    case 'rates-only':
      return {
        label: `Live rates · bundled tax`,
        sentence: `SARB rates were checked ${when}, but no SARS value could be confirmed.`,
      };
    case 'unreachable':
      return {
        label: 'Bundled (SARS unreachable)',
        sentence: 'SARS and SARB could not be read, so the values shipped with the app are used.',
      };
    case 'offline':
      return {
        label: 'Bundled (helper offline)',
        sentence:
          'The live data helper did not answer, so the values shipped with the app are used.',
      };
  }
}

/** "10:42" today, otherwise with the date, so an old cache is never mistaken for a fresh read. */
function checked(at: Date, now: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  const time = `${two(at.getHours())}:${two(at.getMinutes())}`;
  const date = toLocalIsoDate(at);
  return date === toLocalIsoDate(now) ? time : `${formatShortDate(date)} ${time}`;
}
