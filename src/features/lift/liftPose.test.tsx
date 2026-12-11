import { renderToStaticMarkup } from 'react-dom/server';
import { writeFileSync } from 'node:fs';
import { STRENGTH_EXERCISES } from '../../data/seed';
import { LiftGuide } from './LiftGuide';
import { MOVE_IDS, moveIdFor, moveOf, solveLimb } from './liftPose';

const bad = (n: number) => !Number.isFinite(n);

describe('lift figures', () => {
  it('gives every lift a movement pattern', () => {
    for (const e of STRENGTH_EXERCISES) expect(MOVE_IDS, e.id).toContain(moveIdFor(e));
  });

  it('keeps every pattern inside the drawing box with finite joints', () => {
    for (const id of MOVE_IDS) {
      const m = moveOf(id);
      for (const pose of [m.a, m.b]) {
        const pts = [pose.h, pose.s, pose.p, ...pose.arms.flat(), ...pose.legs.flat()];
        for (const [x, y] of pts) {
          expect(bad(x) || bad(y), id).toBe(false);
          expect(x, `${id} x`).toBeGreaterThanOrEqual(-10);
          expect(x, `${id} x`).toBeLessThanOrEqual(230);
          expect(y, `${id} y`).toBeGreaterThanOrEqual(-6);
          expect(y, `${id} y`).toBeLessThanOrEqual(206);
        }
      }
      expect(m.cue.length, id).toBeGreaterThan(10);
    }
  });

  it('maps named lifts to the right pattern', () => {
    const cases: [string, string][] = [
      ['rear_delt_fly', 'rearfly'], ['db_rear_delt_fly', 'rearfly'], ['band_reverse_fly', 'rearfly'],
      ['cable_fly', 'fly'], ['low_cable_fly', 'fly'], ['band_fly', 'fly'], ['pec_deck', 'fly'],
      ['db_fly', 'bench'], ['incline_db_press', 'incline'], ['incline_barbell_press', 'incline'],
      ['incline_db_curl', 'curl'], ['db_incline_shrug', 'shrug'], ['incline_y_raise', 'ohp'],
      ['squat', 'squat'], ['deadlift', 'hinge'], ['lat_pulldown', 'pulldown'], ['dead_bug', 'legraise'],
    ];
    for (const [id, want] of cases) {
      const e = STRENGTH_EXERCISES.find((x) => x.id === id);
      expect(e, id).toBeDefined();
      expect(moveIdFor(e!), id).toBe(want);
    }
  });

  it('reaches every pattern from some lift', () => {
    const used = new Set(STRENGTH_EXERCISES.map(moveIdFor));
    for (const id of MOVE_IDS) expect(used.has(id), id).toBe(true);
  });

  it('matches a custom lift by its name, not its random id', () => {
    const custom = { id: 'custom-leg-press-ab12', name: 'Leg press', custom: true, primaryMuscles: ['quads'] };
    expect(moveIdFor(custom)).toBe('legpress');
    expect(moveIdFor({ ...custom, id: 'custom-curl-dip1', name: 'Sled push', primaryMuscles: ['quads'] })).toBe('squat');
  });

  it('draws cable and band lines only for those lifts', () => {
    const draw = (equipment: string[]) =>
      renderToStaticMarkup(<LiftGuide move="pushdown" name="x" equipment={equipment} />);
    expect(draw(['cable'])).toContain('<line');
    expect(draw(['bands'])).toContain('stroke-dasharray');
    expect(draw(['dumbbell'])).not.toContain('stroke-dasharray');
    expect(draw(['machine'])).not.toContain('<line');
  });

  it('solves limbs with the bone lengths', () => {
    const [r, m, t] = solveLimb([0, 0], [0, 60], 40, 38, 'f');
    expect(Math.hypot(m[0] - r[0], m[1] - r[1])).toBeCloseTo(40, 0);
    expect(Math.hypot(t[0] - m[0], t[1] - m[1])).toBeCloseTo(38, 0);
    expect(m[0]).toBeGreaterThan(0);
  });

  it('draws a labelled picture for every lift', () => {
    for (const e of STRENGTH_EXERCISES) {
      const html = renderToStaticMarkup(
        <LiftGuide move={moveIdFor(e)} name={e.name} equipment={e.equipment} />,
      );
      expect(html).toContain(`${e.name}: start and finish positions`);
      expect(html).not.toContain('NaN');
    }
  });

  it.skipIf(!process.env.SHEET)('writes a contact sheet', () => {
    const cells = MOVE_IDS.map((id) => {
      const e = STRENGTH_EXERCISES.find((x) => moveIdFor(x) === id);
      return `<div class="c"><b>${id}</b> ${e?.name ?? ''}${renderToStaticMarkup(
        <LiftGuide move={id} name={id} equipment={e?.equipment ?? []} showCue={false} />,
      )}</div>`;
    }).join('');
    writeFileSync(
      process.env.SHEET!,
      `<html><head><link rel="stylesheet" href="sheet.css"><style>body{background:var(--paper);color:var(--ink);font:12px sans-serif;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.c svg{width:100%;background:var(--fill-soft);border-radius:8px}</style></head><body>${cells}</body></html>`,
    );
  });
});
