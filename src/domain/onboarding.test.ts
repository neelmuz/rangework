import { DEFAULT_SETTINGS } from '../config/app';
import { metaSchema, profileSchema, settingsSchema } from '../data/schemas';
import {
  DUMBBELL_DEFAULTS,
  HOME_EQUIPMENT,
  normalizeEquipment,
  withDumbbellMax,
  withDumbbellStep,
  withDumbbellUnit,
  withEquipmentKeys,
  defaultDraft,
  draftToRows,
} from './onboarding';

const TODAY = '2026-12-08';
const NOW = '2026-12-08T12:00:00.000Z';

describe('defaultDraft', () => {
  it('matches the SPEC 3 defaults', () => {
    const d = defaultDraft();
    expect(d.units).toBe('lb');
    expect(d.weekStart).toBe('monday');
    expect(d.goalRegions).toEqual([]);
    expect(d.bands).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(d.stretchTarget).toBe(7);
    expect(d.stretchMinutes).toBe(15);
    expect(d.liftTarget).toBe(3);
    expect(d.experience).toBe('new');
    expect(d.equipment).toEqual({ keys: [] });
    expect(d.backupReminderDays).toBe(14);
  });

  it('returns a new object each time', () => {
    const a = defaultDraft();
    a.bands[0] = 3;
    expect(defaultDraft().bands[0]).toBe(0);
  });
});

describe('draftToRows', () => {
  it('turns an untouched draft into rows that pass the table schemas', () => {
    const rows = draftToRows(defaultDraft(), TODAY, NOW);
    expect(() => profileSchema.parse(rows.profile)).not.toThrow();
    expect(() => settingsSchema.parse(rows.settings)).not.toThrow();
    expect(() => metaSchema.parse(rows.meta)).not.toThrow();
  });

  it('uses the default settings except for the answers', () => {
    const draft = {
      ...defaultDraft(),
      units: 'kg' as const,
      weekStart: 'sunday' as const,
      backupReminderDays: 30 as const,
    };
    const { settings } = draftToRows(draft, TODAY, NOW);
    expect(settings).toEqual({
      id: 'app',
      ...DEFAULT_SETTINGS,
      units: 'kg',
      weekStart: 'sunday',
      backupReminderDays: 30,
    });
  });

  it('sets the onboarding and start dates', () => {
    const { meta } = draftToRows(defaultDraft(), TODAY, NOW);
    expect(meta).toMatchObject({
      onboardedAt: NOW,
      programStartDate: TODAY,
      stretchStartDate: TODAY,
    });
  });

  it('clamps out-of-range targets and bands, and sorts and dedupes lists', () => {
    const draft = {
      ...defaultDraft(),
      stretchTarget: 12,
      liftTarget: -2,
      bands: [5, -1, 2, 1, 0, 3, 9],
      goalRegions: [4, 1, 4, 9, -1],
      preferredLiftDays: [4, 0, 4],
    };
    const { profile } = draftToRows(draft, TODAY, NOW);
    expect(profile.stretchTarget).toBe(7);
    expect(profile.liftTarget).toBe(0);
    expect(profile.bands).toEqual([3, 0, 2, 1, 0, 3, 3]);
    expect(profile.goalRegions).toEqual([1, 4]);
    // No lift sessions means no preferred days.
    expect(profile.preferredLiftDays).toEqual([]);
  });

  it('keeps preferred lift days when lifting is on', () => {
    const { profile } = draftToRows(
      { ...defaultDraft(), preferredLiftDays: [4, 0, 2] },
      TODAY,
      NOW,
    );
    expect(profile.preferredLiftDays).toEqual([0, 2, 4]);
  });

  it('adds dumbbell limits only when dumbbells are ticked, in the chosen unit', () => {
    const none = draftToRows(defaultDraft(), TODAY, NOW).profile.equipment;
    expect(none.dumbbellMax).toBeUndefined();
    expect(none.dumbbellStep).toBeUndefined();

    const lb = draftToRows(
      { ...defaultDraft(), equipment: { keys: ['dumbbell', 'bench'] } },
      TODAY,
      NOW,
    ).profile.equipment;
    expect(lb).toMatchObject({
      unit: 'lb',
      dumbbellMax: DUMBBELL_DEFAULTS.lb.max,
      dumbbellStep: DUMBBELL_DEFAULTS.lb.step,
    });

    const kg = draftToRows(
      {
        ...defaultDraft(),
        units: 'kg',
        equipment: { keys: ['dumbbell'], dumbbellMax: 30, dumbbellStep: 2 },
      },
      TODAY,
      NOW,
    ).profile.equipment;
    expect(kg).toMatchObject({ unit: 'kg', dumbbellMax: 30, dumbbellStep: 2 });
  });

  it('keeps dumbbell sizes in the unit they were chosen in, whatever the display unit is', () => {
    const rows = draftToRows(
      {
        ...defaultDraft(),
        units: 'kg',
        equipment: { keys: ['dumbbell'], unit: 'lb', dumbbellMax: 50, dumbbellStep: 5 },
      },
      TODAY,
      NOW,
    );
    expect(rows.settings.units).toBe('kg');
    expect(rows.profile.equipment).toMatchObject({
      unit: 'lb',
      dumbbellMax: 50,
      dumbbellStep: 5,
    });
  });

  it('lists equipment keys that exist in the strength seed', async () => {
    const { EQUIPMENT_KEYS } = await import('../data/seed');
    for (const item of HOME_EQUIPMENT) expect(EQUIPMENT_KEYS).toContain(item.key);
  });
});

describe('equipment helpers', () => {
  it('ticking dumbbells adds defaults in the display unit', () => {
    expect(withEquipmentKeys({ keys: [] }, ['dumbbell'], 'kg')).toEqual({
      keys: ['dumbbell'],
      unit: 'kg',
      dumbbellMax: DUMBBELL_DEFAULTS.kg.max,
      dumbbellStep: DUMBBELL_DEFAULTS.kg.step,
    });
  });

  it('keeps edits when other items are ticked afterward', () => {
    const start = withEquipmentKeys({ keys: [] }, ['dumbbell'], 'lb');
    const edited = withDumbbellMax(withDumbbellStep(start, 10, 'lb'), 80, 'lb');
    const more = withEquipmentKeys(edited, ['dumbbell', 'bench'], 'lb');
    expect(more).toEqual({
      keys: ['dumbbell', 'bench'],
      unit: 'lb',
      dumbbellMax: 80,
      dumbbellStep: 10,
    });
  });

  it('unticking dumbbells drops the dumbbell sizes', () => {
    const start = withEquipmentKeys({ keys: [] }, ['dumbbell', 'bench'], 'lb');
    const off = withEquipmentKeys(start, ['bench'], 'lb');
    expect(off).toEqual({ keys: ['bench'], unit: 'lb' });
    // Ticking again starts from the defaults, not from old values.
    expect(withEquipmentKeys(off, ['bench', 'dumbbell'], 'lb')).toMatchObject({
      dumbbellMax: DUMBBELL_DEFAULTS.lb.max,
    });
  });

  it('ticking dumbbells after a unit change uses the new display unit', () => {
    const off = { keys: ['bench'], unit: 'lb' as const };
    expect(withEquipmentKeys(off, ['bench', 'dumbbell'], 'kg')).toMatchObject({
      unit: 'kg',
      dumbbellMax: DUMBBELL_DEFAULTS.kg.max,
    });
  });

  it('changing the dumbbell unit restarts the sizes from that unit defaults', () => {
    const lb = withEquipmentKeys({ keys: [] }, ['dumbbell'], 'lb');
    expect(withDumbbellUnit(lb, 'kg')).toEqual({
      keys: ['dumbbell'],
      unit: 'kg',
      dumbbellMax: DUMBBELL_DEFAULTS.kg.max,
      dumbbellStep: DUMBBELL_DEFAULTS.kg.step,
    });
  });

  it('removes repeated keys', () => {
    expect(normalizeEquipment({ keys: ['bench', 'bench'] }, 'lb').keys).toEqual([
      'bench',
    ]);
  });
});
