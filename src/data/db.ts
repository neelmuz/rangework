import Dexie, { type EntityTable } from 'dexie';
import { mark, recordOp } from '../lib/diag';
import type {
  CheckIn,
  ExerciseState,
  Injury,
  LiftSession,
  LiftSet,
  LiftSummary,
  Meta,
  Profile,
  SettingsRow,
  StrengthExercise,
  StretchExercise,
  StretchFeedback,
  StretchRoutine,
  StretchSession,
  WeekPlan,
} from './schemas';

export class RangeworkDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>;
  settings!: EntityTable<SettingsRow, 'id'>;
  meta!: EntityTable<Meta, 'id'>;
  stretchExercises!: EntityTable<StretchExercise, 'id'>;
  stretchRoutines!: EntityTable<StretchRoutine, 'region'>;
  stretchSessions!: EntityTable<StretchSession, 'id'>;
  stretchFeedback!: EntityTable<StretchFeedback, 'id'>;
  strengthExercises!: EntityTable<StrengthExercise, 'id'>;
  exerciseState!: EntityTable<ExerciseState, 'exerciseId'>;
  liftSessions!: EntityTable<LiftSession, 'id'>;
  liftSets!: EntityTable<LiftSet, 'id'>;
  weekPlans!: EntityTable<WeekPlan, 'weekStart'>;
  checkIns!: EntityTable<CheckIn, 'id'>;
  injuries!: EntityTable<Injury, 'id'>;
  liftSummaries!: EntityTable<LiftSummary, 'id'>;

  constructor(name = 'rangework') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      settings: 'id',
      meta: 'id',
      stretchExercises: 'id',
      stretchRoutines: 'region',
      stretchSessions: 'id, date, region',
      stretchFeedback: 'id, week, region',
      strengthExercises: 'id',
      exerciseState: 'exerciseId',
      liftSessions: 'id, date, status',
      liftSets: 'id, sessionId, exerciseId',
      weekPlans: 'weekStart',
      checkIns: 'id, date',
    });
    // Version 2 only adds tables, so no upgrade step is needed.
    this.version(2).stores({
      injuries: 'id, kind',
      liftSummaries: 'id, sessionId, exerciseId, date',
    });
  }
}

export const db = new RangeworkDB();

// Times every operation. Slow ones are listed in the startup panel and in Settings > About.
db.use({
  stack: 'dbcore',
  name: 'timing',
  create: (down) => ({
    ...down,
    table: (name) => {
      const t = down.table(name);
      const timed =
        <A extends unknown[], R>(op: string, fn: (...a: A) => Promise<R>) =>
        (...a: A): Promise<R> => {
          const start = performance.now();
          return fn(...a).finally(() => recordOp(op, name, performance.now() - start));
        };
      return {
        ...t,
        mutate: timed('write', t.mutate.bind(t)),
        get: timed('get', t.get.bind(t)),
        getMany: timed('getMany', t.getMany.bind(t)),
        query: timed('query', t.query.bind(t)),
        count: timed('count', t.count.bind(t)),
      };
    },
  }),
});

// Another tab or an old worker holding the database open would show up here.
db.on('blocked', () => mark('db-blocked'));

/** Opens the database now and records how long it took. Errors are recorded, not thrown. */
export async function openDb(): Promise<void> {
  mark('db-open-start');
  try {
    await db.open();
    mark('db-open-done');
  } catch (e) {
    mark(`db-open-failed: ${e instanceof Error ? e.message : 'unknown'}`);
  }
}
