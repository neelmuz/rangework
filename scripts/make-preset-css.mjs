// Rewrites the color preset blocks of src/styles/tokens.css from src/styles/presets.ts.
// Run: node --experimental-strip-types scripts/make-preset-css.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { PRESETS, PRESET_IDS } from '../src/styles/presets.ts';

const VARS = {
  green: '--green', lime: '--lime', onGreen: '--on-green', seriesLift: '--series-lift',
  seriesStretch: '--series-stretch', paper: '--paper', card: '--card', line: '--line',
  ink: '--ink', muted: '--muted', fillSoft: '--fill-soft', shadow: '--shadow-rgb',
};
const body = (t, pad) => Object.entries(VARS).map(([k, v]) => `${pad}${v}: ${t[k]};`).join('\n');
const block = (sel, t, pad = '  ') => `${sel} {\n${body(t, pad)}\n${pad.slice(2)}}`;

const rest = PRESET_IDS.filter((id) => id !== 'sage');
const light = rest.map((id) => block(`:root[data-accent='${id}']`, PRESETS[id].light)).join('\n');
const system = rest
  .map((id) => block(`  :root:not([data-theme='light'])[data-accent='${id}']`, PRESETS[id].dark, '    '))
  .join('\n');
const dark = rest.map((id) => block(`:root[data-theme='dark'][data-accent='${id}']`, PRESETS[id].dark)).join('\n');

const text = `/* Color presets. Generated from src/styles/presets.ts by scripts/make-preset-css.mjs, and
   presets.test.ts checks that they agree. Each preset sets the accent, the page surfaces, the text
   colors and the chart series. Sage is the default and is defined above. */
${light}

@media (prefers-color-scheme: dark) {
${system}
}

${dark}

`;
const file = 'src/styles/tokens.css';
const css = readFileSync(file, 'utf8');
const start = css.indexOf('/* Color presets.');
const end = css.indexOf('/* Text size');
if (start < 0 || end < 0) throw new Error('markers not found');
writeFileSync(file, css.slice(0, start) + text + css.slice(end));
