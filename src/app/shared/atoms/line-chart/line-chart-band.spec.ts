import { TestBed } from '@angular/core/testing';

import { LineBand, LineChart } from './line-chart';

describe('LineChart band', () => {
  const series = {
    name: 'Expected',
    points: [
      { x: 0, y: 0 },
      { x: 10, y: 100 },
    ],
  };
  const band: LineBand = {
    name: 'Bad to good',
    low: [
      { x: 0, y: 0 },
      { x: 10, y: 50 },
    ],
    high: [
      { x: 0, y: 0 },
      { x: 10, y: 400 },
    ],
  };

  async function render(input: LineBand | null) {
    const fixture = TestBed.createComponent(LineChart);
    fixture.componentRef.setInput('label', 'Savings');
    fixture.componentRef.setInput('series', series);
    fixture.componentRef.setInput('band', input);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shades the range, fits the axis to it and states its ends', async () => {
    const root = await render(band);
    // Closed shape: along the high line, back along the low one.
    const d = root.querySelector('.rw-line-chart__band')?.getAttribute('d') ?? '';
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    expect(d.match(/M/g)).toHaveLength(1);
    // The high end, 400, sets the top of the axis (rounded up to 500).
    expect(root.querySelector('.rw-line-chart__y-axis')?.textContent).toContain('500,00');
    expect(root.querySelector('svg')?.getAttribute('aria-label')).toContain('Bad to good ranges');
    expect(root.querySelectorAll('table')).toHaveLength(3);
    expect(root.querySelector('.rw-line-chart__swatch--band')).not.toBeNull();
  });

  it('draws nothing extra without a band', async () => {
    const root = await render(null);
    expect(root.querySelector('.rw-line-chart__band')).toBeNull();
    expect(root.querySelectorAll('table')).toHaveLength(1);
  });
});
