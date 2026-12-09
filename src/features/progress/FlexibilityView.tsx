import { Link } from 'react-router-dom';
import { BANDS, STRETCH_REGIONS } from '../../data/seed';
import { shortDate, trimNumber, LineChart } from '../../ui/charts';
import {
  MEASUREMENTS,
  bandSeries,
  measurementSeries,
  nextCheckInDate,
} from '../../domain/progress';
import { Section } from '../../ui/Section';
import layout from '../../ui/layout.module.css';
import type { ProgressData } from './hooks';

export function FlexibilityView({ data, today }: { data: ProgressData; today: string }) {
  const { profile, meta, checkIns, stretchFeedback, lift } = data;
  const startDate = meta.stretchStartDate ?? meta.programStartDate;
  const weeks = lift.settings.checkInWeeks;
  const sorted = [...checkIns].sort((a, b) => a.date.localeCompare(b.date));
  const last = sorted.at(-1);
  const due = nextCheckInDate(last?.date, startDate, weeks);
  const unit = last?.measurements.unit ?? (lift.settings.units === 'lb' ? 'in' : 'cm');

  const regions = startDate
    ? STRETCH_REGIONS.map((r) => ({
        region: r,
        points: bandSeries({
          region: r.index,
          profileBands: profile.bands,
          feedbackRows: stretchFeedback,
          checkIns: sorted,
          startDate,
          today,
        }),
      })).filter((x) => x.points.length > 0)
    : [];
  const measures = MEASUREMENTS.map((m) => ({
    ...m,
    points: measurementSeries(sorted, m.key, unit),
  })).filter((m) => m.points.length > 0);

  return (
    <>
      <Section title="Check-in">
        <p>
          {last ? `Last check-in: ${shortDate(last.date)}. ` : 'No check-in yet. '}
          {due
            ? due <= today
              ? 'The next one is due now.'
              : `The next one is due ${shortDate(due)}.`
            : weeks === 0
              ? 'Check-in reminders are off.'
              : ''}
        </p>
        <Link to="/progress/check-in" className={layout.linkRow}>
          Start a check-in
        </Link>
      </Section>

      <Section title="Band by region">
        {regions.length === 0 ? (
          <p>Your band history starts once the stretch program has started.</p>
        ) : (
          <p className={layout.hint}>
            One point per program week. A check-in resets the band. 0 is Beginner, 1
            Intermediate, 2 Advanced, 3 Athlete.
          </p>
        )}
        {regions.map(({ region, points }) => (
          <div key={region.index}>
            <h3>{region.title}</h3>
            <LineChart
              label={`${region.title} band`}
              points={points}
              format={(v) => BANDS[v] ?? String(v)}
              tickFormat={String}
              color="stretch"
              yRange={{ min: 0, max: 3, ticks: [0, 1, 2, 3] }}
            />
          </div>
        ))}
      </Section>

      <Section title="Measurements">
        {measures.length === 0 ? (
          <p>Add measurements in a check-in to chart them.</p>
        ) : (
          measures.map((m) => (
            <div key={m.key}>
              <h3>{m.label}</h3>
              <LineChart
                label={m.label}
                points={m.points}
                format={(v) => `${trimNumber(v)} ${unit}`}
                color="stretch"
              />
            </div>
          ))
        )}
      </Section>
    </>
  );
}
