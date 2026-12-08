import type { ReactNode } from 'react';
import styles from './layout.module.css';

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <div className={styles.fieldLabel}>{label}</div>
      {hint ? <div className={styles.hint}>{hint}</div> : null}
      {children}
    </div>
  );
}

export function Stub({ children }: { children: ReactNode }) {
  return <p className={styles.stub}>{children}</p>;
}
