import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { replanWeek } from '../../data/weekPlan';
import {
  activeSession,
  finishedSessions,
  liftWeek,
  suggestedFocus,
} from '../../data/liftContext';
import { toISODate } from '../../domain/dates';
import { goalsForTracks } from '../../domain/goals';
import { backupDue, checkInDue, pickBanner } from '../../domain/banners';
import {
  dayStatus,
  phaseLabel,
  weekStrip,
  type CardStatus,
} from '../../domain/schedule/today';
import { Button } from '../../ui/Button';
import { Section } from '../../ui/Section';
import { useUpdate } from '../../ui/updateContext';
import layout from '../../ui/layout.module.css';
import { FOCUS_LABELS } from '../lift/format';
import { buildPlan, todaysRegion } from '../stretch/plan';
import { STRETCH_REGIONS } from '../../data/seed';
import { UpdatePrompt } from '../../ui/UpdatePrompt';
import { useTodayData } from './hooks';
import { useToday } from './useToday';
import { WeekTarget } from './WeekTarget';
import { DaySheet } from './DaySheet';
import { WeekSetupSheet } from './WeekSetupSheet';
import { InjuryCheckIn } from './InjuryCheckIn';
import styles from './TodayScreen.module.css';

const DOT = { done: 'Done', planned: 'Planned' } as const;

/** The name of a day button: the day, then what is planned or done for each track on. */
function dayLabel(
  d: {
    label: string;
    lift: keyof typeof DOT | null | undefined;
    stretch: keyof typeof DOT | null | undefined;
  },
  tracks: { lift: boolean; stretch: boolean },
): string {
  const parts = [`Open ${d.label}`];
  if (tracks.lift && d.lift) parts.push(`lift ${DOT[d.lift].toLowerCase()}`);
  if (tracks.stretch && d.stretch) parts.push(`stretch ${DOT[d.stretch].toLowerCase()}`);
  return parts.join(', ');
}

export function TodayScreen() {
  const today = useToday();
  const data = useTodayData(today);
  const navigate = useNavigate();
  const update = useUpdate();
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [planning, setPlanning] = useState(false);

  // Re-plan on open, and whenever a session, a target or the preferred days change.
  const liftDone = data ? finishedSessions(data.lift.sessions).map((s) => s.date) : [];
  const stretchDone = data
    ? data.stretch.sessions.filter((s) => s.completed).map((s) => s.date)
    : [];
  const signature = data
    ? [
        liftDone.join(','),
        stretchDone.join(','),
        data.lift.profile.liftTarget,
        data.lift.profile.stretchTarget,
        data.lift.profile.preferredLiftDays.join(','),
        data.lift.settings.weekStart,
        data.lift.profile.tracks.lift,
        data.lift.profile.tracks.stretch,
      ].join('|')
    : '';
  useEffect(() => {
    if (signature) void replanWeek(today);
  }, [signature, today]);

  // The floating prompt stands in for the inline banner until the data has loaded.
  if (!data) return <UpdatePrompt />;
  const { lift, stretch, week } = data;
  const tracks = lift.profile.tracks;
  const planned = week?.days ?? [];

  const liftStatus = dayStatus({ today, track: 'lift', planned, doneDates: liftDone });
  const stretchStatus = dayStatus({
    today,
    track: 'stretch',
    planned,
    doneDates: stretchDone,
  });
  const focus = suggestedFocus(lift.sessions);
  const resuming = activeSession(lift.sessions) !== undefined;
  const region = todaysRegion(stretch);
  const plan = buildPlan(stretch, region, today);
  const minutes = Math.round(plan.totalSec / 60);

  const strip = weekStrip({
    weekStart: lift.settings.weekStart,
    today,
    planned,
    liftDates: liftDone,
    stretchDates: stretchDone,
  });

  const banner = pickBanner({
    updateReady: update.ready,
    backupDue: backupDue(
      lift.meta.lastBackupAt,
      lift.settings.backupReminderDays,
      today,
      lift.meta.onboardedAt ? toISODate(new Date(lift.meta.onboardedAt)) : undefined,
    ),
    // A flexibility check-in only makes sense while stretch is on.
    checkInDue:
      tracks.stretch &&
      checkInDue(
        [...data.checkInDates]
          .filter((d) => d <= today)
          .sort()
          .at(-1),
        lift.meta.stretchStartDate ?? lift.meta.programStartDate,
        today,
        lift.settings.checkInWeeks,
      ),
  });
  const goals = goalsForTracks(lift.profile.goalTags, tracks);

  const week1 = liftWeek(lift.meta, today, lift.settings.weekStart);
  const liftToday = liftStatus === 'start';
  const stretchToday = stretchStatus === 'start';

  return (
    <div className={layout.page}>
      <header>
        <h1>Today</h1>
        {tracks.lift ? (
          <p className={layout.hint}>
            Week {week1} · {phaseLabel(week1, lift.settings.program)}
          </p>
        ) : null}
        {goals.length > 0 ? (
          <p className={layout.hint}>Goals: {goals.join(', ')}</p>
        ) : null}
      </header>

      {banner === 'update' ? (
        <div className={styles.banner} role="status">
          <span>Update ready</span>
          <button type="button" onClick={update.reload}>
            Reload
          </button>
        </div>
      ) : null}
      {banner === 'backup' ? (
        <div className={styles.banner} role="status">
          <span>Your last backup is out of date.</span>
          <Link to="/settings/data">Back up</Link>
        </div>
      ) : null}
      {banner === 'checkin' ? (
        <div className={styles.banner} role="status">
          <span>A flexibility check-in is due.</span>
          <Link to="/progress/check-in">Open</Link>
        </div>
      ) : null}

      <InjuryCheckIn injuries={lift.injuries ?? []} today={today} />

      {week && !week.setUpAt && banner === null ? (
        <div className={styles.banner} role="status">
          <span>Plan this week.</span>
          <button type="button" onClick={() => setPlanning(true)}>
            Plan
          </button>
        </div>
      ) : null}

      <Section title="This week">
        <ol className={styles.strip} aria-label="Week">
          {strip.map((d) => (
            <li key={d.date} className={d.isToday ? styles.today : undefined}>
              <button
                type="button"
                className={styles.dayButton}
                aria-label={dayLabel(d, tracks)}
                onClick={() => setOpenDay(d.date)}
              >
                <span>{d.label}</span>
                <span className={styles.dots}>
                  {tracks.lift ? (
                    <span
                      className={`${styles.dot} ${styles.dotLift} ${d.lift ? styles[d.lift] : ''}`}
                      role={d.lift ? 'img' : undefined}
                      aria-label={d.lift ? `${d.label} lift ${DOT[d.lift]}` : undefined}
                    />
                  ) : null}
                  {tracks.stretch ? (
                    <span
                      className={`${styles.dot} ${styles.dotStretch} ${d.stretch ? styles[d.stretch] : ''}`}
                      role={d.stretch ? 'img' : undefined}
                      aria-label={
                        d.stretch ? `${d.label} stretch ${DOT[d.stretch]}` : undefined
                      }
                    />
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ol>
        {tracks.lift && tracks.stretch ? (
          <p className={layout.hint}>
            Orange square is lift. Blue circle is stretch. Filled is done.
          </p>
        ) : null}
        {tracks.lift ? <WeekTarget track="lift" /> : null}
        {tracks.stretch ? <WeekTarget track="stretch" /> : null}
        <Button variant="secondary" full onClick={() => setPlanning(true)}>
          Edit week
        </Button>
      </Section>
      <DaySheet
        date={openDay}
        today={today}
        weekStart={lift.settings.weekStart}
        week={week}
        liftSessions={lift.sessions}
        stretchSessions={stretch.sessions}
        checkIns={stretch.checkIns}
        tracks={tracks}
        onClose={() => setOpenDay(null)}
      />
      <WeekSetupSheet
        open={planning}
        today={today}
        weekStart={lift.settings.weekStart}
        week={week}
        tracks={tracks}
        profileTargets={{
          lift: lift.profile.liftTarget,
          stretch: lift.profile.stretchTarget,
        }}
        onClose={() => setPlanning(false)}
      />

      {tracks.lift && tracks.stretch && liftToday && stretchToday ? (
        <p className={layout.hint}>Lift, then stretch.</p>
      ) : null}

      {tracks.lift ? (
        <Card
          track="lift"
          title="Lift"
          status={liftStatus}
          text={`Next: ${FOCUS_LABELS[focus]}`}
          doneText="Lift done today."
          restText="Rest day."
          startLabel={resuming ? 'Resume lift' : 'Start lift'}
          anywayLabel={resuming ? 'Resume lift' : 'Lift anyway'}
          onGo={() => navigate('/lift')}
        />
      ) : null}
      {tracks.stretch ? (
        <Card
          track="stretch"
          title="Stretch"
          status={stretchStatus}
          text={`${STRETCH_REGIONS[region].title}, about ${minutes} min`}
          doneText="Stretch done today."
          restText="Rest day."
          startLabel="Start stretch"
          anywayLabel="Stretch anyway"
          onGo={() => navigate('/stretch')}
        />
      ) : null}
    </div>
  );
}

function Card(props: {
  track: 'lift' | 'stretch';
  title: string;
  status: CardStatus;
  text: string;
  doneText: string;
  restText: string;
  startLabel: string;
  anywayLabel: string;
  onGo: () => void;
}) {
  return (
    <div className={props.track === 'lift' ? styles.cardLift : styles.cardStretch}>
      <Section title={props.title}>
        {props.status === 'done' ? (
          <p className={styles.doneText}>✓ {props.doneText}</p>
        ) : (
          <>
            <p className={styles.text}>
              {props.status === 'rest' ? props.restText : props.text}
            </p>
            {props.status === 'rest' ? <p className={layout.hint}>{props.text}</p> : null}
            <Button
              full
              variant={props.status === 'start' ? 'primary' : 'secondary'}
              onClick={props.onGo}
            >
              {props.status === 'start' ? props.startLabel : props.anywayLabel}
            </Button>
          </>
        )}
      </Section>
    </div>
  );
}
