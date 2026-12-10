import type { ReactNode } from 'react';
import type { Equipment, OnboardingDraft } from '../../domain/onboarding';
import type { TrackName } from '../../domain/tracks';
import {
  BandFields,
  EquipmentFields,
  ExperienceFields,
  GoalFields,
  GoalTagFields,
  LiftScheduleFields,
  ReminderFields,
  StretchScheduleFields,
  TrackFields,
  UnitFields,
} from '../profile/fields';
import { Section } from '../../ui/Section';
import styles from './onboarding.module.css';

export interface StepProps {
  draft: OnboardingDraft;
  update: (patch: Partial<OnboardingDraft>) => void;
  /** Applies a change to the newest equipment answer. */
  updateEquipment: (change: (eq: Equipment) => Equipment) => void;
  /** Applies a change to the newest goal list. */
  updateTags: (change: (current: string[]) => string[]) => void;
}

export interface StepDef {
  /** Shown only while this track is on. */
  track?: TrackName;
  title: string;
  intro?: string;
  render: (props: StepProps) => ReactNode;
}

export const STEPS: StepDef[] = [
  {
    title: 'Units and week',
    intro: 'These set how loads show, where your week begins, and what you use.',
    render: ({ draft, update }) => (
      <>
        <UnitFields
          units={draft.units}
          weekStart={draft.weekStart}
          onUnits={(units) => update({ units })}
          onWeekStart={(weekStart) => update({ weekStart })}
        />
        <TrackFields tracks={draft.tracks} onChange={(tracks) => update({ tracks })} />
      </>
    ),
  },
  {
    track: 'stretch',
    title: 'Stretch goals',
    intro: 'Pick the regions you want more time on, and any goals. Both are optional.',
    render: ({ draft, update, updateTags }) => (
      <GoalFields
        regions={draft.goalRegions}
        tags={draft.goalTags}
        onRegions={(goalRegions) => update({ goalRegions })}
        onTags={updateTags}
      />
    ),
  },
  {
    track: 'stretch',
    title: 'Flexibility baseline',
    intro:
      'For each region, pick the line that fits you today. You can change this later.',
    render: ({ draft, update }) => (
      <BandFields bands={draft.bands} onChange={(bands) => update({ bands })} />
    ),
  },
  {
    track: 'stretch',
    title: 'Stretch schedule',
    render: ({ draft, update }) => (
      <StretchScheduleFields
        target={draft.stretchTarget}
        minutes={draft.stretchMinutes}
        onTarget={(stretchTarget) => update({ stretchTarget })}
        onMinutes={(stretchMinutes) => update({ stretchMinutes })}
      />
    ),
  },
  {
    track: 'lift',
    title: 'Lift schedule',
    render: ({ draft, update }) => (
      <LiftScheduleFields
        target={draft.liftTarget}
        days={draft.preferredLiftDays}
        weekStart={draft.weekStart}
        onTarget={(liftTarget) => update({ liftTarget })}
        onDays={(preferredLiftDays) => update({ preferredLiftDays })}
      />
    ),
  },
  {
    track: 'lift',
    title: 'Lifting experience',
    render: ({ draft, update, updateTags }) => (
      <>
        <ExperienceFields
          value={draft.experience}
          onChange={(experience) => update({ experience })}
        />
        <GoalTagFields
          group="strength"
          tags={draft.goalTags}
          onTags={updateTags}
          allowCustom={!draft.tracks.stretch}
        />
      </>
    ),
  },
  {
    track: 'lift',
    title: 'Home equipment',
    intro: 'Used to build home sessions. You can change it in Settings.',
    render: ({ draft, updateEquipment }) => (
      <EquipmentFields
        value={draft.equipment}
        defaultUnit={draft.units}
        onChange={updateEquipment}
      />
    ),
  },
  {
    title: 'Backup and install',
    render: ({ draft, update }) => (
      <>
        <ReminderFields
          value={draft.backupReminderDays}
          onChange={(backupReminderDays) => update({ backupReminderDays })}
        />
        <Section title="Install on your phone">
          <p className={styles.install}>
            Android Chrome: open the menu, then tap Install app.
          </p>
          <p className={styles.install}>
            iPhone Safari: tap Share, then Add to Home Screen.
          </p>
          <p className={styles.install}>
            Installing lets the app work offline. When you finish, the app asks your
            browser to keep your data.
          </p>
        </Section>
      </>
    ),
  },
];
