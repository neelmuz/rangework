import { useId } from 'react';
import layout from './layout.module.css';

/** A labelled search box. */
export function SearchField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={layout.fieldLabel}>
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
