import Dexie, { type EntityTable } from 'dexie';
import type {
  CheckIn,
  ExerciseState,
  LiftSession,
  LiftSet,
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
  }
}

export const db = new RangeworkDB();
