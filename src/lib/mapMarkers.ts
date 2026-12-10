import type { Cluster, Marker, Renderer } from '@googlemaps/markerclusterer';

/** Круглая метка на карте (рождение / смерть). */
export function personMapMarkerIcon(
  googleMaps: typeof google,
  color: string,
): google.maps.Symbol {
  return {
    path: googleMaps.maps.SymbolPath.CIRCLE,
    scale: 8,
    fillColor: color,
    fillOpacity: 0.85,
    strokeColor: color,
    strokeWeight: 2,
  };
}

export const BIRTH_MARKER_COLOR = '#1565c0';
export const DEATH_MARKER_COLOR = '#c62828';
export const MIXED_MARKER_COLOR = '#6a1b9a';

export type PersonMapMarkerKind = 'birth' | 'death';

export function personMapMarkerColor(kind: PersonMapMarkerKind): string {
  return kind === 'birth' ? BIRTH_MARKER_COLOR : DEATH_MARKER_COLOR;
}

const markerKinds = new WeakMap<google.maps.Marker, PersonMapMarkerKind>();

/** Запоминает тип метки, чтобы кластеризатор мог подобрать цвет скопления. */
export function rememberPersonMapMarkerKind(
  marker: google.maps.Marker,
  kind: PersonMapMarkerKind,
): void {
  markerKinds.set(marker, kind);
}

export function personMapClusterColor(counts: {
  birth: number;
  death: number;
}): string {
  if (counts.birth > 0 && counts.death > 0) {
    return MIXED_MARKER_COLOR;
  }
  return counts.death > 0 ? DEATH_MARKER_COLOR : BIRTH_MARKER_COLOR;
}

function countClusterKinds(markers: readonly Marker[]): { birth: number; death: number } {
  let birth = 0;
  let death = 0;
  for (const marker of markers) {
    const kind = markerKinds.get(marker as google.maps.Marker);
    if (kind === 'birth') {
      birth += 1;
    } else if (kind === 'death') {
      death += 1;
    }
  }
  return { birth, death };
}

function clusterIconSize(count: number): number {
  if (count >= 100) {
    return 64;
  }
  if (count >= 10) {
    return 54;
  }
  return 44;
}

function clusterIconUrl(color: string): string {
  const svg = `<svg fill="${color}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
    <circle cx="120" cy="120" opacity=".6" r="70" />
    <circle cx="120" cy="120" opacity=".3" r="90" />
    <circle cx="120" cy="120" opacity=".2" r="110" />
    <circle cx="120" cy="120" opacity=".1" r="130" />
  </svg>`;
  return `data:image/svg+xml;base64,${window.btoa(svg)}`;
}

/** Рендерер скоплений: синий — рождения, красный — смерти, фиолетовый — смешанное. */
export function personMapClusterRenderer(googleMaps: typeof google): Renderer {
  return {
    render(cluster: Cluster): Marker {
      const count = cluster.count;
      const size = clusterIconSize(count);
      const color = personMapClusterColor(countClusterKinds(cluster.markers));
      return new googleMaps.maps.Marker({
        position: cluster.position,
        icon: {
          url: clusterIconUrl(color),
          scaledSize: new googleMaps.maps.Size(size, size),
        },
        label: {
          text: String(count),
          color: '#ffffff',
          fontSize: count >= 100 ? '13px' : '12px',
          fontWeight: '600',
        },
        title: `Скопление: ${count}`,
        zIndex: 1000 + count,
      });
    },
  };
}

export function settlementPickerMarkerIcon(
  googleMaps: typeof google,
  variant: 'birth' | 'death',
): google.maps.Symbol {
  return personMapMarkerIcon(
    googleMaps,
    variant === 'birth' ? BIRTH_MARKER_COLOR : DEATH_MARKER_COLOR,
  );
}
