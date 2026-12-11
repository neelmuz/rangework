// Color presets. Each preset sets the accent pair and the two chart series for both themes.
// tokens.css holds the same values as CSS. presets.test.ts checks that the two agree and that
// the contrast and color-blind rules hold, so edit both together.

export const PRESET_IDS = ['sage', 'rose', 'blue', 'terracotta', 'plum', 'charcoal'] as const;
export type PresetId = (typeof PRESET_IDS)[number];
export const DEFAULT_PRESET: PresetId = 'sage';

export interface PresetTokens {
  /** Accent. Text and controls use it on --paper and --card. */
  green: string;
  /** Soft accent fill. --ink sits on it. */
  lime: string;
  /** Text on --green. */
  onGreen: string;
  seriesLift: string;
  seriesStretch: string;
}

export interface Preset {
  label: string;
  light: PresetTokens;
  dark: PresetTokens;
}

export const PRESETS: Record<PresetId, Preset> = {
  sage: {
    label: 'Sage',
    light: { green: '#315d42', lime: '#d9edab', onGreen: '#ffffff', seriesLift: '#e8601c', seriesStretch: '#257de0' },
    dark: { green: '#8fc79c', lime: '#3d5a2a', onGreen: '#10200f', seriesLift: '#e76624', seriesStretch: '#338ced' },
  },
  rose: {
    label: 'Dusty rose',
    light: { green: '#8a4558', lime: '#f3dde3', onGreen: '#ffffff', seriesLift: '#d4501f', seriesStretch: '#2a74c9' },
    dark: { green: '#e3a3b4', lime: '#5a2f3b', onGreen: '#2a0f17', seriesLift: '#ee7a3c', seriesStretch: '#4a98ee' },
  },
  blue: {
    label: 'Slate blue',
    light: { green: '#3f5a8a', lime: '#d9e2f3', onGreen: '#ffffff', seriesLift: '#e0651a', seriesStretch: '#1d6fd0' },
    dark: { green: '#9db8e8', lime: '#2a3d63', onGreen: '#0e1624', seriesLift: '#ee7430', seriesStretch: '#4a98ee' },
  },
  terracotta: {
    label: 'Terracotta',
    light: { green: '#a4492a', lime: '#f3dccf', onGreen: '#ffffff', seriesLift: '#b45309', seriesStretch: '#2563eb' },
    dark: { green: '#f0a688', lime: '#5a3220', onGreen: '#241309', seriesLift: '#e8923a', seriesStretch: '#5a9cf0' },
  },
  plum: {
    label: 'Plum',
    light: { green: '#7a3f7a', lime: '#ecd9ec', onGreen: '#ffffff', seriesLift: '#e8601c', seriesStretch: '#1f78d1' },
    dark: { green: '#d9a3d9', lime: '#512e51', onGreen: '#1f0f1f', seriesLift: '#e76624', seriesStretch: '#3f93ee' },
  },
  charcoal: {
    label: 'Charcoal',
    light: { green: '#3f4a54', lime: '#dde3ea', onGreen: '#ffffff', seriesLift: '#e8601c', seriesStretch: '#2a7fd4' },
    dark: { green: '#a9bccf', lime: '#34424f', onGreen: '#10161c', seriesLift: '#e76624', seriesStretch: '#4a98ee' },
  },
};

/** Legacy accent ids from before Phase 13h, mapped to the nearest preset. */
export const LEGACY_ACCENTS: Record<string, PresetId> = {
  green: 'sage',
  teal: 'sage',
  rust: 'terracotta',
  slate: 'charcoal',
};
