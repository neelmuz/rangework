/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRESETS, PRESET_IDS, type PresetTokens } from './presets';


const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map(toLinear);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// Machado 2009 matrices at full severity, applied to linear RGB.
const SIM = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
} as const;

function lab(linear: number[]): [number, number, number] {
  const [r, g, b] = linear as [number, number, number];
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
function simulated(hex: string, kind: keyof typeof SIM | 'none'): [number, number, number] {
  const lin = rgb(hex).map(toLinear);
  if (kind === 'none') return lab(lin);
  const m = SIM[kind];
  const out = m.map((row) => Math.min(1, Math.max(0, row[0]! * lin[0]! + row[1]! * lin[1]! + row[2]! * lin[2]!)));
  return lab(out);
}
function deltaE(a: string, b: string, kind: keyof typeof SIM | 'none'): number {
  const [l1, a1, b1] = simulated(a, kind);
  const [l2, a2, b2] = simulated(b, kind);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

const MIN_DELTA_E = 20;

/** The fraction p of a over b, in sRGB, like color-mix(in srgb). */
function mix(a: string, b: string, p: number): string {
  const ca = rgb(a);
  const cb = rgb(b);
  const hex = ca.map((v, i) => Math.round((v * p + cb[i]! * (1 - p)) * 255).toString(16).padStart(2, '0'));
  return `#${hex.join('')}`;
}

describe.each(PRESET_IDS)('preset %s', (id) => {
  describe.each(['light', 'dark'] as const)('%s theme', (theme) => {
    const t: PresetTokens = PRESETS[id][theme];
    const s = t;

    it('keeps accent text and fills readable at 4.5:1', () => {
      expect(contrast(t.onGreen, t.green)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.green, s.paper)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.green, s.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(s.ink, t.lime)).toBeGreaterThanOrEqual(4.5);
    });

    it('keeps body text readable at 7:1 and quiet fills readable', () => {
      expect(contrast(s.ink, s.paper)).toBeGreaterThanOrEqual(7);
      expect(contrast(s.ink, s.card)).toBeGreaterThanOrEqual(7);
      expect(contrast(s.ink, s.fillSoft)).toBeGreaterThanOrEqual(7);
      expect(contrast(s.muted, s.fillSoft)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(s.green, s.fillSoft)).toBeGreaterThanOrEqual(4.5);
    });

    it('keeps muted text readable at 4.5:1 on the paper and card', () => {
      expect(contrast(s.muted, s.paper)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(s.muted, s.card)).toBeGreaterThanOrEqual(4.5);
    });

    it('draws lift and stretch at 3:1 against the card', () => {
      expect(contrast(t.seriesLift, s.card)).toBeGreaterThanOrEqual(3);
      expect(contrast(t.seriesStretch, s.card)).toBeGreaterThanOrEqual(3);
    });

    it('keeps the far limb of a figure at 3:1 against its panel', () => {
      expect(contrast(mix(s.green, s.card, 0.8), s.fillSoft)).toBeGreaterThanOrEqual(3);
    });

    it('keeps text readable on the lift and stretch washes', () => {
      for (const series of [t.seriesLift, t.seriesStretch]) {
        const wash = mix(series, t.card, 0.1);
        expect(contrast(t.ink, wash)).toBeGreaterThanOrEqual(7);
        expect(contrast(t.muted, wash)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it.each(['none', 'protan', 'deutan', 'tritan'] as const)(
      'keeps lift and stretch apart under %s vision',
      (kind) => {
        expect(deltaE(t.seriesLift, t.seriesStretch, kind)).toBeGreaterThanOrEqual(MIN_DELTA_E);
      },
    );
  });
});

describe('tokens.css', () => {
  // Vitest blanks CSS imports, so read the file directly.
  const css = readFileSync('src/styles/tokens.css', 'utf8');
  const VARS = { green: '--green', lime: '--lime', onGreen: '--on-green', seriesLift: '--series-lift', seriesStretch: '--series-stretch', paper: '--paper', card: '--card', line: '--line', ink: '--ink', muted: '--muted', fillSoft: '--fill-soft', shadow: '--shadow-rgb' } as const;

  // Finds the declaration block that follows a selector and returns its body.
  function block(selector: string): string {
    const at = css.indexOf(`${selector} {`);
    expect(at, `selector ${selector}`).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  }

  it.each(PRESET_IDS)('matches presets.ts for %s', (id) => {
    const selectors = {
      light: id === 'sage' ? ':root' : `:root[data-accent='${id}']`,
      dark: id === 'sage' ? ":root[data-theme='dark']" : `:root[data-theme='dark'][data-accent='${id}']`,
      system: id === 'sage' ? ":root:not([data-theme='light'])" : `:root:not([data-theme='light'])[data-accent='${id}']`,
    };
    for (const [key, selector] of Object.entries(selectors)) {
      const tokens = PRESETS[id][key === 'light' ? 'light' : 'dark'];
      const body = block(selector);
      for (const [field, name] of Object.entries(VARS)) {
        const want = tokens[field as keyof PresetTokens];
        expect(body, `${selector} ${name}`).toContain(`${name}: ${want};`);
      }
    }
  });
});
