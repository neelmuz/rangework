import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { discardSession, startSession } from '../../data/lift';
import {
  activeSession,
  catalogOf,
  detailsOf,
  lastLocation,
  suggestedFocus,
} from '../../data/liftContext';
import { todayISO } from '../../domain/dates';
import { LIFT_SCALED_NOTE, scaledLoad } from '../../domain/injury';
import type { Focus } from '../../domain/strength/picker';
import {
  SUBGROUPS,
  groupLabel,
  groupOfMuscle,
  groupsIn,
  type MuscleGroupKey,
} from '../../domain/strength/muscles';
import { Button } from '../../ui/Button';
import { ChoiceChips, MultiChips } from '../../ui/Chips';
import { Switch } from '../../ui/Switch';
import { Section } from '../../ui/Section';
import { Sheet } from '../../ui/Sheet';
import layout from '../../ui/layout.module.css';
import { FOCUS_LABELS, describePrescription } from './format';
import { useLiftData } from './hooks';
import { WeekTarget } from '../today/WeekTarget';
import { PickSheet } from './PickSheet';
import { SwapSheet } from './SwapSheet';
import {
  candidateExercises,
  injuredLifts,
  planExercises,
  proposeExercises,
  swapPool,
} from './plan';
import styles from './LiftScreen.module.css';
import { Loading } from '../../ui/Loading';

type SheetState = { mode: 'add' } | { mode: 'swap'; index: number } | null;

const FOCI: Focus[] = ['push', 'legs', 'pull', 'core'];

const sameGroups = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/**
 * The start flow (SPEC 7.1): where you train, which focus, the proposed exercises with what
 * each asks for, then Start. Everything is on one screen.
 */
export function LiftScreen() {
  const data = useLiftData();
  const navigate = useNavigate();
  const [locationPick, setLocationPick] = useState<'gym' | 'home' | null>(null);
  const [focusPick, setFocusPick] = useState<Focus | null>(null);
  // Muscle groups the user picked for one focus. Changing the focus goes back to its groups.
  const [groupsPick, setGroupsPick] = useState<{
    focus: Focus;
    groups: MuscleGroupKey[];
  } | null>(null);
  const [moreMuscles, setMoreMuscles] = useState(false);
  const [finisher, setFinisher] = useState(false);
  // The list as the user changed it. It belongs to one place and focus, so changing either
  // goes back to the proposal.
  const [edit, setEdit] = useState<{ key: string; ids: string[] } | null>(null);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  if (!data) return <Loading />;

  const today = todayISO();
  const location = locationPick ?? lastLocation(data.sessions) ?? 'gym';
  const suggested = suggestedFocus(data.sessions);
  const focus = focusPick ?? suggested;
  const defaultGroups = groupsIn(focus);
  const groups = groupsPick?.focus === focus ? groupsPick.groups : defaultGroups;
  // The default groups are the whole focus, so the focus alone decides the picks.
  const customGroups = sameGroups(groups, defaultGroups) ? undefined : groups;
  const withFinisher = finisher && focus !== 'core';
  const key = `${location}|${focus}|${[...groups].sort().join(',')}|${withFinisher}`;
  const active = activeSession(data.sessions);

  const catalog = catalogOf(data.custom);
  const names = detailsOf(data.custom);
  const exercises =
    edit?.key === key
      ? edit.ids
          .map((id) => catalog.find((c) => c.id === id))
          .filter((c): c is NonNullable<typeof c> => c !== undefined)
      : groups.length === 0
        ? []
        : proposeExercises(data, focus, location, customGroups, withFinisher);
  const planned = planExercises(data, exercises, today);
  const injured = injuredLifts(data);
  const ids = planned.map((p) => p.exercise.id);

  const setList = (next: string[]) => setEdit({ key, ids: next });
  const move = (index: number, by: -1 | 1) => {
    const to = index + by;
    if (to < 0 || to >= ids.length) return;
    const next = [...ids];
    [next[index], next[to]] = [next[to], next[index]];
    setList(next);
  };

  const candidates = candidateExercises(
    data,
    focus,
    location,
    new Set(ids),
    customGroups,
  ).map((e) => ({
    id: e.id,
    name: names[e.id]?.name ?? e.id,
    detail: `${injured.has(e.id) ? 'Flagged. ' : ''}${e.kind === 'compound' ? 'Compound' : 'Isolation'}: ${(names[e.id]?.primaryMuscles ?? []).join(', ').replace(/_/g, ' ')}`,
  }));

  // A swap may reach any focus, so its pool is wider than the add list.
  const swapId = sheet?.mode === 'swap' ? ids[sheet.index] : undefined;
  const swapping = swapId
    ? {
        id: swapId,
        name: names[swapId]?.name ?? swapId,
        muscles: names[swapId]?.primaryMuscles ?? [],
      }
    : null;
  const swapOptions = swapping
    ? swapPool(data, location, new Set(ids)).map((e) => ({
        id: e.id,
        name: `${names[e.id]?.name ?? e.id}${injured.has(e.id) ? ' (flagged)' : ''}`,
        kind: e.kind,
        muscles: names[e.id]?.primaryMuscles ?? [],
      }))
    : [];

  function pick(id: string) {
    if (sheet?.mode === 'swap') setList(ids.map((x, i) => (i === sheet.index ? id : x)));
    else setList([...ids, id]);
    setSheet(null);
  }

  async function start() {
    setBusy(true);
    setProblem('');
    try {
      const session = await startSession({
        focus,
        location,
        today,
        items: planned.map((p) => ({
          exercise: p.exercise,
          prescription: p.prescription,
        })),
      });
      navigate(`/lift/session/${session.id}`);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not start the session.');
      setBusy(false);
    }
  }

  async function discard() {
    if (!active) return;
    setConfirmDiscard(false);
    try {
      await discardSession(active.id);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not discard the session.');
    }
  }

  const emptyHome = location === 'home' && groups.length > 0 && planned.length === 0;

  return (
    <div className={layout.page}>
      <div>
        <h1 className={layout.titleLift}>Lift</h1>
        <p>{`Next in your rotation: ${FOCUS_LABELS[suggested]}.`}</p>
      </div>

      <WeekTarget track="lift" />

      {active ? (
        <Section title="Session in progress">
          <p>
            {`${FOCUS_LABELS[active.focus]} at the ${active.location}, started ${new Date(active.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`}
          </p>
          <Button onClick={() => navigate(`/lift/session/${active.id}`)}>
            Resume session
          </Button>
          <Button variant="secondary" onClick={() => setConfirmDiscard(true)}>
            Discard session
          </Button>
        </Section>
      ) : null}

      <Section title="Where are you training today?">
        <ChoiceChips
          label="Where you train"
          value={location}
          onChange={setLocationPick}
          options={[
            { value: 'gym', label: 'Gym' },
            { value: 'home', label: 'Home' },
          ]}
        />
      </Section>

      <Section title="Focus">
        <ChoiceChips
          label="Focus"
          value={focus}
          onChange={setFocusPick}
          options={FOCI.map((f) => ({
            value: f,
            label: f === suggested ? `${FOCUS_LABELS[f]} (next)` : FOCUS_LABELS[f],
          }))}
        />
      </Section>

      <Section title="Muscles">
        <MultiChips
          label={`${FOCUS_LABELS[focus]} muscles`}
          values={groups.filter((g) => defaultGroups.includes(g))}
          onChange={(own) =>
            setGroupsPick({
              focus,
              groups: [...own, ...groups.filter((g) => !defaultGroups.includes(g))],
            })
          }
          options={defaultGroups.map((g) => ({ value: g, label: groupLabel(g) }))}
        />
        {moreMuscles ? (
          SUBGROUPS.filter((s) => s !== focus).map((s) => (
            <MultiChips
              key={s}
              label={`Add ${FOCUS_LABELS[s].toLowerCase()} muscles`}
              values={groups.filter((g) => groupsIn(s).includes(g))}
              onChange={(own) =>
                setGroupsPick({
                  focus,
                  groups: [...groups.filter((g) => !groupsIn(s).includes(g)), ...own],
                })
              }
              options={groupsIn(s).map((g) => ({ value: g, label: groupLabel(g) }))}
            />
          ))
        ) : (
          <Button variant="secondary" onClick={() => setMoreMuscles(true)}>
            Add muscles from other days
          </Button>
        )}
        {groups.length === 0 ? <p>Pick at least one muscle.</p> : null}
        {focus !== 'core' ? (
          <Switch label="Add a core finisher" checked={finisher} onChange={setFinisher} />
        ) : null}
      </Section>

      <Section title="Exercises">
        {emptyHome ? (
          <p>
            Nothing fits your home equipment for this focus. Add equipment in Settings, or
            add an exercise by hand.
          </p>
        ) : null}
        <ol className={styles.rows} aria-label="Exercises for this session">
          {planned.map((p, i) => {
            const text = describePrescription(p.prescription, p.ladderName);
            return (
              <li key={p.exercise.id} className={styles.row}>
                <div className={styles.info}>
                  <span className={styles.name}>{p.name}</span>
                  <span className={styles.meta}>
                    {muscleLine(p.exercise.primaryMuscles)}
                  </span>
                  <span className={styles.line}>{text.line}</span>
                  {injured.has(p.exercise.id) ? (
                    <span className={styles.meta}>
                      {LIFT_SCALED_NOTE}
                      {p.prescription.load ? ` About ${scaledLoad(p.prescription.load, p.prescription.increment ?? 1)} ${p.prescription.unit} is half.` : ''}
                    </span>
                  ) : null}
                  {text.notes.map((n) => (
                    <span key={n} className={styles.meta}>
                      {n}
                    </span>
                  ))}
                </div>
                <div className={styles.tools}>
                  <button
                    type="button"
                    aria-label={`Move ${p.name} up`}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${p.name} down`}
                    disabled={i === planned.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    aria-label={`Swap ${p.name}`}
                    onClick={() => setSheet({ mode: 'swap', index: i })}
                  >
                    Swap
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => setList(ids.filter((x) => x !== p.exercise.id))}
                  >
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        <Button variant="secondary" onClick={() => setSheet({ mode: 'add' })}>
          Add an exercise
        </Button>
      </Section>

      {problem ? (
        <p className={layout.error} role="alert">
          {problem}
        </p>
      ) : null}

      <div className={styles.footer}>
        <Button
          full
          disabled={busy || planned.length === 0 || active !== undefined}
          onClick={() => void start()}
        >
          Start session
        </Button>
        {active ? (
          <p className={layout.hint}>Finish or discard the session in progress first.</p>
        ) : null}
      </div>

      <PickSheet
        open={sheet?.mode === 'add'}
        title="Add an exercise"
        candidates={candidates}
        emptyText="No other exercises fit this focus and place."
        onPick={pick}
        onClose={() => setSheet(null)}
      />
      {swapping ? (
        <SwapSheet
          open
          current={swapping}
          pool={swapOptions}
          onPick={pick}
          onClose={() => setSheet(null)}
        />
      ) : null}

      <Sheet
        open={confirmDiscard}
        title="Discard this session?"
        onClose={() => setConfirmDiscard(false)}
      >
        <p>The sets you logged in this session are deleted. This cannot be undone.</p>
        <div className={layout.actions}>
          <Button variant="danger" onClick={() => void discard()}>
            Discard session
          </Button>
          <Button variant="secondary" onClick={() => setConfirmDiscard(false)}>
            Keep it
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

/** The muscle groups an exercise works, main one first, without repeats. */
function muscleLine(muscles: readonly string[]): string {
  const seen: MuscleGroupKey[] = [];
  for (const m of muscles) {
    const g = groupOfMuscle(m);
    if (g && !seen.includes(g)) seen.push(g);
  }
  return seen.map((g) => groupLabel(g)).join(', ');
}
