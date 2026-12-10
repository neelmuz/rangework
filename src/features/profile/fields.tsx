import { useId, useState } from 'react';
import type { BackupReminderDays, WeekStart, WeightUnit } from '../../config/app';
import { WEEKDAY_NAMES, weekdayOrder } from '../../domain/dates';
import {
  DUMBBELL_DEFAULTS,
  HOME_EQUIPMENT,
  withDumbbellMax,
  withDumbbellStep,
  withDumbbellUnit,
  withEquipmentKeys,
  type Equipment,
} from '../../domain/onboarding';
import {
  FLEXIBILITY_GOALS,
  GOAL_PROBLEM,
  MAX_CUSTOM_GOALS,
  STRENGTH_GOALS,
  addCustomGoal,
  customGoals,
  removeGoal,
  toggleGoal,
} from '../../domain/goals';
import { DUMBBELL_STEP_CHOICES } from '../../domain/units';
import { BANDS, STRETCH_REGIONS } from '../../data/seed';
import { Button } from '../../ui/Button';
import { ChoiceChips, MultiChips } from '../../ui/Chips';
import { Field } from '../../ui/Section';
import { Stepper } from '../../ui/Stepper';
import { Switch } from '../../ui/Switch';
import { canTurnOff, type Tracks } from '../../domain/tracks';
import styles from './fields.module.css';

// Form pieces used by both onboarding and Settings. Each takes plain values and callbacks.

export function UnitFields(props: {
  units: WeightUnit;
  weekStart: WeekStart;
  onUnits: (u: WeightUnit) => void;
  onWeekStart: (w: WeekStart) => void;
}) {
  return (
    <>
      <Field label="Weight units">
        <ChoiceChips
          label="Weight units"
          value={props.units}
          onChange={props.onUnits}
          options={[
            { value: 'lb', label: 'Pounds (lb)' },
            { value: 'kg', label: 'Kilograms (kg)' },
          ]}
        />
      </Field>
      <Field label="Week starts on">
        <ChoiceChips
          label="Week starts on"
          value={props.weekStart}
          onChange={props.onWeekStart}
          options={[
            { value: 'monday', label: 'Monday' },
            { value: 'sunday', label: 'Sunday' },
          ]}
        />
      </Field>
    </>
  );
}

/** Two switches. At least one stays on, so the last one cannot be turned off. */
export function TrackFields(props: { tracks: Tracks; onChange: (t: Tracks) => void }) {
  const set = (which: 'lift' | 'stretch', on: boolean) => {
    if (!on && !canTurnOff(props.tracks, which)) return;
    props.onChange({ ...props.tracks, [which]: on });
  };
  return (
    <Field
      label="What do you want to use?"
      hint="Turn one off if you do not want it right now. At least one stays on. You can set it up later in Settings."
    >
      <Switch
        label="Flexibility"
        checked={props.tracks.stretch}
        onChange={(on) => set('stretch', on)}
      />
      <Switch
        label="Lifting"
        checked={props.tracks.lift}
        onChange={(on) => set('lift', on)}
      />
    </Field>
  );
}

/** One group of preset goals, plus (optionally) goals the user writes. */
export function GoalTagFields(props: {
  group: 'flexibility' | 'strength';
  tags: string[];
  /**
   * Gets a function that turns the newest stored list into the next one. Settings applies it to
   * the stored profile, so quick taps and an Add right after a tap cannot overwrite each other.
   */
  onTags: (change: (current: string[]) => string[]) => void;
  /** Show the box for goals in your own words. Show it once per screen. */
  allowCustom?: boolean;
}) {
  const [draft, setDraft] = useState('');
  const [problem, setProblem] = useState('');
  const inputId = useId();
  const flexibility = props.group === 'flexibility';
  const presets = flexibility ? FLEXIBILITY_GOALS : STRENGTH_GOALS;
  const title = flexibility ? 'Flexibility goals' : 'Strength goals';
  const own = customGoals(props.tags);

  function add() {
    const result = addCustomGoal(props.tags, draft);
    if (!result.ok) {
      setProblem(GOAL_PROBLEM[result.reason]);
      return;
    }
    setProblem('');
    setDraft('');
    const text = draft;
    props.onTags((current) => {
      const next = addCustomGoal(current, text);
      return next.ok ? next.tags : current;
    });
  }

  return (
    <>
      <Field label={title} hint="Pick any that fit. They show on Today.">
        <MultiChips
          label={title}
          values={props.tags}
          onChange={() => {}}
          onToggle={(t) => props.onTags((current) => toggleGoal(current, t))}
          options={presets.map((t) => ({ value: t, label: t }))}
        />
      </Field>
      {props.allowCustom ? (
        <Field
          label="Your own goals"
          hint={`Write a goal in your own words. Up to ${MAX_CUSTOM_GOALS}. Tap one to remove it.`}
        >
          {own.length > 0 ? (
            <MultiChips
              label="Your own goals"
              values={own}
              onChange={() => {}}
              onToggle={(t) => props.onTags((current) => removeGoal(current, t))}
              options={own.map((t) => ({ value: t, label: t }))}
            />
          ) : null}
          <div className={styles.goalRow}>
            <input
              id={inputId}
              className={styles.textInput}
              type="text"
              aria-label="Add your own goal"
              placeholder="For example: Touch my toes"
              value={draft}
              autoComplete="off"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  add();
                }
              }}
            />
            <Button variant="secondary" onClick={add}>
              Add goal
            </Button>
          </div>
          {problem ? (
            <p className={styles.problem} role="alert">
              {problem}
            </p>
          ) : null}
        </Field>
      ) : null}
    </>
  );
}

/** Stretch regions plus flexibility goals. */
export function GoalFields(props: {
  regions: number[];
  tags: string[];
  onRegions: (r: number[]) => void;
  onTags: (change: (current: string[]) => string[]) => void;
  /** Show the box for your own goals here. Turn off when another group on screen has it. */
  allowCustom?: boolean;
}) {
  return (
    <>
      <Field
        label="Regions to focus on"
        hint="A focus region comes up twice in each rotation. Pick none for an even spread."
      >
        <MultiChips
          label="Regions to focus on"
          values={props.regions}
          onChange={props.onRegions}
          options={STRETCH_REGIONS.map((r) => ({ value: r.index, label: r.title }))}
        />
      </Field>
      <GoalTagFields
        group="flexibility"
        tags={props.tags}
        onTags={props.onTags}
        allowCustom={props.allowCustom ?? true}
      />
    </>
  );
}

export function BandFields(props: {
  bands: number[];
  onChange: (bands: number[]) => void;
}) {
  return (
    <div className={styles.bands}>
      {STRETCH_REGIONS.map((region) => {
        const current = props.bands[region.index] ?? 0;
        return (
          <fieldset key={region.index} className={styles.region}>
            <legend>{region.title}</legend>
            {BANDS.map((name, band) => (
              <label key={name} className={styles.bandRow}>
                <input
                  type="radio"
                  name={`band-${region.index}`}
                  checked={current === band}
                  onChange={() => {
                    const next = [...props.bands];
                    next[region.index] = band;
                    props.onChange(next);
                  }}
                />
                <span>
                  <strong>{name}</strong>
                  <span className={styles.bandHint}>{region.bandHints[band]}</span>
                </span>
              </label>
            ))}
          </fieldset>
        );
      })}
    </div>
  );
}

export function StretchScheduleFields(props: {
  target: number;
  minutes: 10 | 15 | 20;
  onTarget: (n: number) => void;
  onMinutes: (m: 10 | 15 | 20) => void;
}) {
  return (
    <>
      <Field label="Stretch sessions per week">
        <Stepper
          label="stretch sessions per week"
          value={props.target}
          min={1}
          max={7}
          onChange={props.onTarget}
        />
      </Field>
      <Field label="Session length">
        <ChoiceChips
          label="Session length"
          value={props.minutes}
          onChange={props.onMinutes}
          options={[
            { value: 10, label: '10 min' },
            { value: 15, label: '15 min' },
            { value: 20, label: '20 min' },
          ]}
        />
      </Field>
    </>
  );
}

export function LiftScheduleFields(props: {
  target: number;
  days: number[];
  weekStart: WeekStart;
  onTarget: (n: number) => void;
  onDays: (d: number[]) => void;
}) {
  return (
    <>
      <Field label="Lift sessions per week" hint="Set 0 to use the stretch track only.">
        <Stepper
          label="lift sessions per week"
          value={props.target}
          min={0}
          max={6}
          onChange={props.onTarget}
        />
      </Field>
      {props.target > 0 ? (
        <Field
          label="Preferred days (optional)"
          hint="Without days, the planner spreads sessions across the week."
        >
          <MultiChips
            label="Preferred days"
            values={props.days}
            onChange={props.onDays}
            options={weekdayOrder(props.weekStart).map((d) => ({
              value: d,
              label: WEEKDAY_NAMES[d].slice(0, 3),
            }))}
          />
        </Field>
      ) : null}
    </>
  );
}

export function ExperienceFields(props: {
  value: 'new' | 'experienced';
  onChange: (v: 'new' | 'experienced') => void;
}) {
  return (
    <Field
      label="Lifting experience"
      hint="Experienced lifters can start at Phase 2 of the program."
    >
      <ChoiceChips
        label="Lifting experience"
        value={props.value}
        onChange={props.onChange}
        options={[
          { value: 'new', label: 'New or returning' },
          { value: 'experienced', label: 'Lifting regularly for 6+ months' },
        ]}
      />
    </Field>
  );
}

/**
 * Equipment answers. `onChange` gets a function that maps the current equipment to the new one,
 * so the caller can apply it to the freshest value and quick taps never overwrite each other.
 * `defaultUnit` is the display unit, used the first time dumbbells are ticked.
 */
export function EquipmentFields(props: {
  value: Equipment;
  defaultUnit: WeightUnit;
  onChange: (update: (eq: Equipment) => Equipment) => void;
}) {
  const { value, defaultUnit } = props;
  const hasDumbbells = value.keys.includes('dumbbell');
  const unit = hasDumbbells ? (value.unit ?? defaultUnit) : defaultUnit;
  const defaults = DUMBBELL_DEFAULTS[unit];
  const max = value.dumbbellMax ?? defaults.max;
  const step = value.dumbbellStep ?? defaults.step;
  const stepChoices = [...new Set([...DUMBBELL_STEP_CHOICES[unit], step])].sort(
    (a, b) => a - b,
  );
  return (
    <>
      <Field
        label="Home equipment"
        hint="Home sessions use only what you tick. Pick nothing for bodyweight only."
      >
        <MultiChips
          label="Home equipment"
          values={value.keys}
          onChange={() => {}}
          onToggle={(key) =>
            props.onChange((eq) =>
              withEquipmentKeys(
                eq,
                eq.keys.includes(key)
                  ? eq.keys.filter((k) => k !== key)
                  : [...eq.keys, key],
                defaultUnit,
              ),
            )
          }
          options={HOME_EQUIPMENT.map((e) => ({ value: e.key, label: e.label }))}
        />
      </Field>
      {hasDumbbells ? (
        <>
          <Field
            label="Dumbbell unit"
            hint="The unit printed on your dumbbells. Changing it resets the two values below."
          >
            <ChoiceChips
              label="Dumbbell unit"
              value={unit}
              onChange={(u) => props.onChange((eq) => withDumbbellUnit(eq, u))}
              options={[
                { value: 'lb', label: 'Pounds (lb)' },
                { value: 'kg', label: 'Kilograms (kg)' },
              ]}
            />
          </Field>
          <Field label="Heaviest dumbbell">
            <Stepper
              label="heaviest dumbbell"
              value={max}
              min={step}
              max={unit === 'kg' ? 100 : 200}
              step={step}
              format={(v) => `${v} ${unit}`}
              onChange={(v) =>
                props.onChange((eq) => withDumbbellMax(eq, v, defaultUnit))
              }
            />
          </Field>
          <Field
            label="Smallest dumbbell jump"
            hint="The gap between two dumbbell sizes."
          >
            <ChoiceChips
              label="Smallest dumbbell jump"
              value={step}
              onChange={(s) =>
                props.onChange((eq) => withDumbbellStep(eq, s, defaultUnit))
              }
              options={stepChoices.map((s) => ({
                value: s,
                label: `${s} ${unit}`,
              }))}
            />
          </Field>
        </>
      ) : null}
    </>
  );
}

export function ReminderFields(props: {
  value: BackupReminderDays;
  onChange: (v: BackupReminderDays) => void;
}) {
  return (
    <Field
      label="Backup reminder"
      hint="Your data lives on this device only. A backup file protects it."
    >
      <ChoiceChips
        label="Backup reminder"
        value={props.value}
        onChange={props.onChange}
        options={[
          { value: 14, label: 'Every 2 weeks' },
          { value: 30, label: 'Every month' },
          { value: 0, label: 'Off' },
        ]}
      />
    </Field>
  );
}
