// Color presets. Each preset sets the accent pair, the page surfaces, the text colors and the
// two chart series for both themes. tokens.css holds the same values as CSS. Run
// `node --experimental-strip-types scripts/make-preset-css.mjs` after editing this file.
// presets.test.ts checks that the two agree and that the contrast and color-blind rules hold.

export const PRESET_IDS = ['sage', 'rose', 'blue', 'terracotta', 'plum', 'charcoal'] as const;
export type PresetId = (typeof PRESET_IDS)[number];
export const DEFAULT_PRESET: PresetId = 'sage';

export interface PresetTokens {
  /** Accent. Text and controls use it on paper and card. */
  green: string;
  /** Soft accent fill. Ink sits on it. */
  lime: string;
  /** Text on the accent. */
  onGreen: string;
  seriesLift: string;
  seriesStretch: string;
  /** Page background. */
  paper: string;
  /** Raised surfaces. */
  card: string;
  /** Borders and dividers. */
  line: string;
  /** Body text. */
  ink: string;
  /** Secondary text. */
  muted: string;
  /** Quiet fills, such as an unchecked chip. */
  fillSoft: string;
  /** Shadow color as space-separated r g b. */
  shadow: string;
}

export interface Preset {
  label: string;
  light: PresetTokens;
  dark: PresetTokens;
}

export const PRESETS: Record<PresetId, Preset> = {
  sage: {
    label: 'Sage',
    light: { green: '#315d42', lime: '#d9edab', onGreen: '#ffffff', seriesLift: '#e8601c', seriesStretch: '#257de0', paper: '#f5f6f0', card: '#ffffff', line: '#dce1d6', ink: '#20362b', muted: '#55665a', fillSoft: '#e9efe4', shadow: '32 54 43' },
    dark: { green: '#8fc79c', lime: '#3d5a2a', onGreen: '#10200f', seriesLift: '#e76624', seriesStretch: '#338ced', paper: '#121a15', card: '#1a251e', line: '#2b3a31', ink: '#e8efe6', muted: '#a9b8ac', fillSoft: '#243229', shadow: '0 0 0' },
  },
  rose: {
    label: 'Dusty rose',
    light: { green: '#8a4558', lime: '#f3dde3', onGreen: '#ffffff', seriesLift: '#d4501f', seriesStretch: '#2a74c9', paper: '#faf3f4', card: '#ffffff', line: '#ead9dc', ink: '#3a2229', muted: '#6e5259', fillSoft: '#f5e8eb', shadow: '58 34 41' },
    dark: { green: '#e3a3b4', lime: '#5a2f3b', onGreen: '#2a0f17', seriesLift: '#ee7a3c', seriesStretch: '#4a98ee', paper: '#1c1316', card: '#271b1f', line: '#3a272d', ink: '#f5e9ec', muted: '#c4aab1', fillSoft: '#33232a', shadow: '0 0 0' },
  },
  blue: {
    label: 'Slate blue',
    light: { green: '#3f5a8a', lime: '#d9e2f3', onGreen: '#ffffff', seriesLift: '#e0651a', seriesStretch: '#1d6fd0', paper: '#f1f4f9', card: '#ffffff', line: '#d6deeb', ink: '#1f2b40', muted: '#4e5d76', fillSoft: '#e4ebf6', shadow: '31 43 64' },
    dark: { green: '#9db8e8', lime: '#2a3d63', onGreen: '#0e1624', seriesLift: '#ee7430', seriesStretch: '#4a98ee', paper: '#111620', card: '#1a2130', line: '#27324a', ink: '#e6ecf7', muted: '#a6b3cc', fillSoft: '#232d44', shadow: '0 0 0' },
  },
  terracotta: {
    label: 'Terracotta',
    light: { green: '#a4492a', lime: '#f3dccf', onGreen: '#ffffff', seriesLift: '#b45309', seriesStretch: '#2563eb', paper: '#faf4ee', card: '#ffffff', line: '#eadccf', ink: '#3b2519', muted: '#6d5646', fillSoft: '#f4e7db', shadow: '59 37 25' },
    dark: { green: '#f0a688', lime: '#5a3220', onGreen: '#241309', seriesLift: '#e8923a', seriesStretch: '#5a9cf0', paper: '#1b1410', card: '#271d17', line: '#3b2c22', ink: '#f6ebe2', muted: '#c9b3a2', fillSoft: '#33261d', shadow: '0 0 0' },
  },
  plum: {
    label: 'Plum',
    light: { green: '#7a3f7a', lime: '#ecd9ec', onGreen: '#ffffff', seriesLift: '#e8601c', seriesStretch: '#1f78d1', paper: '#f8f3f8', card: '#ffffff', line: '#e6d8e6', ink: '#331f33', muted: '#66506a', fillSoft: '#f1e5f1', shadow: '51 31 51' },
    dark: { green: '#d9a3d9', lime: '#512e51', onGreen: '#1f0f1f', seriesLift: '#e76624', seriesStretch: '#3f93ee', paper: '#1a121a', card: '#261a26', line: '#3a2a3a', ink: '#f3e8f3', muted: '#c3aac3', fillSoft: '#322232', shadow: '0 0 0' },
  },
  charcoal: {
    label: 'Charcoal',
    light: { green: '#3f4a54', lime: '#dde3ea', onGreen: '#ffffff', seriesLift: '#e8601c', seriesStretch: '#2a7fd4', paper: '#f3f4f6', card: '#ffffff', line: '#dcdfe3', ink: '#1f262d', muted: '#515b66', fillSoft: '#e6e9ed', shadow: '31 38 45' },
    dark: { green: '#a9bccf', lime: '#34424f', onGreen: '#10161c', seriesLift: '#e76624', seriesStretch: '#4a98ee', paper: '#111417', card: '#1a1f24', line: '#2a3037', ink: '#e8ecf0', muted: '#a7b0ba', fillSoft: '#242a31', shadow: '0 0 0' },
  },
};

/** Legacy accent ids from before Phase 13h, mapped to the nearest preset. */
export const LEGACY_ACCENTS: Record<string, PresetId> = {
  green: 'sage',
  teal: 'sage',
  rust: 'terracotta',
  slate: 'charcoal',
};
