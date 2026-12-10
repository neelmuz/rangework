import { dayDetail } from './dayDetail';
import type { LiftSession, StretchSession } from '../../data/schemas';

const lift = {
  id: 'l1',
  date: '2026-02-03',
  status: 'done',
  focus: 'push',
  exercises: [],
} as unknown as LiftSession;
const stretch = {
  id: 's1',
  date: '2026-02-03',
  completed: true,
  durationSec: 600,
  region: 0,
} as unknown as StretchSession;

const base = {
  today: '2026-02-04',
  week: {
    days: [
      { date: '2026-02-04', track: 'lift' as const },
      { date: '2026-02-06', track: 'stretch' as const },
    ],
    blocked: [
      { date: '2026-02-05', track: 'lift' as const },
      { date: '2026-02-05', track: 'stretch' as const },
      { date: '2026-02-06', track: 'lift' as const },
    ],
  },
  liftSessions: [lift],
  stretchSessions: [stretch],
  checkIns: [],
  tracks: { lift: true, stretch: true },
};

describe('dayDetail', () => {
  it('a past day lists what was done and plans nothing', () => {
    const d = dayDetail({ ...base, date: '2026-02-03' });
    expect(d.kind).toBe('past');
    expect(d.lift).toHaveLength(1);
    expect(d.stretch).toHaveLength(1);
    expect(d.planned).toEqual([]);
    expect(d.empty).toBe(false);
  });

  it('a past day with nothing is empty', () => {
    expect(dayDetail({ ...base, date: '2026-02-02' }).empty).toBe(true);
  });

  it('today and future days show what is planned', () => {
    expect(dayDetail({ ...base, date: '2026-02-04' }).planned).toEqual(['lift']);
    const f = dayDetail({ ...base, date: '2026-02-06' });
    expect(f.kind).toBe('future');
    expect(f.planned).toEqual(['stretch']);
  });

  it('marks a rest day', () => {
    const d = dayDetail({ ...base, date: '2026-02-05' });
    expect(d.rest).toBe(true);
    expect(d.empty).toBe(true);
  });

  it('a skip of one track is not a rest day', () => {
    const d = dayDetail({ ...base, date: '2026-02-06' });
    expect(d.rest).toBe(false);
    expect(d.planned).toEqual(['stretch']);
    const lone = dayDetail({
      ...base,
      date: '2026-02-06',
      tracks: { lift: true, stretch: false },
    });
    expect(lone.rest).toBe(true);
  });

  it('hides a track that is off', () => {
    const d = dayDetail({
      ...base,
      date: '2026-02-03',
      tracks: { lift: true, stretch: false },
    });
    expect(d.stretch).toEqual([]);
    expect(d.lift).toHaveLength(1);
  });
});
