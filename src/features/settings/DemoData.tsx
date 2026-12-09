import { useState } from 'react';
import { todayISO } from '../../domain/dates';
import { Button } from '../../ui/Button';
import { Section } from '../../ui/Section';
import { Sheet } from '../../ui/Sheet';
import layout from '../../ui/layout.module.css';

/** Development builds only. It renders nothing in the production bundle. */
export function DemoData() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  if (!import.meta.env.DEV) return null;

  async function load() {
    setOpen(false);
    try {
      const { seedDemoData } = await import('../../data/demo');
      const r = await seedDemoData(todayISO());
      setStatus(`Loaded ${r.lift} lift sessions and ${r.stretch} stretch sessions.`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Could not load demo data.');
    }
  }

  return (
    <Section title="Demo data (development only)">
      <p className={layout.hint}>
        Fills the Progress charts with ten weeks of sample history. Replaces your lift,
        stretch and check-in history.
      </p>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Load demo data
      </Button>
      {status ? <p role="status">{status}</p> : null}
      <Sheet open={open} title="Load demo data?" onClose={() => setOpen(false)}>
        <p>
          This replaces your lift, stretch and check-in history. Export a backup first.
        </p>
        <div className={layout.actions}>
          <Button variant="danger" onClick={() => void load()}>
            Replace with demo data
          </Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>
    </Section>
  );
}
