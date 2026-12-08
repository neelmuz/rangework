import { render, screen } from '@testing-library/react';
import { seedStretches } from '../../data/seed';
import { PoseGuide } from './PoseGuide';
import { posePair, type Pose } from './pose';

const FALLBACK_CUE = 'Stay within a comfortable range.';
const poseKeys = [...new Set(seedStretches().map((s) => s.pose))];

function allPoints(p: Pose): [number, number][] {
  return [p.h, p.s, p.p, ...p.arms.flat(), ...p.legs.flat()];
}

describe('pose data', () => {
  it('covers 45 stretches', () => {
    expect(poseKeys).toHaveLength(45);
  });

  it.each(poseKeys)('%s has two poses, a view and a cue', (key) => {
    const pair = posePair(key);
    expect(pair.view.length).toBeGreaterThan(0);
    expect(pair.cue.length).toBeGreaterThan(0);
    // Every seed stretch has its own drawing, not the plain standing fallback.
    expect(pair.cue, key).not.toBe(FALLBACK_CUE);
  });

  it.each(poseKeys)('%s keeps every point inside the drawing area', (key) => {
    const pair = posePair(key);
    for (const pose of [pair.a, pair.b]) {
      for (const [x, y] of allPoints(pose)) {
        expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(230);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(222);
      }
      expect(pose.arms).toHaveLength(2);
      expect(pose.legs).toHaveLength(2);
    }
  });

  it('gives every pose the same limb shape: 3 points, or 4 for the wrist stretches', () => {
    for (const key of poseKeys) {
      const pair = posePair(key);
      for (const pose of [pair.a, pair.b]) {
        for (const limb of [...pose.arms, ...pose.legs]) {
          expect([3, 4]).toContain(limb.length);
        }
      }
    }
  });

  it('falls back to a standing figure for unknown and custom ids', () => {
    const stand = posePair('stand-up-straight');
    expect(posePair('custom')).toEqual(stand);
    expect(posePair('')).toEqual(stand);
    expect(stand.cue).toBe(FALLBACK_CUE);
    expect(stand.a.h).toEqual([106, 40]);
  });

  it('returns separate copies, so one use cannot change another', () => {
    const first = posePair('lunge');
    first.b.h = [0, 0];
    expect(posePair('lunge').b.h).toEqual([116, 48]);
  });

  it('spot checks a few ported poses against the legacy numbers', () => {
    expect(posePair('lunge').b.legs[0]).toEqual([
      [118, 124],
      [153, 128],
      [153, 188],
    ]);
    expect(posePair('catcow').a.spine).toBe('round');
    expect(posePair('catcow').b.spine).toBe('arch');
    expect(posePair('frog').view).toBe('Front view');
    expect(posePair('wrist').b.arms[0]).toHaveLength(4);
    expect(posePair('wrist').b.arms[0][3]).toEqual([192, 56]);
    expect(posePair('wristback').b.arms[0][3]).toEqual([192, 105]);
    expect(posePair('soleus').b.p).toEqual([114, 139]);
    expect(posePair('pancake').b.h).toEqual([110, 118]);
    expect(posePair('straddle').b.h).toEqual([110, 83]);
    expect(posePair('high_lunge').a.h).toEqual([106, 40]);
  });
});

describe('PoseGuide', () => {
  it.each(poseKeys)('draws %s with two figures and a label', (key) => {
    const { container, unmount } = render(
      <PoseGuide id={key} name="Test stretch" kind="Hold" />,
    );
    const svg = screen.getByRole('img', {
      name: 'Test stretch: setup and stretch positions',
    });
    expect(svg).toBe(container.querySelector('svg'));
    expect(svg).toHaveAttribute('viewBox', '0 0 460 245');
    // Two figures: two groups with a transform that hold the drawing.
    expect(svg.querySelectorAll('g[transform]')).toHaveLength(2);
    expect(svg.querySelectorAll('polyline').length).toBeGreaterThanOrEqual(2 * 2 * 3);
    unmount();
  });

  it('labels the second picture by kind', () => {
    const { rerender } = render(<PoseGuide id="lunge" name="x" kind="Hold" />);
    expect(screen.getByText('2 · EASE INTO HOLD')).toBeInTheDocument();
    rerender(<PoseGuide id="march" name="x" kind="Dynamic" />);
    expect(screen.getByText('2 · MOVE / RETURN')).toBeInTheDocument();
    expect(screen.getByText('1 · SET UP')).toBeInTheDocument();
  });

  it('shows the view and the form cue, and can hide them', () => {
    const { rerender } = render(<PoseGuide id="ham" name="x" kind="Hold" />);
    expect(
      screen.getByText('Support behind thigh, not on the knee.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Side view · legs offset for clarity')).toBeInTheDocument();
    rerender(<PoseGuide id="ham" name="x" kind="Hold" showCue={false} />);
    expect(
      screen.queryByText('Support behind thigh, not on the knee.'),
    ).not.toBeInTheDocument();
  });

  it('keeps markup in a name as plain text', () => {
    const name = 'Evil <img src=x onerror=alert(1)> "stretch"';
    const { container } = render(<PoseGuide id="custom" name={name} kind="Hold" />);
    const svg = screen.getByRole('img');
    expect(svg).toHaveAttribute('aria-label', `${name}: setup and stretch positions`);
    expect(container.querySelector('img')).toBeNull();
  });

  it('draws a spine curve only for the cat-cow poses', () => {
    const cat = render(<PoseGuide id="catcow" name="x" kind="Dynamic" />);
    expect(cat.container.querySelectorAll('path[stroke="#8faa8b"]')).toHaveLength(2);
    cat.unmount();
    const lunge = render(<PoseGuide id="lunge" name="x" kind="Hold" />);
    expect(lunge.container.querySelectorAll('path[stroke="#8faa8b"]')).toHaveLength(0);
  });

  it('makes no network request: no image, link or href inside the art', () => {
    const { container } = render(<PoseGuide id="lunge" name="x" kind="Hold" />);
    expect(container.querySelector('image, use, a, [href], [src]')).toBeNull();
  });
});
