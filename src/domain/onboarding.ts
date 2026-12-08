import {
  DEFAULT_SETTINGS,
  type BackupReminderDays,
  type WeekStart,
  type WeightUnit,
} from '../config/app';
import type { Meta, Profile, SettingsRow } from '../data/schemas';
import { convertWeight } from './units';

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

export const ONBOARDING_STEPS = 8;

export interface OnboardingDraft {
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
  equipmentKeys: string[];
  dumbbellMax?: number;
  dumbbellStep?: number;
  backupReminderDays: BackupReminderDays;
}

/** SPEC 3 defaults. Every step is skippable, so an untouched draft is a valid answer. */
export function defaultDraft(): OnboardingDraft {
  return {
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
    equipmentKeys: [],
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
  const hasDumbbells = draft.equipmentKeys.includes('dumbbell');
  const defaults = DUMBBELL_DEFAULTS[draft.units];
  const liftTarget = clampInt(draft.liftTarget, 0, 6);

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
    equipment: {
      keys: [...new Set(draft.equipmentKeys)],
      unit: draft.units,
      ...(hasDumbbells
        ? {
            dumbbellMax: draft.dumbbellMax ?? defaults.max,
            dumbbellStep: draft.dumbbellStep ?? defaults.step,
          }
        : {}),
    },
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

/** Changes the unit of the dumbbell limits. Values are converted and rounded to 0.5. */
export function convertEquipmentUnit(
  equipment: Profile['equipment'],
  to: WeightUnit,
): Profile['equipment'] {
  const from = equipment.unit ?? to;
  if (from === to) return { ...equipment, unit: to };
  const convert = (v: number | undefined) =>
    v === undefined
      ? undefined
      : Math.max(0.5, Math.round(convertWeight(v, from, to) * 2) / 2);
  const max = convert(equipment.dumbbellMax);
  const step = convert(equipment.dumbbellStep);
  return {
    keys: equipment.keys,
    unit: to,
    ...(max !== undefined ? { dumbbellMax: max } : {}),
    ...(step !== undefined ? { dumbbellStep: step } : {}),
  };
}
