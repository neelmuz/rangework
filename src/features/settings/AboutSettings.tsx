import pkg from '../../../package.json';
import { APP_NAME } from '../../config/app';
import { STRETCH_SOURCES } from '../../data/seed';
import { Section } from '../../ui/Section';
import { useState } from 'react';
import { formatMarks, formatOps, loadStartup } from '../../lib/diag';
import { formatSpeed, rowCounts, runSpeedCheck } from '../../data/speedCheck';
import { Button } from '../../ui/Button';
import { SettingsPage } from './Page';
import layout from '../../ui/layout.module.css';

const SAFETY_NOTES = [
  'Use mild tension and breathe normally. Stop for pain, pinching, tingling, or dizziness.',
  'No bouncing. Do not force splits.',
  'Start with easy movement. If you still feel cold, repeat it before holding stretches.',
  'Default holds are 30 seconds, twice per side. These times are app choices, not a tested training protocol.',
  'For kneeling discomfort, use the standing alternative.',
  'If you have an injury, osteoporosis, recent surgery, pregnancy-related limits, or lasting pain, ask a physiotherapist to adapt the routine.',
  'Kicking also needs strength and technical practice. Do your sport warm-up before hard kicks.',
  'Illustrations are simple position guides and show one example side.',
];

function SpeedCheck() {
  const [lines, setLines] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function run() {
    setBusy(true);
    setCopied(false);
    try {
      const speed = await runSpeedCheck();
      const counts = await rowCounts();
      setLines([
        ...formatSpeed(speed),
        ...formatOps(),
        'Rows: ' +
          Object.entries(counts)
            .filter(([, n]) => n > 0)
            .map(([k, n]) => `${k} ${n}`)
            .join(', '),
      ]);
    } catch (e) {
      setLines([
        `Speed check failed: ${e instanceof Error ? e.message : 'unknown error'}`,
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText((lines ?? []).join('\n'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Section title="Speed check">
      <p className={layout.hint}>
        Times saving and reading on this device, using a scratch database. Your data is
        not touched. Run it if the app feels slow.
      </p>
      <Button variant="secondary" full disabled={busy} onClick={() => void run()}>
        {busy ? 'Running' : 'Run speed check'}
      </Button>
      {lines ? (
        <>
          <div role="status">
            <ul className={layout.list}>
              {lines.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </div>
          <Button variant="secondary" full onClick={() => void copy()}>
            {copied ? 'Copied' : 'Copy details'}
          </Button>
        </>
      ) : null}
    </Section>
  );
}

export function AboutSettings() {
  const startup = loadStartup();
  return (
    <SettingsPage title="About">
      <Section>
        <p>
          {APP_NAME} version {pkg.version}
        </p>
        <p>
          {APP_NAME} gives general fitness guidance. It is not medical advice. It works
          offline and keeps your data on this device.
        </p>
      </Section>
      <Section title="Startup check">
        {startup ? (
          <>
            <p className={layout.hint}>
              Last start: {new Date(startup.at).toLocaleString()}. Times are milliseconds
              since the page began loading.
            </p>
            <ul className={layout.list}>
              {formatMarks(startup.marks).map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className={layout.hint}>Nothing recorded yet.</p>
        )}
      </Section>
      <SpeedCheck />
      <Section title="Safety notes">
        <ul className={layout.list}>
          {SAFETY_NOTES.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </Section>
      <Section title="Sources">
        <ul className={layout.list}>
          {Object.entries(STRETCH_SOURCES).map(([key, [title, url]]) => (
            <li key={key}>
              <a
                className={layout.textLink}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {title}
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </SettingsPage>
  );
}
