import {
  DEFAULT_SETTINGS,
  type BackupReminderDays,
  type WeekStart,
  type WeightUnit,
} from '../config/app';
import type { Meta, Profile, SettingsRow } from '../data/schemas';
import { ALL_ON, normalizeTracks, type Tracks } from './tracks';

// Pure logic for the onboarding flow (SPEC 3). No React and no storage here.

export const GOAL_TAGS = ['Splits', 'Kicking', 'Desk posture', 'General'] as const;

/** Home equipment checklist. Keys match `equipmentKeys` in the strength seed. */
export const HOME_EQUIPMENT = [
  { key: 'pullup_bar', label: 'Pull-up bar' },
  { key: 'dip_station', label: 'Dip station or sturdy chairs' },
  { key: 'bands', label: 'Resistance bands' },
  { key: 'dumbbell', label: 'Dumbbells' },
  { key: 'kettlebell', label: 'Kettlebell' },
  { key: 'bench', label: 'Bench' },
  { key: 'rings', label: 'Rings or suspension trainer' },
  { key: 'barbell', label: 'Barbell and rack' },
] as const;

/** Starting values when the user ticks dumbbells. Max weight and the smallest jump. */
export const DUMBBELL_DEFAULTS: Record<WeightUnit, { max: number; step: number }> = {
  lb: { max: 50, step: 5 },
  kg: { max: 25, step: 2.5 },
};

/** Steps when both tracks are on. A track that is off drops its own steps. */
export const ONBOARDING_STEPS = 8;

export type Equipment = Profile['equipment'];

/**
 * Cleans an equipment answer. Dumbbell limits exist only while dumbbells are ticked, and they
 * start from the defaults for their unit. Dumbbells are physical, so their sizes are never
 * converted when the display unit changes. `fallbackUnit` is used when no unit was chosen yet.
 */
export function normalizeEquipment(eq: Equipment, fallbackUnit: WeightUnit): Equipment {
  const keys = [...new Set(eq.keys)];
  const unit = eq.unit ?? fallbackUnit;
  if (!keys.includes('dumbbell')) return { keys, unit };
  const defaults = DUMBBELL_DEFAULTS[unit];
  return {
    keys,
    unit,
    dumbbellMax: eq.dumbbellMax ?? defaults.max,
    dumbbellStep: eq.dumbbellStep ?? defaults.step,
  };
}

/** Ticks or unticks items. Ticking dumbbells for the first time uses `defaultUnit`. */
export function withEquipmentKeys(
  eq: Equipment,
  keys: string[],
  defaultUnit: WeightUnit,
): Equipment {
  const hadDumbbells = eq.keys.includes('dumbbell');
  const base = hadDumbbells ? eq : { keys: eq.keys };
  return normalizeEquipment({ ...base, keys }, defaultUnit);
}

export function withDumbbellMax(eq: Equipment, max: number, defaultUnit: WeightUnit) {
  return normalizeEquipment({ ...eq, dumbbellMax: max }, defaultUnit);
}

export function withDumbbellStep(eq: Equipment, step: number, defaultUnit: WeightUnit) {
  return normalizeEquipment({ ...eq, dumbbellStep: step }, defaultUnit);
}

/** Picks the unit the dumbbells are labeled in. Their sizes restart from that unit's defaults. */
export function withDumbbellUnit(eq: Equipment, unit: WeightUnit): Equipment {
  return normalizeEquipment({ keys: eq.keys, unit }, unit);
}

export interface OnboardingDraft {
  /** Which tracks to use. A track that is off skips its own steps. */
  tracks: Tracks;
  units: WeightUnit;
  weekStart: WeekStart;
  /** Empty means "even across all regions". */
  goalRegions: number[];
  goalTags: string[];
  /** One band (0 to 3) per region. */
  bands: number[];
  stretchTarget: number;
  stretchMinutes: 10 | 15 | 20;
  liftTarget: number;
  /** Weekday positions, 0 is Monday. Stored the same whatever the week start is. */
  preferredLiftDays: number[];
  experience: 'new' | 'experienced';
  equipment: Equipment;
  backupReminderDays: BackupReminderDays;
}

/** SPEC 3 defaults. Every step is skippable, so an untouched draft is a valid answer. */
export function defaultDraft(): OnboardingDraft {
  return {
    tracks: { ...ALL_ON },
    units: DEFAULT_SETTINGS.units,
    weekStart: DEFAULT_SETTINGS.weekStart,
    goalRegions: [],
    goalTags: [],
    bands: Array<number>(7).fill(0),
    stretchTarget: 7,
    stretchMinutes: 15,
    liftTarget: 3,
    preferredLiftDays: [],
    experience: 'new',
    equipment: { keys: [] },
    backupReminderDays: DEFAULT_SETTINGS.backupReminderDays,
  };
}

const clampInt = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Math.round(n)));
const uniqueSorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b);

export interface OnboardingRows {
  profile: Profile;
  settings: SettingsRow;
  meta: Meta;
}

/** Turns the answers into the rows to store. Out-of-range values are clamped. */
export function draftToRows(
  draft: OnboardingDraft,
  today: string,
  nowIso: string,
): OnboardingRows {
  const liftTarget = clampInt(draft.liftTarget, 0, 6);
  const tracks = normalizeTracks(draft.tracks ?? ALL_ON);

  const profile: Profile = {
    id: 'me',
    goalRegions: uniqueSorted(draft.goalRegions.filter((r) => r >= 0 && r <= 6)),
    goalTags: [...new Set(draft.goalTags)],
    bands: Array.from({ length: 7 }, (_, i) => clampInt(draft.bands[i] ?? 0, 0, 3)),
    stretchTarget: clampInt(draft.stretchTarget, 1, 7),
    stretchMinutes: draft.stretchMinutes,
    liftTarget,
    preferredLiftDays:
      liftTarget === 0
        ? []
        : uniqueSorted(draft.preferredLiftDays.filter((d) => d >= 0 && d <= 6)),
    experience: draft.experience,
    equipment: normalizeEquipment(draft.equipment, draft.units),
    tracks,
    // A track that was on went through its steps. One that was off still needs setup.
    setup: { ...tracks },
  };

  const settings: SettingsRow = {
    id: 'app',
    ...DEFAULT_SETTINGS,
    units: draft.units,
    weekStart: draft.weekStart,
    backupReminderDays: draft.backupReminderDays,
  };

  const meta: Meta = {
    id: 'app',
    schemaVersion: 1,
    onboardedAt: nowIso,
    programStartDate: today,
    stretchStartDate: today,
  };

  return { profile, settings, meta };
}
