import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addSet, removeSet, setExerciseLoad, updateSet } from '../../data/lift';
import type { LiftSet } from '../../data/schemas';

/** How long quick taps on one stepper wait before they are saved as one change. */
export const COALESCE_MS = 300;

type Edit = { load?: number; reps?: number; done?: boolean };

/**
 * Shows a tap at once and saves it in the background. The screen reads the stored sets with the
 * pending edits laid over them, so a slow save never delays what the user sees. Quick taps on
 * one stepper become one save with the final value. Saves run one at a time, in order.
 */
export function useSessionEdits(sessionId: string, stored: LiftSet[]) {
  const [edits, setEdits] = useState<Map<string, Edit>>(new Map());
  const [problem, setProblem] = useState('');
  const editsRef = useRef(edits);
  const storedRef = useRef(stored);
  useEffect(() => {
    storedRef.current = stored;
  }, [stored]);
  const timers = useRef(
    new Map<string, { t: ReturnType<typeof setTimeout>; run: () => void }>(),
  );
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // How many saves are queued or running for each set. A set is settled when its count is 0.
  const inflight = useRef(new Map<string, number>());
  const failed = useRef(0);
  const [settled, setSettled] = useState(0);

  const put = useCallback((next: Map<string, Edit>) => {
    editsRef.current = next;
    setEdits(next);
  }, []);

  const merged = useMemo(
    () => stored.map((s) => (edits.has(s.id) ? { ...s, ...edits.get(s.id) } : s)),
    [stored, edits],
  );
  // The rows as the user sees them right now, read from refs so quick taps stack correctly.
  const rowsNow = (): LiftSet[] =>
    storedRef.current.map((s) =>
      editsRef.current.has(s.id) ? { ...s, ...editsRef.current.get(s.id) } : s,
    );

  // Drop an edit once the stored row shows it. Edits still being saved stay.
  useEffect(() => {
    if (editsRef.current.size === 0) return;
    const next = new Map(editsRef.current);
    let changed = false;
    for (const [id, edit] of editsRef.current) {
      if (timers.current.size > 0 || (inflight.current.get(id) ?? 0) > 0) continue;
      const row = stored.find((s) => s.id === id);
      if (!row) {
        next.delete(id);
        changed = true;
        continue;
      }
      const caughtUp =
        (edit.load === undefined || edit.load === row.load) &&
        (edit.reps === undefined || edit.reps === row.reps) &&
        (edit.done === undefined || edit.done === row.done);
      if (caughtUp) {
        next.delete(id);
        changed = true;
      }
    }
    if (changed) put(next);
  }, [stored, settled, put]);

  const enqueue = useCallback(
    (ids: string[], fields: (keyof Edit)[], job: () => Promise<unknown>) => {
      ids.forEach((id) => inflight.current.set(id, (inflight.current.get(id) ?? 0) + 1));
      const run = async () => {
        try {
          await job();
        } catch (e) {
          const message = e instanceof Error ? e.message : 'A change could not be saved.';
          // A set removed or discarded meanwhile is not a failure the user needs to hear about.
          if (!message.includes('not in this session')) {
            failed.current += 1;
            setProblem(message);
          }
          // Take back only what this save carried. Newer taps on the same set stay.
          const next = new Map(editsRef.current);
          for (const id of ids) {
            const left = { ...next.get(id) };
            fields.forEach((f) => delete left[f]);
            if (Object.keys(left).length === 0) next.delete(id);
            else next.set(id, left);
          }
          put(next);
        } finally {
          ids.forEach((id) => {
            const n = (inflight.current.get(id) ?? 1) - 1;
            if (n <= 0) inflight.current.delete(id);
            else inflight.current.set(id, n);
          });
          setSettled((n) => n + 1);
        }
      };
      const p = queue.current.then(run);
      queue.current = p;
      return p;
    },
    [put],
  );

  const patchLocal = useCallback(
    (ids: string[], edit: Edit) => {
      const next = new Map(editsRef.current);
      ids.forEach((id) => next.set(id, { ...next.get(id), ...edit }));
      put(next);
    },
    [put],
  );

  /** Waits, then saves the latest edit of `key`. Another tap before then replaces the wait. */
  const schedule = useCallback((key: string, run: () => void) => {
    const old = timers.current.get(key);
    if (old) clearTimeout(old.t);
    const go = () => {
      timers.current.delete(key);
      run();
    };
    timers.current.set(key, { t: setTimeout(go, COALESCE_MS), run: go });
  }, []);

  const adjust = useCallback(
    (id: string, delta: { reps?: number; load?: number }) => {
      const row = rowsNow().find((s) => s.id === id);
      if (!row) return;
      const edit: Edit = {};
      if (delta.reps !== undefined)
        edit.reps = Math.max(0, Math.round(row.reps + delta.reps));
      if (delta.load !== undefined)
        edit.load = Math.max(0, Number((row.load + delta.load).toFixed(4)));
      patchLocal([id], edit);
      schedule(`set:${id}`, () => {
        const e = editsRef.current.get(id);
        if (!e) return;
        const patch: { load?: number; reps?: number } = {};
        if (e.load !== undefined) patch.load = e.load;
        if (e.reps !== undefined) patch.reps = e.reps;
        void enqueue([id], Object.keys(patch) as (keyof Edit)[], () =>
          updateSet(id, patch),
        );
      });
    },
    [patchLocal, schedule, enqueue],
  );

  /** One weight for every set of an exercise that is not done. Warm-ups keep their own. */
  const setLoadAll = useCallback(
    (exerciseId: string, load: number) => {
      const ids = rowsNow()
        .filter((s) => s.exerciseId === exerciseId && s.kind !== 'warmup' && !s.done)
        .map((s) => s.id);
      patchLocal(ids, { load });
      schedule(`load:${exerciseId}`, () => {
        void enqueue(ids, ['load'], () => setExerciseLoad(sessionId, exerciseId, load));
      });
    },
    [patchLocal, schedule, enqueue, sessionId],
  );

  /** Flips done at once. Returns the new value so the caller can start the rest timer. */
  const toggle = useCallback(
    (id: string): boolean => {
      const row = rowsNow().find((s) => s.id === id);
      if (!row) return false;
      const done = !row.done;
      patchLocal([id], { done });
      // Changes still waiting for this set or its exercise are saved first, in the order made.
      for (const key of [`set:${id}`, `load:${row.exerciseId}`]) {
        const pending = timers.current.get(key);
        if (pending) {
          clearTimeout(pending.t);
          pending.run();
        }
      }
      // The save carries what the user saw, so a done set never keeps an older load or reps.
      void enqueue([id], ['done', 'load', 'reps'], () =>
        updateSet(id, { done, load: row.load, reps: row.reps }),
      );
      return done;
    },
    [patchLocal, enqueue],
  );

  const fireTimers = useCallback(() => {
    for (const { t, run } of [...timers.current.values()]) {
      clearTimeout(t);
      run();
    }
  }, []);

  /**
   * Saves everything waiting and resolves when the saves are finished. The answer is false when a
   * save failed, so a caller can stop instead of going on with a change missing.
   */
  const flush = useCallback(async (): Promise<boolean> => {
    const before = failed.current;
    fireTimers();
    await queue.current;
    return failed.current === before;
  }, [fireTimers]);

  /** Removes a set after the changes made before it are saved. */
  const remove = useCallback(
    (id: string) => {
      fireTimers();
      const next = new Map(editsRef.current);
      next.delete(id);
      put(next);
      void enqueue([id], [], () => removeSet(id));
    },
    [fireTimers, enqueue, put],
  );

  /** Adds a set after the changes made before it are saved, so it copies the weight shown. */
  const add = useCallback(
    (exerciseId: string) => {
      fireTimers();
      void enqueue([], [], () => addSet(sessionId, exerciseId));
    },
    [fireTimers, enqueue, sessionId],
  );

  /** Forgets everything waiting. Used before the session is discarded. */
  const cancelAll = useCallback(async () => {
    for (const { t } of timers.current.values()) clearTimeout(t);
    timers.current.clear();
    put(new Map());
    await queue.current;
  }, [put]);

  // Leaving the screen or the app must not lose a change that is still waiting.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      void flush();
    };
  }, [flush]);

  return {
    sets: merged,
    adjust,
    setLoadAll,
    toggle,
    remove,
    add,
    cancelAll,
    flush,
    problem,
    clearProblem: () => setProblem(''),
  };
}
