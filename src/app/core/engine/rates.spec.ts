import { shippedTaxTables2027 } from '../../testing/tax-tables';
import { incomeTax } from './income-tax';
import { monthlyRate, netOfFee } from './rates';
import { indexTaxTables } from './tax-tables';

describe('rates', () => {
  it('turns a yearly rate into a monthly one by convention', () => {
    expect(monthlyRate(0.12, 'nominal')).toBeCloseTo(0.01, 12);
    expect((1 + monthlyRate(0.12, 'effective')) ** 12).toBeCloseTo(1.12, 12);
  });

  it('takes a fee off the balance after growth', () => {
    // 1.10 x 0.99 - 1 = 0.089
    expect(netOfFee(0.1, 0.01)).toBeCloseTo(0.089, 12);
    expect(netOfFee(0.005, 0.02)).toBe(0);
  });
});

describe('indexTaxTables', () => {
  const tables = shippedTaxTables2027();

  it('raises every rand threshold by inflation and leaves rates alone', () => {
    const later = indexTaxTables(tables, 2, 0.05);
    // 245 100 x 1.1025
    expect(later.brackets[0].upTo).toBeCloseTo(270_222.75, 6);
    expect(later.brackets[1].rate).toBe(0.26);
    expect(later.rebates.primary).toBeCloseTo(17_820 * 1.1025, 6);
    expect(later.retirement).toEqual(tables.retirement);
  });

  it('taxes an income that only kept pace with inflation the same in real terms', () => {
    const later = indexTaxTables(tables, 10, 0.05);
    const grown = 500_000 * 1.05 ** 10;
    expect(incomeTax(grown, later) / 1.05 ** 10).toBeCloseTo(incomeTax(500_000, tables), 4);
  });

  it('changes nothing for this year or for no inflation', () => {
    expect(indexTaxTables(tables, 0, 0.05)).toBe(tables);
    expect(indexTaxTables(tables, 5, 0)).toBe(tables);
  });
});
