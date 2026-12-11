import {
  INCREMENT_CHOICES,
  INCREMENT_CLASSES,
  type IncrementClass,
} from '../../domain/units';
import { BAR_KINDS, BAR_LOADS } from '../../config/program';
import { ACCENTS, type Accent } from '../../config/app';
import { saveSettings, updateProfile } from '../../data/repos';
import { ChoiceChips } from '../../ui/Chips';
import { Field, Section } from '../../ui/Section';
import { Stepper } from '../../ui/Stepper';
import { Switch } from '../../ui/Switch';
import { useProfile, useSettings } from '../../ui/hooks';
import {
  EquipmentFields,
  ExperienceFields,
  GoalFields,
  GoalTagFields,
  BandFields,
  LiftScheduleFields,
  StretchScheduleFields,
  UnitFields,
} from '../profile/fields';
import { SettingsPage } from './Page';
import { Loading } from '../../ui/Loading';
import layout from '../../ui/layout.module.css';

const CLASS_LABELS: Record<IncrementClass, string> = {
  lower_compound: 'Lower body compounds',
  upper_compound: 'Upper body compounds',
  isolation: 'Isolation and other lifts',
};

const CLASS_HINTS: Record<IncrementClass, string> = {
  lower_compound: 'Squat, deadlift, leg press.',
  upper_compound: 'Presses, rows, pulldowns, loaded dips.',
  isolation: 'Everything else. Use your smallest stack or dumbbell jump.',
};

const ACCENT_LABELS: Record<Accent, string> = {
  green: 'Green',
  teal: 'Teal',
  blue: 'Blue',
  plum: 'Plum',
  rust: 'Rust',
  slate: 'Slate',
};

export function AppearanceSettings() {
  const settings = useSettings();
  if (!settings) return <Loading />;
  return (
    <SettingsPage title="Appearance">
      <Section>
        <Field label="Theme">
          <ChoiceChips
            label="Theme"
            value={settings.theme}
            onChange={(theme) => saveSettings({ theme })}
            options={[
              { value: 'system', label: 'Match device' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </Field>
        <Field label="Accent color">
          <ChoiceChips
            label="Accent color"
            value={settings.accent}
            onChange={(accent) => saveSettings({ accent })}
            options={ACCENTS.map((a) => ({ value: a, label: ACCENT_LABELS[a] }))}
          />
        </Field>
        <Field label="Text size">
          <ChoiceChips
            label="Text size"
            value={settings.textSize}
            onChange={(textSize) => saveSettings({ textSize })}
            options={[
              { value: 'small', label: 'Small' },
              { value: 'default', label: 'Default' },
              { value: 'large', label: 'Large' },
            ]}
          />
        </Field>
      </Section>
    </SettingsPage>
  );
}

export function UnitsSettings() {
  const settings = useSettings();
  const profile = useProfile();
  if (!settings || !profile) return <Loading />;
  const { units } = settings;

  return (
    <SettingsPage title="Units and lift logging">
      <Section>
        <UnitFields
          units={units}
          weekStart={settings.weekStart}
          onUnits={(next) => saveSettings({ units: next })}
          onWeekStart={(weekStart) => saveSettings({ weekStart })}
        />
      </Section>
      <Section title="Logging a lift">
        <Switch
          label="Same weight for every set"
          checked={settings.sameLoadAllSets}
          onChange={(sameLoadAllSets) => saveSettings({ sameLoadAllSets })}
        />
        <p className={layout.hint}>
          Enter the weight once for each exercise. It applies to every set not marked
          done. Warm-ups keep their own weights. Turn this off to set each set's weight.
        </p>
        <Field label="Bar weight" hint="Barbell lifts start from the empty bar.">
          <ChoiceChips
            label="Bar weight"
            value={settings.bar}
            onChange={(bar) => saveSettings({ bar })}
            options={BAR_KINDS.map((k) => ({
              value: k,
              label:
                k === 'none'
                  ? BAR_LOADS[k].label
                  : `${BAR_LOADS[k].label} ${BAR_LOADS[k][units]} ${units}`,
            }))}
          />
        </Field>
      </Section>
      <Section title={`Load increments (${units})`}>
        {INCREMENT_CLASSES.map((cls) => {
          const current = settings.increments[units][cls];
          const choices = [...new Set([...INCREMENT_CHOICES[units], current])].sort(
            (a, b) => a - b,
          );
          return (
            <Field key={cls} label={CLASS_LABELS[cls]} hint={CLASS_HINTS[cls]}>
              <ChoiceChips
                label={CLASS_LABELS[cls]}
                value={current}
                onChange={(value) =>
                  saveSettings({
                    increments: {
                      ...settings.increments,
                      [units]: { ...settings.increments[units], [cls]: value },
                    },
                  })
                }
                options={choices.map((c) => ({ value: c, label: `${c} ${units}` }))}
              />
            </Field>
          );
        })}
      </Section>
    </SettingsPage>
  );
}

export function StretchSettings() {
  const settings = useSettings();
  const profile = useProfile();
  if (!settings || !profile) return <Loading />;
  return (
    <SettingsPage title="Stretch">
      <Section>
        <Field label="Session length">
          <ChoiceChips
            label="Session length"
            value={profile.stretchMinutes}
            onChange={(stretchMinutes) => updateProfile({ stretchMinutes })}
            options={[
              { value: 10, label: '10 min' },
              { value: 15, label: '15 min' },
              { value: 20, label: '20 min' },
            ]}
          />
        </Field>
        <Field
          label="Warm-up length"
          hint="Easy movement before the first hold. 0 skips it."
        >
          <Stepper
            label="warm-up length"
            value={settings.stretchWarmupSec}
            min={0}
            max={300}
            step={60}
            format={(v) => `${v} s`}
            onChange={(stretchWarmupSec) => saveSettings({ stretchWarmupSec })}
          />
        </Field>
        <Field
          label="Check-in reminder"
          hint="How often the Today tab asks for a flexibility check-in."
        >
          <ChoiceChips
            label="Check-in reminder"
            value={settings.checkInWeeks}
            onChange={(checkInWeeks) => saveSettings({ checkInWeeks })}
            options={[
              { value: 0, label: 'Off' },
              { value: 4, label: '4 weeks' },
              { value: 6, label: '6 weeks' },
              { value: 8, label: '8 weeks' },
            ]}
          />
        </Field>
        <Field label="Default hold" hint="Used for stretches you add yourself.">
          <Stepper
            label="default hold"
            value={settings.defaultHoldSec}
            min={10}
            max={120}
            step={5}
            format={(v) => `${v} s`}
            onChange={(defaultHoldSec) => saveSettings({ defaultHoldSec })}
          />
        </Field>
      </Section>
      <Section>
        <Switch
          label="Advance to the next stretch automatically"
          checked={settings.autoAdvance}
          onChange={(autoAdvance) => saveSettings({ autoAdvance })}
        />
        <Switch
          label="Chime when a timer ends"
          checked={settings.sound}
          onChange={(sound) => saveSettings({ sound })}
        />
        <Switch
          label="Vibrate when a timer ends"
          checked={settings.vibration}
          onChange={(vibration) => saveSettings({ vibration })}
        />
      </Section>
    </SettingsPage>
  );
}

export function GoalsSettings() {
  const settings = useSettings();
  const profile = useProfile();
  if (!settings || !profile) return <Loading />;
  return (
    <SettingsPage title="Goals and schedule">
      {profile.tracks.stretch ? (
        <>
          <Section title="Stretch goals">
            <GoalFields
              regions={profile.goalRegions}
              tags={profile.goalTags}
              onRegions={(goalRegions) => updateProfile({ goalRegions })}
              onTags={(change) =>
                updateProfile((cur) => ({ goalTags: change(cur.goalTags) }))
              }
            />
          </Section>
          <Section title="Stretch schedule">
            <StretchScheduleFields
              target={profile.stretchTarget}
              minutes={profile.stretchMinutes}
              onTarget={(stretchTarget) => updateProfile({ stretchTarget })}
              onMinutes={(stretchMinutes) => updateProfile({ stretchMinutes })}
            />
          </Section>
        </>
      ) : null}
      {profile.tracks.lift ? (
        <Section title="Lift schedule">
          <LiftScheduleFields
            target={profile.liftTarget}
            days={profile.preferredLiftDays}
            weekStart={settings.weekStart}
            onTarget={(liftTarget) =>
              updateProfile({
                liftTarget,
                ...(liftTarget === 0 ? { preferredLiftDays: [] } : {}),
              })
            }
            onDays={(preferredLiftDays) => updateProfile({ preferredLiftDays })}
          />
          <ExperienceFields
            value={profile.experience}
            onChange={(experience) => updateProfile({ experience })}
          />
          <GoalTagFields
            group="strength"
            tags={profile.goalTags}
            onTags={(change) =>
              updateProfile((cur) => ({ goalTags: change(cur.goalTags) }))
            }
            allowCustom={!profile.tracks.stretch}
          />
        </Section>
      ) : null}
      {profile.tracks.stretch ? (
        <Section title="Flexibility baseline">
          <BandFields
            bands={profile.bands}
            onChange={(bands) => updateProfile({ bands })}
          />
        </Section>
      ) : null}
    </SettingsPage>
  );
}

export function EquipmentSettings() {
  const settings = useSettings();
  const profile = useProfile();
  if (!settings || !profile) return <Loading />;
  return (
    <SettingsPage title="Home equipment">
      <Section>
        <EquipmentFields
          value={profile.equipment}
          defaultUnit={settings.units}
          onChange={(change) =>
            // The change runs on the stored profile, so quick taps stack.
            updateProfile((current) => ({ equipment: change(current.equipment) }))
          }
        />
      </Section>
    </SettingsPage>
  );
}
