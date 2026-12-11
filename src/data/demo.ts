import { db } from './db';
import { completeOnboarding } from './onboarding';
import { repos, setMeta, updateProfile } from './repos';
import { addDays, weekIndex, weekStartOf } from '../domain/dates';
import { defaultDraft } from '../domain/onboarding';

/**
 * Demo history for checking the Progress charts. Development builds only (the button that calls
 * this is not in the production bundle). It is deterministic, so a screenshot repeats. It
 * replaces the lift, stretch and check-in history. It sets the weekly targets to 3 lifts and 4
 * stretches so the rings and the streak have something to show.
 */

const WEEKS = 10;
const FOCUS = ['push', 'legs', 'pull'] as const;
const PLAN: Record<
  (typeof FOCUS)[number],
  { id: string; kg: number; compound: boolean }[]
> = {
  push: [
    { id: 'chest_press', kg: 40, compound: true },
    { id: 'overhead_press', kg: 25, compound: true },
    { id: 'triceps_pushdown', kg: 20, compound: false },
  ],
  legs: [
    { id: 'squat', kg: 60, compound: true },
    { id: 'leg_press', kg: 100, compound: true },
    { id: 'calf_raise', kg: 40, compound: false },
  ],
  pull: [
    { id: 'row_lat', kg: 40, compound: true },
    { id: 'lat_pulldown', kg: 45, compound: true },
    { id: 'biceps_curl', kg: 12.5, compound: false },
  ],
};
const RATINGS = ['easy', 'right', 'right', 'hard'] as const;

export async function seedDemoData(
  today: string,
): Promise<{ lift: number; stretch: number }> {
  if (!(await db.meta.get('app'))?.onboardedAt) await completeOnboarding(defaultDraft());
  await Promise.all(
    [
      db.liftSessions,
      db.liftSets,
      db.stretchSessions,
      db.stretchFeedback,
      db.weekPlans,
      db.checkIns,
      db.injuries,
      db.liftSummaries,
    ].map((t) => t.clear()),
  );

  const thisWeek = weekStartOf(today, 'monday');
  const first = addDays(thisWeek, -7 * (WEEKS - 1));
  await updateProfile({ liftTarget: 3, stretchTarget: 4 });
  await setMeta({
    liftStartDate: first,
    stretchStartDate: first,
    programStartDate: first,
  });

  const sessions: Parameters<typeof repos.liftSessions.putMany>[0] = [];
  const sets: Parameters<typeof repos.liftSets.putMany>[0] = [];
  let n = 0;
  for (let w = 0; w < WEEKS; w++) {
    for (let d = 0; d < 3; d++) {
      const date = addDays(first, w * 7 + d * 2);
      // Two missed days, and nothing in the future.
      if (date > today || (w === 3 && d === 2) || (w === 6 && d === 1)) continue;
      const focus = FOCUS[n % 3];
      n++;
      const id = `demo-lift-${date}`;
      sessions.push({
        id,
        date,
        location: 'gym',
        focus,
        startedAt: `${date}T17:00:00.000Z`,
        endedAt: `${date}T17:50:00.000Z`,
        status: 'done',
        exercises: PLAN[focus].map((e) => ({
          exerciseId: e.id,
          effort: 'solid' as const,
        })),
      });
      let order = 0;
      for (const [i, e] of PLAN[focus].entries()) {
        // The load climbs about every second week, with a plateau now and then.
        const kg =
          Math.round((e.kg + Math.floor(w * 0.8) * (e.compound ? 2.5 : 1.25)) * 100) /
          100;
        const reps = e.compound ? 8 + (w % 3 === 2 ? 2 : 0) : 12;
        if (i === 0) {
          sets.push({
            id: `${id}-s${order}`,
            sessionId: id,
            exerciseId: e.id,
            order: order++,
            kind: 'warmup',
            reps: 8,
            load: Math.round(kg * 0.5),
            unit: 'kg',
            loadKg: Math.round(kg * 0.5),
            done: true,
          });
        }
        for (let s = 0; s < 3; s++) {
          sets.push({
            id: `${id}-s${order}`,
            sessionId: id,
            exerciseId: e.id,
            order: order++,
            kind: 'working',
            reps,
            load: kg,
            unit: 'kg',
            loadKg: kg,
            done: true,
          });
        }
      }
    }
  }
  await repos.liftSessions.putMany(sessions);
  await repos.liftSets.putMany(sets);

  const stretch: Parameters<typeof repos.stretchSessions.putMany>[0] = [];
  const feedback: Parameters<typeof repos.stretchFeedback.putMany>[0] = [];
  let k = 0;
  for (let w = 0; w < WEEKS; w++) {
    // Every other week adds a stretch on a lift day, so some days show both.
    for (const offset of w % 2 === 0 ? [1, 2, 3, 5, 6] : [1, 3, 5, 6]) {
      const date = addDays(first, w * 7 + offset);
      if (date > today) continue;
      const region = k % 7;
      const quick = k % 9 === 8;
      stretch.push({
        id: `demo-stretch-${date}`,
        date,
        region,
        quick,
        rows: [],
        durationSec: quick ? 300 : 900,
        completed: true,
      });
      if (!quick) {
        const week = weekIndex(first, date);
        feedback.push({
          id: `w${week}-r${region}`,
          week,
          region,
          rating: RATINGS[k % 4],
          pain: false,
          date,
        });
      }
      k++;
    }
  }
  await repos.stretchSessions.putMany(stretch);
  await repos.stretchFeedback.putMany(feedback);

  const checkIn = (date: string, bands: number[], extra: number) => ({
    id: `demo-checkin-${date}`,
    date,
    bands,
    measurements: {
      unit: 'cm' as const,
      sitReach: 20 + extra,
      fingertipFloor: 12 - extra,
      frontSplit: 30 - extra * 2,
    },
  });
  const c1 = addDays(first, 7);
  const c2 = addDays(first, 35);
  await repos.checkIns.putMany(
    [checkIn(c1, [0, 0, 1, 0, 0, 1, 0], 0), checkIn(c2, [1, 1, 1, 1, 0, 1, 1], 4)].filter(
      (c) => c.date <= today,
    ),
  );
  return { lift: sessions.length, stretch: stretch.length };
}
