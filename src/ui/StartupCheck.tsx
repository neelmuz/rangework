import { useEffect, useState } from 'react';
import { formatMarks, formatOps, getMarks } from '../lib/diag';
import { Button } from './Button';
import layout from './layout.module.css';
import styles from './StartupCheck.module.css';

interface NavigatorExtras {
  connection?: { effectiveType?: string };
  deviceMemory?: number;
}

/** Opens the database a second way, to see whether the browser itself is slow or blocked. */
function probeIndexedDb(): Promise<string> {
  return new Promise((resolve) => {
    const start = performance.now();
    const took = () => `${Math.round(performance.now() - start)} ms`;
    try {
      const req = indexedDB.open('rangework');
      let missing = false;
      // A database that does not exist yet must not be created here. Dexie creates it.
      req.onupgradeneeded = () => {
        missing = true;
        req.transaction?.abort();
      };
      req.onsuccess = () => {
        req.result.close();
        resolve(`opened in ${took()}`);
      };
      req.onerror = () =>
        resolve(missing ? `no database yet (${took()})` : `failed after ${took()}`);
      req.onblocked = () => resolve(`blocked after ${took()}`);
    } catch (e) {
      resolve(`threw ${e instanceof Error ? e.message : 'an error'}`);
    }
  });
}

/** A browser call that may never answer. After 2 s it reports no answer instead. */
function within2s<T>(p: Promise<T> | undefined): Promise<T | 'no answer'> {
  return Promise.race([
    Promise.resolve(p) as Promise<T>,
    new Promise<'no answer'>((r) => setTimeout(() => r('no answer'), 2000)),
  ]);
}

async function gather(): Promise<string[]> {
  const lines = formatMarks(getMarks());
  lines.push(`Page time now: ${Math.round(performance.now())} ms`);
  lines.push(...formatOps());
  const nav = navigator as Navigator & NavigatorExtras;
  lines.push(`Database probe: waiting`);
  try {
    const est = await within2s(navigator.storage?.estimate?.());
    if (est === 'no answer') lines.push('Storage used: no answer');
    else if (est) {
      lines.push(
        `Storage used: ${Math.round((est.usage ?? 0) / 1024)} KB of ${Math.round((est.quota ?? 0) / 1048576)} MB`,
      );
    }
    const kept = await within2s(navigator.storage?.persisted?.());
    lines.push(
      `Storage kept by browser: ${kept === undefined ? 'unknown' : kept === 'no answer' ? kept : kept ? 'yes' : 'no'}`,
    );
  } catch {
    lines.push('Storage details: unavailable');
  }
  try {
    const reg = await within2s(navigator.serviceWorker?.getRegistration?.());
    lines.push(
      `Offline worker: ${
        reg === 'no answer'
          ? reg
          : reg
            ? `${reg.active ? 'active' : 'not active'}${reg.waiting ? ', update waiting' : ''}${navigator.serviceWorker.controller ? ', in control' : ', not in control'}`
            : 'none'
      }`,
    );
  } catch {
    lines.push('Offline worker: unavailable');
  }
  lines.push(`Network type: ${nav.connection?.effectiveType ?? 'unknown'}`);
  lines.push(
    `Memory: ${nav.deviceMemory ?? 'unknown'} GB, cores: ${nav.hardwareConcurrency ?? 'unknown'}`,
  );
  lines.push(`Browser: ${navigator.userAgent}`);
  return lines;
}

/**
 * Shown when a screen has been loading for a few seconds. It lists timings and browser state,
 * so a slow start can be described with numbers.
 */
export function StartupCheck() {
  const [lines, setLines] = useState<string[]>(() => formatMarks(getMarks()));
  const [probe, setProbe] = useState('waiting');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    void gather().then((l) => live && setLines(l));
    void probeIndexedDb().then((p) => live && setProbe(p));
    return () => {
      live = false;
    };
  }, []);

  const all = lines.map((l) =>
    l.startsWith('Database probe:') ? `Database probe: ${probe}` : l,
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(all.join('\n'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={layout.page} role="status">
      <h1>Still loading</h1>
      <p>
        This is taking longer than it should. Your data is not lost. These details help
        find the cause.
      </p>
      <ul className={styles.lines}>
        {all.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      <Button full onClick={() => window.location.reload()}>
        Try again
      </Button>
      <Button full variant="secondary" onClick={() => void copy()}>
        {copied ? 'Copied' : 'Copy details'}
      </Button>
    </div>
  );
}
