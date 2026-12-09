import { useId, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { resetRoutine, saveManualRoutine } from '../../data/stretch';
import { todayISO } from '../../domain/dates';
import {
  isLongSession,
  totalSeconds,
  type RoutineRow,
} from '../../domain/stretch/routine';
import { Button } from '../../ui/Button';
import { ChoiceChips } from '../../ui/Chips';
import { Field, Section } from '../../ui/Section';
import { Sheet } from '../../ui/Sheet';
import { Stepper } from '../../ui/Stepper';
import layout from '../../ui/layout.module.css';
import { useStretchContext } from './hooks';
import {
  buildPlan,
  libraryItems,
  lookupFrom,
  searchLibrary,
  suggestedRows,
  type StretchContext,
} from './plan';
import { SIDE_CHOICES, sideKey, sidesFor, type SideChoice } from './sides';
import styles from './EditorScreen.module.css';
import { Loading } from '../../ui/Loading';

/** The most stretches one routine can hold (legacy limit). */
export const MAX_ROWS = 60;

/** /stretch/edit/:region where region is 0 to 6. */
export function EditorRoute() {
  const { region: param } = useParams();
  const ctx = useStretchContext();
  if (param === undefined || !/^[0-6]$/.test(param))
    return <Navigate to="/stretch" replace />;
  if (!ctx) return <Loading />;
  return <Editor key={param} ctx={ctx} region={Number(param)} />;
}

const copyRows = (rows: RoutineRow[]) => rows.map((r) => ({ ...r, sides: [...r.sides] }));

function Editor({ ctx, region }: { ctx: StretchContext; region: number }) {
  const navigate = useNavigate();
  const searchId = useId();
  const today = todayISO();

  // The draft starts from what the user would see today: their edit, or the suggestion.
  const [initial] = useState(() => buildPlan(ctx, region, today));
  const [rows, setRows] = useState<RoutineRow[]>(() => copyRows(initial.rows));
  const [editing, setEditing] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [discardOpen, setDiscardOpen] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const exercises = useMemo(() => lookupFrom(ctx.custom), [ctx.custom]);
  const library = useMemo(() => libraryItems(ctx.custom), [ctx.custom]);
  const shown = useMemo(() => searchLibrary(library, query), [library, query]);

  const dirty = JSON.stringify(rows) !== JSON.stringify(initial.rows);
  const suggested = useMemo(
    () => suggestedRows(ctx, region, today),
    [ctx, region, today],
  );
  const matchesSuggested = JSON.stringify(rows) === JSON.stringify(suggested);
  const total = totalSeconds(rows, ctx.settings.stretchWarmupSec);
  const atCap = rows.length >= MAX_ROWS;
  const nameOf = (id: string) => exercises[id]?.name ?? id;

  const update = (index: number, patch: Partial<RoutineRow>) =>
    setRows((rs) => rs.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  function move(index: number, by: -1 | 1) {
    setRows((rs) => {
      const to = index + by;
      if (to < 0 || to >= rs.length) return rs;
      const next = [...rs];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });
  }

  function add(id: string) {
    const ex = exercises[id];
    if (!ex || rows.length >= MAX_ROWS) return;
    setRows((rs) => [
      ...rs,
      { id, secs: ex.secs, rest: 0, rounds: 2, sides: [...ex.sides] },
    ]);
    setAdding(false);
    setQuery('');
  }

  async function save() {
    if (rows.length === 0) {
      setProblem('Add at least one stretch before saving.');
      return;
    }
    setBusy(true);
    setProblem('');
    try {
      // A routine that matches the suggestion is not an edit. Keeping it as one would freeze
      // it, so later band changes would show a new band with the old stretches.
      if (matchesSuggested) await resetRoutine(region);
      else await saveManualRoutine(region, rows);
      navigate('/stretch', { state: { region } });
    } catch (e) {
      // Row limits are checked on save. Say what to look at, not the raw check message.
      setProblem(
        e instanceof Error && e.name === 'ZodError'
          ? 'Could not save. Check the hold times, rounds and sides.'
          : e instanceof Error
            ? e.message
            : 'Could not save this routine.',
      );
      setBusy(false);
    }
  }

  function leave() {
    navigate('/stretch', { state: { region } });
  }

  const editingRow = editing !== null ? rows[editing] : undefined;
  const key = editingRow ? sideKey(editingRow.sides) : 'both';
  const sideOptions: { value: SideChoice['key'] | 'other'; label: string }[] = [
    ...SIDE_CHOICES.map((c) => ({ value: c.key, label: c.label })),
    ...(key === 'other' && editingRow
      ? [{ value: 'other' as const, label: editingRow.sides.join(' / ') }]
      : []),
  ];

  return (
    <div className={layout.page}>
      <div>
        <h1>Edit routine</h1>
        <p>
          {initial.title} · about {Math.max(1, Math.round(total / 60))} min with warm-up
        </p>
      </div>

      {isLongSession(total) ? (
        <p className={layout.hint}>This routine is longer than 20 minutes.</p>
      ) : null}

      <Section>
        {rows.length === 0 ? (
          <p>No stretches yet. Add one from the library.</p>
        ) : (
          <ol className={styles.rows} aria-label="Routine rows">
            {rows.map((row, i) => (
              <li key={`${row.id}-${i}`} className={styles.row}>
                <div className={styles.info}>
                  <span className={styles.name}>{nameOf(row.id)}</span>
                  <span className={styles.meta}>
                    {`${row.secs} s · ${row.rounds} ${row.rounds === 1 ? 'round' : 'rounds'} · ${row.sides.join(' / ')}`}
                  </span>
                </div>
                <div className={styles.tools}>
                  <button
                    type="button"
                    aria-label={`Move ${nameOf(row.id)} up`}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${nameOf(row.id)} down`}
                    disabled={i === rows.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${nameOf(row.id)}`}
                    onClick={() => setEditing(i)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${nameOf(row.id)}`}
                    onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
        <Button variant="secondary" disabled={atCap} onClick={() => setAdding(true)}>
          Add a stretch
        </Button>
        {atCap ? (
          <p className={layout.hint}>A routine can have up to {MAX_ROWS} stretches.</p>
        ) : null}
        <Button
          variant="secondary"
          onClick={() => setRows(copyRows(suggestedRows(ctx, region, today)))}
        >
          Restore suggested routine
        </Button>
        <p className={layout.hint}>
          Restoring changes the list above. Nothing is saved until you tap Save.
        </p>
      </Section>

      {problem ? (
        <p className={layout.error} role="alert">
          {problem}
        </p>
      ) : null}

      <div className={styles.footer}>
        <Button
          variant="secondary"
          onClick={() => (dirty ? setDiscardOpen(true) : leave())}
        >
          Discard
        </Button>
        <Button
          disabled={busy || rows.length === 0 || !dirty}
          onClick={() => void save()}
        >
          Save routine
        </Button>
      </div>

      <Sheet
        open={editingRow !== undefined}
        title={editingRow ? `Edit ${nameOf(editingRow.id)}` : 'Edit'}
        onClose={() => setEditing(null)}
      >
        {editingRow && editing !== null ? (
          <>
            <Field label="Hold time">
              <Stepper
                label="hold time"
                value={editingRow.secs}
                min={5}
                max={600}
                step={5}
                format={(v) => `${v} s`}
                onChange={(secs) => update(editing, { secs })}
              />
            </Field>
            <Field label="Rounds">
              <Stepper
                label="rounds"
                value={editingRow.rounds}
                min={1}
                max={10}
                onChange={(rounds) => update(editing, { rounds })}
              />
            </Field>
            <Field label="Sides">
              <ChoiceChips
                label="Sides"
                value={key}
                options={sideOptions}
                onChange={(choice) => {
                  if (choice !== 'other') update(editing, { sides: sidesFor(choice) });
                }}
              />
            </Field>
            <Button onClick={() => setEditing(null)}>Done</Button>
          </>
        ) : null}
      </Sheet>

      <Sheet open={adding} title="Add a stretch" onClose={() => setAdding(false)}>
        <label htmlFor={searchId} className={layout.fieldLabel}>
          Search stretches
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          autoComplete="off"
          data-autofocus
          className={styles.search}
          onChange={(e) => setQuery(e.target.value)}
        />
        {shown.length === 0 ? (
          <p role="status">No stretches match that search.</p>
        ) : (
          <ul className={layout.list} aria-label="Library">
            {shown.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={styles.pick}
                  aria-label={`Add ${item.name}`}
                  onClick={() => add(item.id)}
                >
                  <span className={styles.name}>{item.name}</span>
                  <span className={styles.meta}>{item.target}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Button variant="secondary" onClick={() => setAdding(false)}>
          Cancel
        </Button>
      </Sheet>

      <Sheet
        open={discardOpen}
        title="Discard your changes?"
        onClose={() => setDiscardOpen(false)}
      >
        <p>Your edits to this routine are not saved.</p>
        <div className={layout.actions}>
          <Button variant="danger" onClick={leave}>
            Discard changes
          </Button>
          <Button variant="secondary" onClick={() => setDiscardOpen(false)}>
            Keep editing
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
