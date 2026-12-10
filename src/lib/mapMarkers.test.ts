import {
  BIRTH_MARKER_COLOR,
  DEATH_MARKER_COLOR,
  MIXED_MARKER_COLOR,
  personMapClusterColor,
} from './mapMarkers';

describe('personMapClusterColor', () => {
  it('uses the birth color for birth-only clusters', () => {
    expect(personMapClusterColor({ birth: 3, death: 0 })).toBe(BIRTH_MARKER_COLOR);
  });

  it('uses the death color for death-only clusters', () => {
    expect(personMapClusterColor({ birth: 0, death: 2 })).toBe(DEATH_MARKER_COLOR);
  });

  it('uses a distinct color when a cluster contains both kinds', () => {
    expect(personMapClusterColor({ birth: 1, death: 1 })).toBe(MIXED_MARKER_COLOR);
    expect(MIXED_MARKER_COLOR).not.toBe(BIRTH_MARKER_COLOR);
    expect(MIXED_MARKER_COLOR).not.toBe(DEATH_MARKER_COLOR);
  });
});
