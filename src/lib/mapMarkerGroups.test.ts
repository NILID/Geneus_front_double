import { markerCoordinateKey, spiderfyOffsets, spiderfyRadius } from './mapMarkerGroups';

describe('markerCoordinateKey', () => {
  it('groups equal coordinates', () => {
    expect(markerCoordinateKey(55.751574, 37.573856)).toBe(
      markerCoordinateKey(55.751574, 37.573856),
    );
  });

  it('separates different coordinates', () => {
    expect(markerCoordinateKey(55.751574, 37.573856)).not.toBe(
      markerCoordinateKey(55.751574, 37.573857),
    );
  });
});

describe('spiderfyOffsets', () => {
  it('places markers evenly around the point', () => {
    const offsets = spiderfyOffsets(4, 50);
    expect(offsets).toHaveLength(4);
    for (const offset of offsets) {
      expect(Math.hypot(offset.x, offset.y)).toBeCloseTo(50);
    }
    expect(offsets[0].x).toBeCloseTo(0);
    expect(offsets[0].y).toBeCloseTo(-50);
  });

  it('returns nothing for an empty group', () => {
    expect(spiderfyOffsets(0, 50)).toEqual([]);
  });
});

describe('spiderfyRadius', () => {
  it('grows with the number of markers and stays bounded', () => {
    expect(spiderfyRadius(2)).toBe(42);
    expect(spiderfyRadius(8)).toBe(72);
    expect(spiderfyRadius(100)).toBe(96);
  });
});
