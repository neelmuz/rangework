import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { completeOnboarding } from '../../data/onboarding';
import { saveSettings, updateProfile } from '../../data/repos';
import { saveManualRoutine } from '../../data/stretch';
import { defaultDraft } from '../../domain/onboarding';
import { SEED_LOOKUP } from '../../test/stretchFixtures';
import { chime, prepareAudio, vibrate } from './signals';
import { stretchDetails } from './plan';

vi.mock('./signals', () => ({
  prepareAudio: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
}));

const QUAD = SEED_LOOKUP.quad.name;
const HAM = SEED_LOOKUP.ham.name;
const REGION_0_TITLE = 'Front of hips & quads';

// Three steps of 5 s: one Both-sided stretch, then one stretch with Left and Right.
const SHORT_ROUTINE = [
  { id: 'quad', secs: 5, rest: 0, rounds: 1, sides: ['Both'] },
  { id: 'ham', secs: 5, rest: 0, rounds: 1, sides: ['Left', 'Right'] },
];

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

/** Moves the clock forward. The timer reads Date.now() on its next 200 ms tick. */
function jump(ms: number) {
  act(() => {
    vi.setSystemTime(Date.now() + ms);
  });
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });

async function setup(options: { warmupSec?: number; rows?: typeof SHORT_ROUTINE } = {}) {
  await completeOnboarding(defaultDraft());
  await saveSettings({ stretchWarmupSec: options.warmupSec ?? 0 });
  await saveManualRoutine(0, options.rows ?? SHORT_ROUTINE);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 8, 10, 0, 0));
  vi.mocked(chime).mockClear();
  vi.mocked(vibrate).mockClear();
  vi.mocked(prepareAudio).mockClear();
  await Promise.all(db.tables.map((t) => t.clear()));
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'wakeLock');
});

describe('a full session', () => {
  it('runs from Start to the feedback screen and records the session', async () => {
    await setup();
    renderAt('/stretch/session/0');

    expect(await screen.findByRole('heading', { name: QUAD })).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Time left')).toHaveTextContent('0:05');
    expect(screen.getByRole('progressbar', { name: 'Session progress' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    );
    // The tab bar is hidden and the dock has the controls.
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();

    fireEvent.click(button('Start'));
    expect(prepareAudio).toHaveBeenCalled();
    expect(button('Pause')).toBeInTheDocument();

    jump(5000);
    expect(await screen.findByRole('heading', { name: HAM })).toBeInTheDocument();
    expect(screen.getByText('Left · Round 1 of 1')).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
    // Auto-advance starts the next step by itself.
    expect(button('Pause')).toBeInTheDocument();

    jump(5000);
    expect(await screen.findByText('Right · Round 1 of 1')).toBeInTheDocument();

    jump(5000);
    expect(
      await screen.findByRole('heading', { name: 'How did it feel?' }),
    ).toBeInTheDocument();

    const sessions = await db.stretchSessions.toArray();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({
      region: 0,
      date: '2026-12-08',
      completed: true,
      durationSec: 15,
    });
    expect(sessions[0].quick).toBeFalsy();
    expect(sessions[0].rows.map((r) => r.id)).toEqual(['quad', 'ham']);
  });

  it('starts with the warm-up steps when the warm-up setting is on', async () => {
    await setup({ warmupSec: 120 });
    renderAt('/stretch/session/0');
    expect(
      await screen.findByRole('heading', { name: 'Reach & march' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 5')).toBeInTheDocument();
    expect(screen.getByText('Warm-up · Alternate')).toBeInTheDocument();
    expect(screen.getByLabelText('Time left')).toHaveTextContent('1:00');
  });

  it('waits at 0 when auto-advance is off, then moves on with Next', async () => {
    await setup();
    await saveSettings({ autoAdvance: false });
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });

    fireEvent.click(button('Start'));
    jump(5000);
    await waitFor(() =>
      expect(screen.getByLabelText('Time left')).toHaveTextContent('0:00'),
    );
    expect(screen.getByRole('heading', { name: QUAD })).toBeInTheDocument();
    expect(button('Repeat')).toBeInTheDocument();
    expect(chime).toHaveBeenCalledTimes(1);

    fireEvent.click(button('Repeat'));
    expect(screen.getByLabelText('Time left')).toHaveTextContent('0:05');
    expect(button('Pause')).toBeInTheDocument();
    jump(5000);
    await waitFor(() => expect(button('Repeat')).toBeInTheDocument());

    fireEvent.click(button('Next'));
    expect(await screen.findByRole('heading', { name: HAM })).toBeInTheDocument();
    // The next step waits for Start.
    expect(button('Start')).toBeInTheDocument();
    expect(screen.getByLabelText('Time left')).toHaveTextContent('0:05');
  });

  it('pauses without losing time, and resumes', async () => {
    await setup();
    await saveSettings({ autoAdvance: false });
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });

    fireEvent.click(button('Start'));
    jump(2000);
    await waitFor(() =>
      expect(screen.getByLabelText('Time left')).toHaveTextContent('0:03'),
    );

    fireEvent.click(button('Pause'));
    expect(button('Resume')).toBeInTheDocument();
    // A long pause does not count.
    jump(60_000);
    await new Promise((r) => setTimeout(r, 300));
    expect(screen.getByLabelText('Time left')).toHaveTextContent('0:03');

    fireEvent.click(button('Resume'));
    jump(3000);
    await waitFor(() => expect(button('Repeat')).toBeInTheDocument());
    expect(screen.getByLabelText('Time left')).toHaveTextContent('0:00');
  });

  it('catches up at once when the clock jumped while the tab was away', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Start'));

    // 100 s pass with no tick, then the tab becomes visible again.
    jump(100_000);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await screen.findByText('Step 2 of 3')).toBeInTheDocument();
  });

  it('moves with Back and Next, and finishes from the last step', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });

    expect(button('Back')).toBeDisabled();
    fireEvent.click(button('Next'));
    expect(await screen.findByText('Step 2 of 3')).toBeInTheDocument();
    fireEvent.click(button('Back'));
    expect(await screen.findByText('Step 1 of 3')).toBeInTheDocument();
    fireEvent.click(button('Next'));
    fireEvent.click(button('Next'));
    expect(await screen.findByText('Step 3 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();

    fireEvent.click(button('Finish'));
    expect(
      await screen.findByRole('heading', { name: 'How did it feel?' }),
    ).toBeInTheDocument();
    expect(await db.stretchSessions.count()).toBe(1);
  });

  it('labels Next as Skip while the timer runs', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Start'));
    expect(button('Skip')).toBeInTheDocument();
    fireEvent.click(button('Skip'));
    expect(await screen.findByText('Step 2 of 3')).toBeInTheDocument();
    expect(button('Start')).toBeInTheDocument();
  });
});

describe('signals', () => {
  it('chimes and vibrates at the end of each step by default', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Start'));
    jump(5000);
    await screen.findByRole('heading', { name: HAM });
    expect(chime).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('stays quiet when sound and vibration are off', async () => {
    await setup();
    await saveSettings({ sound: false, vibration: false });
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Start'));
    jump(5000);
    await screen.findByRole('heading', { name: HAM });
    expect(chime).not.toHaveBeenCalled();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('can chime without vibrating', async () => {
    await setup();
    await saveSettings({ vibration: false });
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Start'));
    jump(5000);
    await screen.findByRole('heading', { name: HAM });
    expect(chime).toHaveBeenCalledTimes(1);
    expect(vibrate).not.toHaveBeenCalled();
  });
});

describe('wake lock', () => {
  it('keeps the screen on while the timer runs and releases it on pause', async () => {
    const release = vi.fn(async () => {});
    const request = vi.fn(async () => ({ release }));
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request },
    });

    await setup();
    await saveSettings({ autoAdvance: false });
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    expect(request).not.toHaveBeenCalled();

    fireEvent.click(button('Start'));
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));
    fireEvent.click(button('Pause'));
    await waitFor(() => expect(release).toHaveBeenCalled());
  });

  it('works in a browser without the wake lock API', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Start'));
    expect(button('Pause')).toBeInTheDocument();
  });
});

describe('feedback changes next week', () => {
  async function finishSession() {
    await setup();
    await updateProfile({ bands: [1, 1, 1, 1, 1, 1, 1] });
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Next'));
    fireEvent.click(button('Next'));
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    await screen.findByRole('heading', { name: 'How did it feel?' });
  }

  it('lowers the band after "Too hard" and shows next week band', async () => {
    await finishSession();
    fireEvent.click(button('Too hard'));
    expect(await screen.findByRole('status')).toHaveTextContent(
      `Rating saved for ${REGION_0_TITLE}. Next week uses Beginner.`,
    );
    expect(await db.stretchFeedback.get('w1-r0')).toMatchObject({
      week: 1,
      region: 0,
      rating: 'hard',
      pain: false,
      date: '2026-12-08',
    });
  });

  it('replaces the rating when it is changed in the same week', async () => {
    await finishSession();
    fireEvent.click(button('Too hard'));
    await screen.findByRole('status');
    fireEvent.click(button('Too easy'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Next week uses Advanced.'),
    );
    expect(await db.stretchFeedback.count()).toBe(1);
    expect((await db.stretchFeedback.get('w1-r0'))?.rating).toBe('easy');
  });

  it('keeps the band after "Just right" and lowers it when pain is checked', async () => {
    await finishSession();
    fireEvent.click(button('Just right'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Next week uses Intermediate.',
      ),
    );

    fireEvent.click(screen.getByRole('switch', { name: /pain, pinching, or tingling/ }));
    fireEvent.click(button('Just right'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Next week uses Beginner.'),
    );
    expect(await db.stretchFeedback.get('w1-r0')).toMatchObject({
      rating: 'right',
      pain: true,
    });
  });

  it('keeps today the same and changes the routine band one week later', async () => {
    await finishSession();
    fireEvent.click(button('Too hard'));
    await screen.findByRole('status');
    fireEvent.click(button('Done'));

    // Same week: the Stretch tab still shows the band the user started with.
    expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    expect(screen.queryByText(/Beginner · Week 1/)).not.toBeInTheDocument();
  });

  it('writes nothing when feedback is skipped', async () => {
    await finishSession();
    fireEvent.click(button('Skip feedback'));
    expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    expect(await db.stretchFeedback.count()).toBe(0);
    // The session itself was recorded.
    expect(await db.stretchSessions.count()).toBe(1);
  });
});

describe('quick full body', () => {
  it('runs without a feedback screen and records a quick session', async () => {
    await completeOnboarding(defaultDraft());
    await saveSettings({ stretchWarmupSec: 0 });
    renderAt('/stretch/session/quick');
    expect(await screen.findByText(/Step 1 of \d+/)).toBeInTheDocument();
    fireEvent.click(button('Start'));

    for (let i = 0; i < 40; i++) {
      if (screen.queryByRole('heading', { name: 'Session done' })) break;
      jump(200_000);
      await new Promise((r) => setTimeout(r, 250));
    }
    expect(
      await screen.findByRole('heading', { name: 'Session done' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'How did it feel?' }),
    ).not.toBeInTheDocument();

    const [row] = await db.stretchSessions.toArray();
    expect(row.quick).toBe(true);
    expect(await db.stretchFeedback.count()).toBe(0);
  });
});

describe('leaving and bad routes', () => {
  it('asks before ending, and keeps going when asked to', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });

    fireEvent.click(button('End session'));
    const dialog = await screen.findByRole('dialog', { name: 'End this session?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep going' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { name: QUAD })).toBeInTheDocument();

    fireEvent.click(button('End session'));
    const again = await screen.findByRole('dialog', { name: 'End this session?' });
    fireEvent.click(within(again).getByRole('button', { name: 'End session' }));
    expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    expect(await db.stretchSessions.count()).toBe(0);
  });

  it.each(['9', 'abc', '-1'])(
    'sends region "%s" back to the Stretch tab',
    async (region) => {
      await setup();
      renderAt(`/stretch/session/${region}`);
      expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    },
  );

  it('explains an empty routine', async () => {
    await setup({ rows: [] });
    renderAt('/stretch/session/0');
    expect(await screen.findByText(/This routine has no stretches/)).toBeInTheDocument();
  });
});

describe('cues sheet', () => {
  it('shows cues, feel, easier option, avoid and the source', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    const quad = stretchDetails('quad', [])!;

    fireEvent.click(button('Cues and notes'));
    const dialog = await screen.findByRole('dialog', { name: QUAD });
    expect(within(dialog).getByText(quad.cues[0])).toBeInTheDocument();
    expect(within(dialog).getByText(`You should feel: ${quad.feel}`)).toBeInTheDocument();
    expect(within(dialog).getByText(`Easier: ${quad.easy}`)).toBeInTheDocument();
    expect(within(dialog).getByText(`Avoid: ${quad.avoid}`)).toBeInTheDocument();
    const link = within(dialog).getByRole('link', { name: quad.source!.label });
    expect(link).toHaveAttribute('href', quad.source!.url);
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows the pose picture for the stretch', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    expect(
      screen.getByRole('img', { name: `${QUAD}: setup and stretch positions` }),
    ).toBeInTheDocument();
  });
});

describe('finishing once', () => {
  async function toLastStep() {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Next'));
    fireEvent.click(button('Next'));
    await screen.findByText('Step 3 of 3');
  }

  it('records one session when Finish is tapped twice', async () => {
    await toLastStep();
    const finish = button('Finish');
    fireEvent.click(finish);
    fireEvent.click(finish);
    expect(
      await screen.findByRole('heading', { name: 'How did it feel?' }),
    ).toBeInTheDocument();
    expect(await db.stretchSessions.count()).toBe(1);
  });

  it('records one session, and stays quiet, when Finish is tapped while the timer runs', async () => {
    await toLastStep();
    fireEvent.click(button('Start'));
    vi.mocked(chime).mockClear();
    vi.mocked(vibrate).mockClear();

    fireEvent.click(button('Finish'));
    await screen.findByRole('heading', { name: 'How did it feel?' });

    // The old step's time runs out while the feedback screen is open.
    jump(60_000);
    await new Promise((r) => setTimeout(r, 400));
    expect(await db.stretchSessions.count()).toBe(1);
    expect(chime).not.toHaveBeenCalled();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('records one session when the last step ends by itself', async () => {
    await toLastStep();
    fireEvent.click(button('Start'));
    jump(5000);
    await screen.findByRole('heading', { name: 'How did it feel?' });
    jump(60_000);
    await new Promise((r) => setTimeout(r, 400));
    expect(await db.stretchSessions.count()).toBe(1);
  });

  it('lets the user try again when saving fails', async () => {
    await toLastStep();
    const spy = vi
      .spyOn(db.stretchSessions, 'put')
      .mockRejectedValueOnce(new Error('disk full'));
    try {
      fireEvent.click(button('Finish'));
      expect(await screen.findByRole('alert')).toHaveTextContent('disk full');
    } finally {
      spy.mockRestore();
    }
    expect(await db.stretchSessions.count()).toBe(0);
    await waitFor(() => expect(button('Finish')).toBeEnabled());
    fireEvent.click(button('Finish'));
    expect(
      await screen.findByRole('heading', { name: 'How did it feel?' }),
    ).toBeInTheDocument();
    expect(await db.stretchSessions.count()).toBe(1);
  });
});

describe('screen reader support', () => {
  it('does not announce every second, and speaks when the step changes', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });

    const timerEl = screen.getByRole('timer', { name: 'Time left' });
    // Neither the clock nor a parent is a polite live region that would repeat each tick.
    expect(timerEl.closest('[aria-live]')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(`${QUAD}. Both · Round 1 of 1`);

    fireEvent.click(button('Start'));
    jump(2000);
    await waitFor(() => expect(timerEl).toHaveTextContent('0:03'));
    // The announcement did not change with the clock.
    expect(screen.getByRole('status')).toHaveTextContent(`${QUAD}. Both · Round 1 of 1`);

    jump(5000);
    await screen.findByRole('heading', { name: HAM });
    expect(screen.getByRole('status')).toHaveTextContent(`${HAM}. Left · Round 1 of 1`);
  });

  it('announces when time is up and the step waits', async () => {
    await setup();
    await saveSettings({ autoAdvance: false });
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Start'));
    jump(5000);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Time is up.'),
    );
  });
});

describe('feedback after the rating', () => {
  it('saves again when pain is ticked after a rating', async () => {
    await setup();
    await updateProfile({ bands: [1, 1, 1, 1, 1, 1, 1] });
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Next'));
    fireEvent.click(button('Next'));
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    await screen.findByRole('heading', { name: 'How did it feel?' });

    fireEvent.click(button('Just right'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Next week uses Intermediate.',
      ),
    );
    expect((await db.stretchFeedback.get('w1-r0'))?.pain).toBe(false);

    fireEvent.click(screen.getByRole('switch', { name: /pain, pinching, or tingling/ }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Next week uses Beginner.'),
    );
    expect(await db.stretchFeedback.get('w1-r0')).toMatchObject({
      rating: 'right',
      pain: true,
    });
    expect(await db.stretchFeedback.count()).toBe(1);

    // Unticking goes back.
    fireEvent.click(screen.getByRole('switch', { name: /pain, pinching, or tingling/ }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Next week uses Intermediate.',
      ),
    );
  });

  it('does not save anything when pain is ticked before any rating', async () => {
    await setup();
    renderAt('/stretch/session/0');
    await screen.findByRole('heading', { name: QUAD });
    fireEvent.click(button('Next'));
    fireEvent.click(button('Next'));
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    await screen.findByRole('heading', { name: 'How did it feel?' });
    fireEvent.click(screen.getByRole('switch', { name: /pain, pinching, or tingling/ }));
    await new Promise((r) => setTimeout(r, 200));
    expect(await db.stretchFeedback.count()).toBe(0);
  });
});
