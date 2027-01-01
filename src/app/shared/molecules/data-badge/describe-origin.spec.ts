import { describeOrigin } from './describe-origin';

describe('describeOrigin', () => {
  const now = new Date(2026, 11, 1, 12, 0);
  const at = (day: number) => new Date(2026, 11, day, 10, 42).toISOString();

  it('shows the time for a read made today and the date for an older one', () => {
    expect(describeOrigin({ kind: 'live', checkedAt: at(1) }, now).label).toBe(
      'Live from SARS · checked 10:42',
    );
    expect(describeOrigin({ kind: 'cache', checkedAt: at(1) }, now).label).toBe(
      'Cached · checked 10:42',
    );
    expect(describeOrigin({ kind: 'cache', checkedAt: at(-1) }, now).label).toMatch(
      /^Cached · checked .*2026 10:42$/,
    );
  });

  it('names why bundled values are in use', () => {
    expect(describeOrigin({ kind: 'offline', checkedAt: null }, now).label).toBe(
      'Bundled (helper offline)',
    );
    expect(describeOrigin({ kind: 'unreachable', checkedAt: null }, now).label).toBe(
      'Bundled (SARS unreachable)',
    );
    expect(describeOrigin({ kind: 'rates-only', checkedAt: at(1) }, now).label).toBe(
      'Live rates · bundled tax',
    );
  });
});
