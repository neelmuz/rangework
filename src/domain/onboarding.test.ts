import { DEFAULT_SETTINGS } from '../config/app';
import { metaSchema, profileSchema, settingsSchema } from '../data/schemas';
import {
  DUMBBELL_DEFAULTS,
  HOME_EQUIPMENT,
  convertEquipmentUnit,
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
    expect(d.equipmentKeys).toEqual([]);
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
      { ...defaultDraft(), equipmentKeys: ['dumbbell', 'bench'] },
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
        equipmentKeys: ['dumbbell'],
        dumbbellMax: 30,
        dumbbellStep: 2,
      },
      TODAY,
      NOW,
    ).profile.equipment;
    expect(kg).toMatchObject({ unit: 'kg', dumbbellMax: 30, dumbbellStep: 2 });
  });

  it('lists equipment keys that exist in the strength seed', async () => {
    const { EQUIPMENT_KEYS } = await import('../data/seed');
    for (const item of HOME_EQUIPMENT) expect(EQUIPMENT_KEYS).toContain(item.key);
  });
});

describe('convertEquipmentUnit', () => {
  it('converts dumbbell limits and rounds to half units', () => {
    const lb = {
      keys: ['dumbbell'],
      unit: 'lb' as const,
      dumbbellMax: 50,
      dumbbellStep: 5,
    };
    expect(convertEquipmentUnit(lb, 'kg')).toEqual({
      keys: ['dumbbell'],
      unit: 'kg',
      dumbbellMax: 22.5,
      dumbbellStep: 2.5,
    });
    const kg = {
      keys: ['dumbbell'],
      unit: 'kg' as const,
      dumbbellMax: 30,
      dumbbellStep: 2.5,
    };
    expect(convertEquipmentUnit(kg, 'lb')).toMatchObject({
      unit: 'lb',
      dumbbellMax: 66,
      dumbbellStep: 5.5,
    });
  });

  it('only sets the unit when there are no dumbbell limits', () => {
    expect(convertEquipmentUnit({ keys: ['bands'] }, 'kg')).toEqual({
      keys: ['bands'],
      unit: 'kg',
    });
  });

  it('leaves values alone when the unit is the same', () => {
    const same = { keys: [], unit: 'lb' as const, dumbbellMax: 50, dumbbellStep: 5 };
    expect(convertEquipmentUnit(same, 'lb')).toEqual(same);
  });
});
