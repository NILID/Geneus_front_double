/** Ключ координаты: маркеры с одинаковыми координатами попадают в одну группу. */
export function markerCoordinateKey(lat: number, lng: number): string {
  return `${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export type SpiderfyOffset = { x: number; y: number };

/** Радиус «паутинки» в пикселях: растёт с количеством маркеров, но не бесконечно. */
export function spiderfyRadius(count: number): number {
  return Math.min(96, Math.max(42, 24 + count * 6));
}

/** Равномерно раскладывает маркеры по кругу, начиная сверху. */
export function spiderfyOffsets(count: number, radius: number): SpiderfyOffset[] {
  if (count <= 0) {
    return [];
  }
  const startAngle = -Math.PI / 2;
  return Array.from({ length: count }, (_, index) => {
    const angle = startAngle + (2 * Math.PI * index) / count;
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
    };
  });
}

/**
 * Переводит пиксельные смещения вокруг точки в географические координаты
 * на текущем зуме. Нужно только для временных маркеров паутинки.
 */
export function spreadLatLngs(
  map: google.maps.Map,
  center: google.maps.LatLng,
  offsets: readonly SpiderfyOffset[],
): google.maps.LatLng[] | null {
  const zoom = map.getZoom();
  const projection = map.getProjection();
  if (zoom == null || !projection) {
    return null;
  }

  const scale = 2 ** zoom;
  const centerPoint = projection.fromLatLngToPoint(center);
  if (!centerPoint) {
    return null;
  }

  return offsets.map(({ x, y }) => {
    const point = new google.maps.Point(centerPoint.x + x / scale, centerPoint.y + y / scale);
    return projection.fromPointToLatLng(point) ?? center;
  });
}
