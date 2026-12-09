import { fireEvent, render, screen } from '@testing-library/react';
import { monthGrid } from '../../domain/progress';
import { BarChart, CalendarHeatmap, LineChart, Ring } from '.';

const kg = (v: number) => `${v} kg`;

describe('LineChart', () => {
  const points = [
    { date: '2026-02-02', value: 100 },
    { date: '2026-02-09', value: 105 },
    { date: '2026-02-16', value: 110 },
  ];
  it('names the chart, reads the latest value and shows other points on tap', () => {
    render(<LineChart label="Estimated 1RM" points={points} format={kg} color="lift" />);
    expect(
      screen.getByRole('img', {
        name: /Estimated 1RM\. 3 points\. Latest 110 kg on Feb 16/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Feb 16: 110 kg')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Feb 2: 100 kg' }));
    expect(screen.getByText('Feb 2: 100 kg')).toBeInTheDocument();
  });
  it('lists the values in a table on request', () => {
    render(<LineChart label="Estimated 1RM" points={points} format={kg} color="lift" />);
    expect(screen.queryByRole('table')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show table' }));
    expect(screen.getAllByRole('row')).toHaveLength(4);
  });
  it('draws one point without a line, and nothing for no points', () => {
    const { container, rerender } = render(
      <LineChart label="One" points={points.slice(0, 1)} format={kg} color="stretch" />,
    );
    expect(container.querySelector('path')).toBeNull();
    rerender(<LineChart label="None" points={[]} format={kg} color="stretch" />);
    expect(container.querySelector('svg')).toBeNull();
  });
  it('honors a fixed range with its own ticks', () => {
    render(
      <LineChart
        label="Band"
        points={points.map((p, i) => ({ ...p, value: i }))}
        format={(v) => `B${v}`}
        color="stretch"
        yRange={{ min: 0, max: 3, ticks: [0, 1, 2, 3] }}
      />,
    );
    expect(screen.getAllByText(/^B[0-3]$/).length).toBeGreaterThanOrEqual(4);
  });
});

describe('BarChart', () => {
  it('lists each bar and the reference in its label', () => {
    render(
      <BarChart
        label="Sets per muscle"
        unit="sets"
        color="lift"
        bars={[
          { label: 'Chest', value: 12 },
          { label: 'Back', value: 0 },
        ]}
        reference={{ value: 10, label: '10 sets' }}
      />,
    );
    expect(
      screen.getByRole('img', { name: /Chest 12, Back 0\. Reference 10 10 sets/ }),
    ).toBeInTheDocument();
  });
});

describe('Ring', () => {
  it('reads done of target, and no target', () => {
    const { rerender } = render(<Ring label="Lift" done={2} target={3} color="lift" />);
    expect(screen.getByRole('img', { name: 'Lift: 2 of 3' })).toBeInTheDocument();
    rerender(<Ring label="Lift" done={0} target={0} color="lift" />);
    expect(screen.getByRole('img', { name: 'Lift: No target' })).toBeInTheDocument();
  });
});

describe('CalendarHeatmap', () => {
  it('summarizes the sessions of the month in its label', () => {
    const kinds = new Map<string, 'lift' | 'stretch' | 'both'>([
      ['2026-02-02', 'lift'],
      ['2026-02-03', 'both'],
      ['2026-01-30', 'stretch'],
    ]);
    render(
      <CalendarHeatmap
        label="February 2026"
        rows={monthGrid('2026-02', 'monday')}
        kinds={kinds}
        today="2026-02-03"
        weekStart="monday"
      />,
    );
    const img = screen.getByRole('img', {
      name: /February 2026\. Feb 2 lift, Feb 3 lift and stretch\./,
    });
    expect(img).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Legend' })).toBeInTheDocument();
  });
});

describe('CalendarHeatmap both-track day', () => {
  it('draws two colored halves and a ring that does not cover them', () => {
    const { container } = render(
      <CalendarHeatmap
        label="February 2026"
        rows={monthGrid('2026-02', 'monday')}
        kinds={new Map([['2026-02-03', 'both' as const]])}
        today="2026-02-20"
        weekStart="monday"
      />,
    );
    const halves = [...container.querySelectorAll('path')].map((p) =>
      p.getAttribute('fill'),
    );
    expect(halves).toEqual(
      expect.arrayContaining(['var(--series-lift)', 'var(--series-stretch)']),
    );
    const ring = container.querySelector('circle');
    expect(ring?.getAttribute('fill')).toBe('none');
  });
});
