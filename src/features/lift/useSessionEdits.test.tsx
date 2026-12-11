import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import * as lift from '../../data/lift';
import { db } from '../../data/db';
import { beginSession, onboard } from '../../test/liftHelpers';
import { COALESCE_MS, useSessionEdits } from './useSessionEdits';
import type { LiftSet } from '../../data/schemas';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await onboard();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function setup() {
  const s = await beginSession({ ids: ['chest_press'] });
  const sets = await lift.getSessionSets(s.id);
  const hook = renderHook(
    ({ stored }: { stored: LiftSet[] }) => useSessionEdits(s.id, stored),
    { initialProps: { stored: sets } },
  );
  const work = sets.filter((r) => r.kind === 'working');
  return { s, sets, hook, work };
}

describe('useSessionEdits', () => {
  it('shows a tap at once, before any save starts', async () => {
    const { hook, work } = await setup();
    const spy = vi.spyOn(lift, 'updateSet').mockResolvedValue(work[0]);
    act(() => {
      hook.result.current.adjust(work[0].id, { reps: 1 });
    });
    const shown = hook.result.current.sets.find((r) => r.id === work[0].id)!;
    expect(shown.reps).toBe(work[0].reps + 1);
    expect(spy).not.toHaveBeenCalled();
    await act(async () => {
      await hook.result.current.flush();
    });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('saves quick taps on one stepper as one change with the final value', async () => {
    const { hook, work } = await setup();
    const spy = vi.spyOn(lift, 'updateSet');
    act(() => {
      for (let i = 0; i < 5; i++) hook.result.current.adjust(work[0].id, { reps: 1 });
    });
    expect(hook.result.current.sets.find((r) => r.id === work[0].id)!.reps).toBe(
      work[0].reps + 5,
    );
    await act(async () => {
      await hook.result.current.flush();
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(work[0].id, { reps: work[0].reps + 5 });
    expect((await db.liftSets.get(work[0].id))?.reps).toBe(work[0].reps + 5);
  });

  it('waits the coalesce time before saving', async () => {
    const { hook, work } = await setup();
    const spy = vi.spyOn(lift, 'updateSet').mockResolvedValue(work[0]);
    vi.useFakeTimers();
    act(() => hook.result.current.adjust(work[0].id, { reps: 1 }));
    expect(spy).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(COALESCE_MS + 10);
    });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('puts one weight on every set that is not done, and keeps warm-ups', async () => {
    const { s, hook, work } = await setup();
    act(() => hook.result.current.setLoadAll('chest_press', 120));
    const now = hook.result.current.sets;
    expect(now.filter((r) => r.kind !== 'warmup').every((r) => r.load === 120)).toBe(
      true,
    );
    await act(async () => {
      await hook.result.current.flush();
    });
    const stored = await lift.getSessionSets(s.id);
    expect(stored.filter((r) => r.kind !== 'warmup').every((r) => r.load === 120)).toBe(
      true,
    );
    expect(work.length).toBeGreaterThan(0);
  });

  it('saves a pending weight before a done mark, so the done set keeps the weight', async () => {
    const { s, hook, work } = await setup();
    act(() => hook.result.current.setLoadAll('chest_press', 100));
    act(() => {
      hook.result.current.toggle(work[0].id);
    });
    await act(async () => {
      await hook.result.current.flush();
    });
    const row = (await lift.getSessionSets(s.id)).find((r) => r.id === work[0].id)!;
    expect(row).toMatchObject({ done: true, load: 100 });
  });

  it('drops an edit and reports a problem when the save fails', async () => {
    const { hook, work } = await setup();
    vi.spyOn(lift, 'updateSet').mockRejectedValue(new Error('disk full'));
    act(() => {
      hook.result.current.toggle(work[0].id);
    });
    await waitFor(() => expect(hook.result.current.problem).toBe('disk full'));
    expect(hook.result.current.sets.find((r) => r.id === work[0].id)!.done).toBe(false);
  });

  it('reports a failed save from flush, so finishing can stop', async () => {
    const { hook, work } = await setup();
    vi.spyOn(lift, 'updateSet').mockRejectedValue(new Error('disk full'));
    act(() => hook.result.current.adjust(work[0].id, { reps: 1 }));
    let ok = true;
    await act(async () => {
      ok = await hook.result.current.flush();
    });
    expect(ok).toBe(false);
    expect(hook.result.current.sets.find((r) => r.id === work[0].id)!.reps).toBe(
      work[0].reps,
    );
  });

  it('saves a pending change before it removes a set', async () => {
    const { s, hook, work } = await setup();
    act(() => hook.result.current.adjust(work[1].id, { reps: 2 }));
    act(() => hook.result.current.remove(work[0].id));
    await act(async () => {
      await hook.result.current.flush();
    });
    const stored = await lift.getSessionSets(s.id);
    expect(stored.some((r) => r.id === work[0].id)).toBe(false);
    expect(stored.find((r) => r.id === work[1].id)?.reps).toBe(work[1].reps + 2);
  });
});
