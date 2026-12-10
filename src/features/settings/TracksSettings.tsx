import { useState } from 'react';
import { updateProfile } from '../../data/repos';
import { canTurnOff, type TrackName } from '../../domain/tracks';
import { Button } from '../../ui/Button';
import { Loading } from '../../ui/Loading';
import { Section } from '../../ui/Section';
import { Switch } from '../../ui/Switch';
import { useProfile, useSettings } from '../../ui/hooks';
import layout from '../../ui/layout.module.css';
import {
  BandFields,
  EquipmentFields,
  ExperienceFields,
  GoalFields,
  GoalTagFields,
  LiftScheduleFields,
  StretchScheduleFields,
} from '../profile/fields';
import { SettingsPage } from './Page';

/** Turn flexibility or lifting on and off. A track that is off keeps its data. */
export function TracksSettings() {
  const profile = useProfile();
  const settings = useSettings();
  const [message, setMessage] = useState('');
  if (!profile || !settings) return <Loading />;

  function toggle(which: TrackName, on: boolean) {
    if (!profile) return;
    if (!on && !canTurnOff(profile.tracks, which)) {
      setMessage('Keep at least one on.');
      return;
    }
    setMessage('');
    // The check runs again on the stored row, so two quick taps cannot turn both off.
    void updateProfile((cur) =>
      !on && !canTurnOff(cur.tracks, which)
        ? {}
        : { tracks: { ...cur.tracks, [which]: on } },
    );
  }
  const finishSetup = (which: TrackName) =>
    void updateProfile((cur) => ({ setup: { ...cur.setup, [which]: true } }));

  const needStretch = profile.tracks.stretch && !profile.setup.stretch;
  const needLift = profile.tracks.lift && !profile.setup.lift;

  return (
    <SettingsPage title="Tracks">
      <Section>
        <p className={layout.hint}>
          Turn a track off if you do not want it right now. Its tab, card and plan are
          hidden. Everything you logged is kept.
        </p>
        <Switch
          label="Flexibility"
          checked={profile.tracks.stretch}
          onChange={(on) => toggle('stretch', on)}
        />
        <Switch
          label="Lifting"
          checked={profile.tracks.lift}
          onChange={(on) => toggle('lift', on)}
        />
        {message ? (
          <p className={layout.error} role="alert">
            {message}
          </p>
        ) : null}
      </Section>

      {needStretch ? (
        <Section title="Set up flexibility">
          <p className={layout.hint}>You skipped this earlier. Set it up now.</p>
          <GoalFields
            regions={profile.goalRegions}
            tags={profile.goalTags}
            onRegions={(goalRegions) => updateProfile({ goalRegions })}
            onTags={(change) =>
              updateProfile((cur) => ({ goalTags: change(cur.goalTags) }))
            }
          />
          <BandFields
            bands={profile.bands}
            onChange={(bands) => updateProfile({ bands })}
          />
          <StretchScheduleFields
            target={profile.stretchTarget}
            minutes={profile.stretchMinutes}
            onTarget={(stretchTarget) => updateProfile({ stretchTarget })}
            onMinutes={(stretchMinutes) => updateProfile({ stretchMinutes })}
          />
          <Button full onClick={() => finishSetup('stretch')}>
            Finish flexibility setup
          </Button>
        </Section>
      ) : null}

      {needLift ? (
        <Section title="Set up lifting">
          <p className={layout.hint}>You skipped this earlier. Set it up now.</p>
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
          <EquipmentFields
            value={profile.equipment}
            defaultUnit={settings.units}
            onChange={(change) =>
              updateProfile((cur) => ({ equipment: change(cur.equipment) }))
            }
          />
          <Button full onClick={() => finishSetup('lift')}>
            Finish lifting setup
          </Button>
        </Section>
      ) : null}
    </SettingsPage>
  );
}
