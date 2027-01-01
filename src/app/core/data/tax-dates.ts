/**
 * The dates in a South African tax year worth a reminder. SARS announces the exact filing season
 * each year, so those two are marked as usual dates. Pure TypeScript.
 */
import { IsoDate, daysBetween, lastDayOfFebruary, taxYearEndingOn } from './tax-calendar';

export interface TaxDate {
  readonly date: IsoDate;
  readonly title: string;
  readonly approximate: boolean;
  readonly daysAway: number;
}

/** The next `count` dates on or after `today`, soonest first. */
export function upcomingTaxDates(today: IsoDate, count = 4): TaxDate[] {
  const current = taxYearEndingOn(today);
  return [current, current + 1]
    .flatMap((year) => {
      const end = `${year}-02-${lastDayOfFebruary(year)}`;
      return [
        { date: `${year - 1}-07-01`, title: 'Filing season opens', approximate: true },
        { date: `${year - 1}-08-31`, title: 'First provisional tax payment', approximate: false },
        {
          date: `${year - 1}-10-23`,
          title: 'Filing season closes for non-provisional taxpayers',
          approximate: true,
        },
        { date: end, title: 'Last day for RA and TFSA contributions', approximate: false },
        { date: end, title: 'Second provisional tax payment', approximate: false },
      ];
    })
    .filter((item) => item.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, count)
    .map((item) => ({ ...item, daysAway: daysBetween(today, item.date) }));
}
