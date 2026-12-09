import { useEffect, useState } from 'react';
import layout from './layout.module.css';

/** Shown while a live read is still loading. It stays blank for 300 ms, so a quick read never flashes. */
export function Loading() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={layout.page} aria-busy="true">
      {show ? <p role="status">Loading</p> : null}
    </div>
  );
}
