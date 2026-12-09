import { useId, useState } from 'react';
import { Button } from './Button';
import { Sheet } from './Sheet';
import layout from './layout.module.css';

interface Props {
  open: boolean;
  title: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onSave: (value: number) => void;
  onClose: () => void;
}

/** A small sheet to type a number, for a value that is too far from the stepper's buttons. */
export function NumberSheet({
  open,
  title,
  value,
  min,
  max,
  unit,
  onSave,
  onClose,
}: Props) {
  // The sheet is mounted only while open, so the field starts from the current value each time.
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {open ? (
        <Entry
          value={value}
          min={min}
          max={max}
          unit={unit}
          onSave={onSave}
          onClose={onClose}
        />
      ) : null}
    </Sheet>
  );
}

function Entry({
  value,
  min,
  max,
  unit,
  onSave,
  onClose,
}: Omit<Props, 'open' | 'title'>) {
  const id = useId();
  const [text, setText] = useState(String(value));
  const [error, setError] = useState('');

  function save() {
    const n = Number(text);
    if (text.trim() === '' || !Number.isFinite(n) || n < min || n > max) {
      setError(`Enter a number from ${min} to ${max}.`);
      return;
    }
    onSave(n);
  }

  return (
    <>
      <label htmlFor={id} className={layout.fieldLabel}>
        {unit ? `Value in ${unit}` : 'Value'}
      </label>
      <input
        id={id}
        data-autofocus
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        value={text}
        aria-invalid={Boolean(error)}
        onChange={(e) => {
          setText(e.target.value);
          setError('');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
        }}
      />
      {error ? (
        <p className={layout.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={layout.actions}>
        <Button onClick={save}>Save</Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </>
  );
}
