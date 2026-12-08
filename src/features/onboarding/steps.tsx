import type { ReactNode } from 'react';
import { convertEquipmentUnit, type OnboardingDraft } from '../../domain/onboarding';
import {
  BandFields,
  EquipmentFields,
  ExperienceFields,
  GoalFields,
  LiftScheduleFields,
  ReminderFields,
  StretchScheduleFields,
  UnitFields,
} from '../profile/fields';
import { Section } from '../../ui/Section';
import styles from './onboarding.module.css';

export interface StepProps {
  draft: OnboardingDraft;
  update: (patch: Partial<OnboardingDraft>) => void;
}

export interface StepDef {
  title: string;
  intro?: string;
  render: (props: StepProps) => ReactNode;
}

export const STEPS: StepDef[] = [
  {
    title: 'Units and week',
    intro: 'These set how loads show and where your week begins.',
    render: ({ draft, update }) => (
      <UnitFields
        units={draft.units}
        weekStart={draft.weekStart}
        onUnits={(units) => {
          // Dumbbell limits are stored in a unit, so keep them in step with it.
          const equipment = convertEquipmentUnit(
            {
              keys: draft.equipmentKeys,
              unit: draft.units,
              dumbbellMax: draft.dumbbellMax,
              dumbbellStep: draft.dumbbellStep,
            },
            units,
          );
          update({
            units,
            dumbbellMax: equipment.dumbbellMax,
            dumbbellStep: equipment.dumbbellStep,
          });
        }}
        onWeekStart={(weekStart) => update({ weekStart })}
      />
    ),
  },
  {
    title: 'Stretch goals',
    intro: 'Pick the regions you want more time on, and any goals. Both are optional.',
    render: ({ draft, update }) => (
      <GoalFields
        regions={draft.goalRegions}
        tags={draft.goalTags}
        onRegions={(goalRegions) => update({ goalRegions })}
        onTags={(goalTags) => update({ goalTags })}
      />
    ),
  },
  {
    title: 'Flexibility baseline',
    intro:
      'For each region, pick the line that fits you today. You can change this later.',
    render: ({ draft, update }) => (
      <BandFields bands={draft.bands} onChange={(bands) => update({ bands })} />
    ),
  },
  {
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
    title: 'Lifting experience',
    render: ({ draft, update }) => (
      <ExperienceFields
        value={draft.experience}
        onChange={(experience) => update({ experience })}
      />
    ),
  },
  {
    title: 'Home equipment',
    intro: 'Used to build home sessions. You can change it in Settings.',
    render: ({ draft, update }) => (
      <EquipmentFields
        keys={draft.equipmentKeys}
        units={draft.units}
        dumbbellMax={draft.dumbbellMax}
        dumbbellStep={draft.dumbbellStep}
        onKeys={(equipmentKeys) => update({ equipmentKeys })}
        onDumbbells={(dumbbellMax, dumbbellStep) => update({ dumbbellMax, dumbbellStep })}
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
