// Sounds and vibration for the end of a timer. Everything is made on the device.

type AudioCtor = typeof AudioContext;

let audio: AudioContext | null = null;

/** Call from a tap, since browsers only allow sound after a gesture. Safe to call again. */
export function prepareAudio(): void {
  if (audio) {
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
    return;
  }
  const Ctor: AudioCtor | undefined =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext);
  if (!Ctor) return;
  try {
    audio = new Ctor();
  } catch {
    audio = null;
  }
}

/** A short 660 Hz tone, as in the legacy app. */
export function chime(): void {
  if (!audio) return;
  try {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  } catch {
    // No sound is not an error.
  }
}

/** One short buzz where the browser supports it. */
export function vibrate(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(200);
  }
}
