import { DEFAULT_INCREMENTS, type Increments } from '../domain/units';
import type { PresetId } from '../styles/presets';
import { DEFAULT_PROGRAM, type BarKind, type ProgramConfig } from './program';

export const APP_NAME = 'Rangework';
export const APP_SHORT_NAME = 'Rangework';

export type ThemeSetting = 'system' | 'light' | 'dark';
export { PRESET_IDS as ACCENTS } from '../styles/presets';
export type Accent = PresetId;
export type TextSize = 'small' | 'default' | 'large';
export type WeightUnit = 'kg' | 'lb';
export type WeekStart = 'monday' | 'sunday';
/** Days between backup reminders. 0 turns the reminder off. */
export type BackupReminderDays = 0 | 14 | 30;
/** Weeks between flexibility check-ins. 0 turns the reminder off. */
export type CheckInWeeks = 0 | 4 | 6 | 8;

export interface Settings {
  theme: ThemeSetting;
  accent: Accent;
  textSize: TextSize;
  units: WeightUnit;
  weekStart: WeekStart;
  increments: Increments;
  autoAdvance: boolean;
  sound: boolean;
  vibration: boolean;
  sameLoadAllSets: boolean;
  /** The bar used for barbell lifts. */
  bar: BarKind;
  /** Seconds of easy movement before the first stretch. */
  stretchWarmupSec: number;
  /** Hold time for a new stretch. */
  defaultHoldSec: number;
  backupReminderDays: BackupReminderDays;
  checkInWeeks: CheckInWeeks;
  /** Strength exercise ids the picker chooses first. */
  favoriteExercises: string[];
  /** Strength exercise ids the picker never proposes. */
  hiddenExercises: string[];
  program: ProgramConfig;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  accent: 'sage',
  textSize: 'default',
  units: 'lb',
  weekStart: 'monday',
  increments: DEFAULT_INCREMENTS,
  autoAdvance: true,
  sound: true,
  vibration: true,
  sameLoadAllSets: true,
  bar: 'standard',
  stretchWarmupSec: 300,
  defaultHoldSec: 30,
  backupReminderDays: 14,
  checkInWeeks: 4,
  favoriteExercises: [],
  hiddenExercises: [],
  program: DEFAULT_PROGRAM,
};
