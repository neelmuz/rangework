import { useEffect, useState } from 'react';
import { StartupCheck } from './StartupCheck';
import layout from './layout.module.css';

/** Shown while a live read is still loading. It stays blank for 300 ms, so a quick read never flashes. */
export const SLOW_MS = 4000;

export function Loading() {
  const [show, setShow] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setShow(true), 300);
    const b = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);
  if (slow) return <StartupCheck />;
  return (
    <div className={layout.page} aria-busy="true">
      {show ? <p role="status">Loading</p> : null}
    </div>
  );
}
