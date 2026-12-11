import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { chime, prepareAudio, vibrate } from '../stretch/signals';
import { useDeadlineTimer } from '../stretch/useDeadlineTimer';
import { RestDock } from './RestDock';

export interface RestHandle {
  start: (secs: number, after: string) => void;
}

/**
 * Owns the rest countdown. It ticks several times a second, so it lives apart from the set list:
 * only this small piece re-renders on a tick, not every stepper on the screen.
 */
export function RestTimer({
  ref,
  sound,
  vibration,
}: {
  ref: Ref<RestHandle>;
  sound: boolean;
  vibration: boolean;
}) {
  const [rest, setRest] = useState<{ after: string } | null>(null);
  const endHandler = useRef<() => void>(() => {});
  const timer = useDeadlineTimer(() => endHandler.current(), 0);

  useEffect(() => {
    endHandler.current = () => {
      if (sound) chime();
      if (vibration) vibrate();
    };
  });

  useImperativeHandle(
    ref,
    () => ({
      start: (secs, after) => {
        if (secs <= 0) return;
        setRest({ after });
        timer.load(secs, true);
      },
    }),
    [timer],
  );

  if (!rest) return null;
  return (
    <RestDock
      remaining={timer.remaining}
      after={rest.after}
      onAddThirty={() => {
        prepareAudio();
        timer.load(timer.remaining + 30, true);
      }}
      onSkip={() => {
        timer.load(0, false);
        setRest(null);
      }}
    />
  );
}
