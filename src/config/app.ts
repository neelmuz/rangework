export const APP_NAME = 'Rangework';
export const APP_SHORT_NAME = 'Rangework';

export type ThemeSetting = 'system' | 'light' | 'dark';
export type WeightUnit = 'kg' | 'lb';
export type WeekStart = 'monday' | 'sunday';

export interface Settings {
  theme: ThemeSetting;
  units: WeightUnit;
  weekStart: WeekStart;
  autoAdvance: boolean;
  sound: boolean;
  vibration: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  units: 'kg',
  weekStart: 'monday',
  autoAdvance: true,
  sound: true,
  vibration: true,
};
