import { describe, expect, it } from 'vitest';
import { ALL_ON, canTurnOff, normalizeTracks, onTracks } from './tracks';

describe('tracks', () => {
  it('keeps one track on', () => {
    expect(normalizeTracks({ lift: false, stretch: false })).toEqual(ALL_ON);
    expect(normalizeTracks({ lift: true, stretch: false })).toEqual({
      lift: true,
      stretch: false,
    });
  });

  it('blocks turning off the last track', () => {
    expect(canTurnOff(ALL_ON, 'lift')).toBe(true);
    expect(canTurnOff({ lift: true, stretch: false }, 'lift')).toBe(false);
    expect(canTurnOff({ lift: false, stretch: true }, 'stretch')).toBe(false);
  });

  it('lists the tracks that are on', () => {
    expect(onTracks({ lift: true, stretch: false })).toEqual(['lift']);
    expect(onTracks(ALL_ON)).toEqual(['lift', 'stretch']);
  });
});
