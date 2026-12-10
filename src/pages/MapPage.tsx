import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import MapIcon from '@mui/icons-material/Map';
import SatelliteAltIcon from '@mui/icons-material/SatelliteAlt';
import {
  defaultOnClusterClickHandler,
  MarkerClusterer,
  type Cluster,
} from '@googlemaps/markerclusterer';
import {
  fetchPeopleMapLocations,
  personDisplayName,
  type PersonMapLocation,
} from '../api/personApi';
import { resolveRailsBlobUrl } from '../api/assetUrls';
import { getGoogleMapsApiKey, loadGoogleMaps } from '../lib/googleMapsLoader';
import { buildMapGroupInfoWindowHtml, buildMapInfoWindowHtml } from '../lib/mapInfoWindow';
import {
  markerCoordinateKey,
  spiderfyOffsets,
  spiderfyRadius,
  spreadLatLngs,
} from '../lib/mapMarkerGroups';
import {
  BIRTH_MARKER_COLOR,
  DEATH_MARKER_COLOR,
  MIXED_MARKER_COLOR,
  personMapClusterRenderer,
  personMapMarkerColor,
  personMapMarkerIcon,
  rememberPersonMapMarkerKind,
} from '../lib/mapMarkers';

const DEFAULT_CENTER = { lat: 55.751574, lng: 37.573856 };
const DEFAULT_ZOOM = 5;
const FIT_BOUNDS_PADDING = 48;
const FIT_BOUNDS_MAX_ZOOM = 14;
const SPIDERFY_MAX_MARKERS = 8;
const SPIDERFY_MIN_ZOOM = 14;

type PersonOption = { id: number; label: string };

type MapMarkerEntry = {
  marker: google.maps.Marker;
  infoWindow: google.maps.InfoWindow;
  personId: number;
  name: string;
  kind: 'birth' | 'death';
  place?: string;
  avatarUrl?: string;
  positionKey: string;
};

type SpiderfyState = {
  markers: google.maps.Marker[];
  lines: google.maps.Polyline[];
  listeners: google.maps.MapsEventListener[];
};

/** HYBRID — спутниковые снимки с подписями населённых пунктов и дорогами. */
type MapViewType = 'roadmap' | 'hybrid';

export function MapPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const markersRef = useRef<MapMarkerEntry[]>([]);
  const coordinateGroupsRef = useRef<Map<string, MapMarkerEntry[]>>(new Map());
  const entriesByMarkerRef = useRef(new WeakMap<google.maps.Marker, MapMarkerEntry>());
  const groupInfoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const spiderfyRef = useRef<SpiderfyState | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapLoadError, setMapLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState<PersonMapLocation[]>([]);
  const [loadingPeople, setLoadingPeople] = useState(true);
  const [filterIds, setFilterIds] = useState<number[]>([]);
  const [mapView, setMapView] = useState<MapViewType>('roadmap');

  const handleMapViewChange = useCallback(
    (_event: React.MouseEvent<HTMLElement>, next: MapViewType | null) => {
      if (next) {
        setMapView(next);
      }
    },
    [],
  );

  const closeInfoWindows = useCallback(() => {
    for (const entry of markersRef.current) {
      entry.infoWindow.close();
    }
    groupInfoWindowRef.current?.close();
  }, []);

  const closeSpiderfy = useCallback(() => {
    const spiderfy = spiderfyRef.current;
    if (!spiderfy) {
      return;
    }
    for (const listener of spiderfy.listeners) {
      listener.remove();
    }
    for (const marker of spiderfy.markers) {
      marker.setMap(null);
    }
    for (const line of spiderfy.lines) {
      line.setMap(null);
    }
    spiderfyRef.current = null;
    closeInfoWindows();
  }, [closeInfoWindows]);

  const showGroupList = useCallback(
    (
      group: MapMarkerEntry[],
      anchor?: google.maps.MVCObject | null,
      position?: google.maps.LatLng | null,
    ) => {
      const map = mapRef.current;
      if (!map || group.length === 0) {
        return;
      }
      closeSpiderfy();
      closeInfoWindows();
      const infoWindow = groupInfoWindowRef.current ?? new google.maps.InfoWindow();
      groupInfoWindowRef.current = infoWindow;
      infoWindow.setContent(
        buildMapGroupInfoWindowHtml(
          group.map((entry) => ({
            personId: entry.personId,
            name: entry.name,
            kind: entry.kind,
            place: entry.place,
            avatarUrl: entry.avatarUrl,
          })),
        ),
      );
      if (anchor) {
        infoWindow.open({ map, anchor });
      } else if (position) {
        infoWindow.setPosition(position);
        infoWindow.open({ map });
      }
    },
    [closeInfoWindows, closeSpiderfy],
  );

  const openSpiderfy = useCallback(
    (group: MapMarkerEntry[]) => {
      const map = mapRef.current;
      const center = group[0]?.marker.getPosition();
      if (!map || !center || group.length === 0) {
        return;
      }

      closeSpiderfy();
      closeInfoWindows();

      const offsets = spiderfyOffsets(group.length, spiderfyRadius(group.length));
      const positions = spreadLatLngs(map, center, offsets);
      if (!positions) {
        showGroupList(group, group[0].marker);
        return;
      }

      const markers: google.maps.Marker[] = [];
      const lines: google.maps.Polyline[] = [];

      group.forEach((entry, index) => {
        const position = positions[index];
        const color = personMapMarkerColor(entry.kind);
        const marker = new google.maps.Marker({
          map,
          position,
          icon: entry.marker.getIcon() ?? personMapMarkerIcon(google, color),
          title: entry.marker.getTitle() ?? entry.name,
          zIndex: 2000 + index,
        });
        marker.addListener('click', () => {
          closeInfoWindows();
          entry.infoWindow.open({ map, anchor: marker });
        });
        markers.push(marker);
        lines.push(
          new google.maps.Polyline({
            map,
            path: [center, position],
            strokeColor: color,
            strokeOpacity: 0.5,
            strokeWeight: 1.5,
            clickable: false,
            zIndex: 1500,
          }),
        );
      });

      const listeners = [
        map.addListener('click', closeSpiderfy),
        map.addListener('dragstart', closeSpiderfy),
        map.addListener('zoom_changed', closeSpiderfy),
      ];
      spiderfyRef.current = { markers, lines, listeners };
    },
    [closeInfoWindows, closeSpiderfy, showGroupList],
  );

  const handleMarkerClick = useCallback(
    (entry: MapMarkerEntry) => {
      const map = mapRef.current;
      if (!map) {
        return;
      }
      const group = coordinateGroupsRef.current.get(entry.positionKey) ?? [entry];

      closeSpiderfy();
      closeInfoWindows();

      if (group.length > SPIDERFY_MAX_MARKERS) {
        showGroupList(group, entry.marker);
        return;
      }
      if (group.length > 1) {
        openSpiderfy(group);
        return;
      }
      entry.infoWindow.open({ map, anchor: entry.marker });
    },
    [closeInfoWindows, closeSpiderfy, openSpiderfy, showGroupList],
  );

  const handleClusterClick = useCallback(
    (event: google.maps.MapMouseEvent, cluster: Cluster, map: google.maps.Map) => {
      closeSpiderfy();
      closeInfoWindows();

      const entries: MapMarkerEntry[] = [];
      for (const marker of cluster.markers) {
        const entry = entriesByMarkerRef.current.get(marker as google.maps.Marker);
        if (entry) {
          entries.push(entry);
        }
      }

      const key = entries[0]?.positionKey;
      const samePoint =
        key != null &&
        entries.length === cluster.markers.length &&
        entries.every((entry) => entry.positionKey === key);

      if (!samePoint) {
        defaultOnClusterClickHandler(event, cluster, map);
        return;
      }

      const zoom = map.getZoom() ?? 0;
      if (zoom < SPIDERFY_MIN_ZOOM) {
        map.panTo(cluster.position);
        map.setZoom(SPIDERFY_MIN_ZOOM);
        return;
      }

      const group = coordinateGroupsRef.current.get(key) ?? entries;
      if (group.length > SPIDERFY_MAX_MARKERS) {
        showGroupList(group, undefined, cluster.position);
        return;
      }
      openSpiderfy(group);
    },
    [closeInfoWindows, closeSpiderfy, openSpiderfy, showGroupList],
  );

  useEffect(() => {
    let cancelled = false;
    setLoadingPeople(true);
    fetchPeopleMapLocations()
      .then((list) => {
        if (!cancelled) {
          setPeople(list);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Не удалось загрузить места');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingPeople(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    if (!getGoogleMapsApiKey()) {
      setMapLoadError(
        'Не задан REACT_APP_GOOGLE_MAPS_API_KEY. Добавьте ключ в .env и перезапустите приложение.',
      );
      return;
    }

    let cancelled = false;
    let map: google.maps.Map | null = null;

    loadGoogleMaps()
      .then((g) => {
        if (cancelled || !containerRef.current) {
          return;
        }
        map = new g.maps.Map(containerRef.current, {
          center: DEFAULT_CENTER,
          zoom: DEFAULT_ZOOM,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        mapRef.current = map;
        clustererRef.current = new MarkerClusterer({
          map,
          renderer: personMapClusterRenderer(g),
          onClusterClick: handleClusterClick,
        });
        setMapReady(true);
        setMapLoadError(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setMapLoadError(e instanceof Error ? e.message : 'Не удалось загрузить Google Maps');
        }
      });

    return () => {
      cancelled = true;
      closeSpiderfy();
      closeInfoWindows();
      markersRef.current = [];
      coordinateGroupsRef.current = new Map();
      entriesByMarkerRef.current = new WeakMap();
      groupInfoWindowRef.current = null;
      clustererRef.current?.clearMarkers();
      clustererRef.current?.setMap(null);
      clustererRef.current = null;
      mapRef.current = null;
      setMapReady(false);
    };
  }, [closeInfoWindows, closeSpiderfy, handleClusterClick]);

  useEffect(() => {
    if (!mapReady) {
      return;
    }
    mapRef.current?.setMapTypeId(mapView);
  }, [mapReady, mapView]);

  const personOptions: PersonOption[] = useMemo(
    () =>
      people.map((p) => ({
        id: p.id,
        label: personDisplayName(p),
      })),
    [people],
  );

  const selectedOptions = useMemo(
    () => personOptions.filter((o) => filterIds.includes(o.id)),
    [personOptions, filterIds],
  );

  useEffect(() => {
    const map = mapRef.current;
    const clusterer = clustererRef.current;
    if (!mapReady || !map || !clusterer) {
      return;
    }

    closeSpiderfy();
    closeInfoWindows();
    clusterer.clearMarkers();
    markersRef.current = [];

    const coordinateGroups = new Map<string, MapMarkerEntry[]>();
    coordinateGroupsRef.current = coordinateGroups;
    const entriesByMarker = new WeakMap<google.maps.Marker, MapMarkerEntry>();
    entriesByMarkerRef.current = entriesByMarker;
    const clusterMarkers: google.maps.Marker[] = [];

    const visible = people.filter((p) => filterIds.length === 0 || filterIds.includes(p.id));
    const bounds = new google.maps.LatLngBounds();
    let hasPoint = false;

    const addMarker = (
      lat: number,
      lng: number,
      color: string,
      person: PersonMapLocation,
      kind: 'birth' | 'death',
    ) => {
      const position = { lat, lng };
      bounds.extend(position);
      hasPoint = true;
      const name = personDisplayName(person);
      const place =
        kind === 'birth' ? person.location_of_birth?.trim() : person.location_of_death?.trim();
      const caption = place ? `${name} — ${kind === 'birth' ? 'рождение' : 'смерть'} (${place})` : `${name} — ${kind === 'birth' ? 'рождение' : 'смерть'}`;
      const marker = new google.maps.Marker({
        position,
        icon: personMapMarkerIcon(google, color),
        title: caption,
      });
      rememberPersonMapMarkerKind(marker, kind);
      const avatarUrl = resolveRailsBlobUrl(
        person.avatar_thumbnail_url ?? person.avatar_url,
      );
      const infoWindow = new google.maps.InfoWindow({
        content: buildMapInfoWindowHtml({
          personId: person.id,
          name,
          kind,
          place: place || undefined,
          avatarUrl,
        }),
      });
      const positionKey = markerCoordinateKey(lat, lng);
      const entry: MapMarkerEntry = {
        marker,
        infoWindow,
        personId: person.id,
        name,
        kind,
        place: place || undefined,
        avatarUrl,
        positionKey,
      };
      marker.addListener('click', () => handleMarkerClick(entry));
      markersRef.current.push(entry);
      entriesByMarker.set(marker, entry);
      const group = coordinateGroups.get(positionKey);
      if (group) {
        group.push(entry);
      } else {
        coordinateGroups.set(positionKey, [entry]);
      }
      clusterMarkers.push(marker);
    };

    for (const p of visible) {
      if (p.birth_latitude != null && p.birth_longitude != null) {
        addMarker(p.birth_latitude, p.birth_longitude, BIRTH_MARKER_COLOR, p, 'birth');
      }
      if (p.death_latitude != null && p.death_longitude != null) {
        addMarker(p.death_latitude, p.death_longitude, DEATH_MARKER_COLOR, p, 'death');
      }
    }

    clusterer.addMarkers(clusterMarkers);

    if (!hasPoint) {
      map.setCenter(DEFAULT_CENTER);
      map.setZoom(DEFAULT_ZOOM);
      return;
    }

    const ne = bounds.getNorthEast();
    const sw = bounds.getSouthWest();
    if (ne.lat() === sw.lat() && ne.lng() === sw.lng()) {
      map.setCenter(bounds.getCenter());
      map.setZoom(10);
      return;
    }

    map.fitBounds(bounds, FIT_BOUNDS_PADDING);
    google.maps.event.addListenerOnce(map, 'idle', () => {
      const zoom = map.getZoom();
      if (zoom != null && zoom > FIT_BOUNDS_MAX_ZOOM) {
        map.setZoom(FIT_BOUNDS_MAX_ZOOM);
      }
    });
  }, [mapReady, people, filterIds, closeInfoWindows, closeSpiderfy, handleMarkerClick]);

  const displayError = mapLoadError ?? error;

  return (
    <Box
      sx={{
        width: '100%',
        height: 'calc(100dvh - 64px)',
        minHeight: 320,
        position: 'relative',
        bgcolor: 'action.hover',
      }}
    >
      <Paper
        elevation={3}
        sx={{
          position: 'absolute',
          top: 12,
          right: 12,
          zIndex: 1000,
          p: 1.5,
          maxWidth: { xs: 'calc(100% - 24px)', sm: 400 },
          borderRadius: 1,
        }}
      >
        <Autocomplete
          multiple
          disableCloseOnSelect
          options={personOptions}
          getOptionLabel={(o) => o.label}
          value={selectedOptions}
          onChange={(_, v) => setFilterIds(v.map((x) => x.id))}
          loading={loadingPeople}
          renderOption={(props, option, { selected }) => {
            const { key: _k, ...liProps } = props as React.HTMLAttributes<HTMLLIElement> & {
              key?: React.Key;
            };
            return (
              <li {...liProps} key={option.id}>
                <Checkbox size="small" sx={{ mr: 1 }} checked={selected} />
                {option.label}
              </li>
            );
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Персоны на карте"
              placeholder={loadingPeople ? 'Загрузка…' : 'Все'}
              size="small"
              helperText="Пустой список — показываются все с метками"
            />
          )}
        />
        <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <FiberManualRecordIcon sx={{ fontSize: 14, color: BIRTH_MARKER_COLOR }} aria-hidden />
            <Typography variant="caption" color="text.secondary" component="span">
              — место рождения
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <FiberManualRecordIcon sx={{ fontSize: 14, color: DEATH_MARKER_COLOR }} aria-hidden />
            <Typography variant="caption" color="text.secondary" component="span">
              — место смерти
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <FiberManualRecordIcon sx={{ fontSize: 14, color: MIXED_MARKER_COLOR }} aria-hidden />
            <Typography variant="caption" color="text.secondary" component="span">
              — смешанное скопление
            </Typography>
          </Box>
        </Box>
      </Paper>
      <Paper
        elevation={3}
        sx={{
          position: 'absolute',
          top: 12,
          left: 12,
          zIndex: 1000,
          p: 0.5,
          borderRadius: 1,
        }}
      >
        <ToggleButtonGroup
          exclusive
          size="small"
          value={mapView}
          onChange={handleMapViewChange}
          disabled={!mapReady}
          aria-label="Вид карты"
        >
          <ToggleButton value="roadmap" aria-label="Схема" sx={{ textTransform: 'none', px: 1.25 }}>
            <MapIcon fontSize="small" sx={{ mr: 0.5 }} aria-hidden />
            Схема
          </ToggleButton>
          <ToggleButton value="hybrid" aria-label="Спутник" sx={{ textTransform: 'none', px: 1.25 }}>
            <SatelliteAltIcon fontSize="small" sx={{ mr: 0.5 }} aria-hidden />
            Спутник
          </ToggleButton>
        </ToggleButtonGroup>
      </Paper>
      {loadingPeople && (
        <CircularProgress
          sx={{
            position: 'absolute',
            bottom: 24,
            left: 24,
            zIndex: 1000,
          }}
          size={28}
        />
      )}
      {displayError && (
        <Alert
          severity="error"
          sx={{ position: 'absolute', top: 8, left: 8, right: 8, zIndex: 1000 }}
        >
          {displayError}
        </Alert>
      )}
      <Box ref={containerRef} sx={{ width: '100%', height: '100%' }} />
    </Box>
  );
}
