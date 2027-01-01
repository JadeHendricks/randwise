import { TestBed } from '@angular/core/testing';

import { Donut, DonutSegment } from './donut';

describe('Donut', () => {
  async function render(segments: readonly DonutSegment[]) {
    const fixture = TestBed.createComponent(Donut);
    fixture.componentRef.setInput('label', 'Assets');
    fixture.componentRef.setInput('segments', segments);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('draws one arc per positive part, each starting where the last ended', async () => {
    const root = await render([
      { label: 'Cash', value: 25, tone: 'accent' },
      { label: 'Nothing', value: 0, tone: 'sun' },
      { label: 'Shares', value: 75, tone: 'sky' },
    ]);
    const arcs = Array.from(root.querySelectorAll('.rw-donut__arc'));
    expect(arcs.map((a) => a.getAttribute('stroke-dasharray'))).toEqual(['25 75', '75 25']);
    expect(arcs.map((a) => a.getAttribute('stroke-dashoffset'))).toEqual(['25', '0']);
    expect(root.querySelector('svg')?.getAttribute('aria-label')).toContain(
      'Cash 25%, Shares 75%.',
    );
    expect(root.querySelectorAll('.rw-donut__item')).toHaveLength(2);
  });

  it('says so when there is nothing to show', async () => {
    const root = await render([{ label: 'Bad', value: Number.NaN, tone: 'accent' }]);
    expect(root.querySelector('svg')?.getAttribute('aria-label')).toBe('Assets: no data');
    expect(root.querySelector('.rw-donut__arc')).toBeNull();
  });
});
