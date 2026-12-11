import { API_BASE } from '../auth/authApi';
import { getStoredToken } from '../auth/storage';
import { normalizeGalleryPhoto, type GalleryPhoto } from './galleryPhotoApi';
import type { PersonFact } from './personFactsApi';

export interface PersonSummary {
  id: number;
  chart_external_id: string;
  first_name: string;
  last_name: string | null;
  date_of_birth: string | null;
  birth_date_year_only: boolean;
}

/** Партнёр в карточке персоны вместе с данными о связи (для даты бракосочетания). */
export interface PersonPartnerSummary extends PersonSummary {
  partnership_id: number;
  date_started: string | null;
  avatar_url: string | null;
  avatar_thumbnail_url?: string | null;
}

/** Элемент списка «недавно обновлённые» на главной. */
export interface PersonHomeRow {
  id: number;
  chart_external_id: string;
  first_name: string;
  last_name: string | null;
  avatar_url: string | null;
  /** Уменьшенная копия аватара (160×160). */
  avatar_thumbnail_url?: string | null;
  updated_at: string;
}

/** День рождения в окне «позавчера … +7 дней» на главной. */
export interface PersonBirthdayRow {
  id: number;
  chart_external_id: string;
  first_name: string;
  last_name: string | null;
  avatar_url: string | null;
  /** Уменьшенная копия аватара (160×160). */
  avatar_thumbnail_url?: string | null;
  days_offset: number;
  age: number;
  deceased: boolean;
  death_date_unknown: boolean;
}

export interface PersonDetail {
  id: number;
  chart_id: string | null;
  chart_external_id: string;
  first_name: string;
  last_name: string | null;
  gender: string;
  bio: string | null;
  date_of_birth: string | null;
  date_of_death: string | null;
  birth_date_year_only: boolean;
  death_date_year_only: boolean;
  death_date_unknown: boolean;
  location_of_birth: string | null;
  location_of_death: string | null;
  birth_latitude: number | null;
  birth_longitude: number | null;
  death_latitude: number | null;
  death_longitude: number | null;
  avatar_url: string | null;
  /** Уменьшенная копия аватара (160×160). */
  avatar_thumbnail_url?: string | null;
  parents: PersonSummary[];
  partners: PersonPartnerSummary[];
  children: PersonSummary[];
  tagged_gallery_photos: GalleryPhoto[];
  /** До трёх самых новых фактов (полный список — отдельный запрос / страница). */
  recent_person_facts: PersonFact[];
}

/** Данные для карты «Места» (метки рождения и смерти). */
export interface PersonMapLocation {
  id: number;
  chart_external_id: string;
  first_name: string;
  last_name: string | null;
  avatar_url: string | null;
  /** Уменьшенная копия аватара (160×160). */
  avatar_thumbnail_url?: string | null;
  location_of_birth: string | null;
  location_of_death: string | null;
  birth_latitude: number | null;
  birth_longitude: number | null;
  death_latitude: number | null;
  death_longitude: number | null;
}

function parseCoord(v: unknown): number | null {
  if (v == null) {
    return null;
  }
  if (typeof v === 'number' && !Number.isNaN(v)) {
    return v;
  }
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

function normalizePersonSummary(raw: PersonSummary): PersonSummary {
  return {
    ...raw,
    date_of_birth: raw.date_of_birth ?? null,
    birth_date_year_only: Boolean(raw.birth_date_year_only),
  };
}

function normalizePersonDetail(raw: PersonDetail): PersonDetail {
  return {
    ...raw,
    birth_date_year_only: Boolean(raw.birth_date_year_only),
    death_date_year_only: Boolean(raw.death_date_year_only),
    death_date_unknown: Boolean(raw.death_date_unknown),
    birth_latitude: parseCoord(raw.birth_latitude as unknown),
    birth_longitude: parseCoord(raw.birth_longitude as unknown),
    death_latitude: parseCoord(raw.death_latitude as unknown),
    death_longitude: parseCoord(raw.death_longitude as unknown),
    parents: Array.isArray(raw.parents) ? raw.parents.map(normalizePersonSummary) : [],
    partners: Array.isArray(raw.partners)
      ? raw.partners.map((p) => ({
          ...normalizePersonSummary(p),
          partnership_id: Number(p.partnership_id),
          date_started: p.date_started ?? null,
          date_of_birth: p.date_of_birth ?? null,
          avatar_url: p.avatar_url ?? null,
          avatar_thumbnail_url: p.avatar_thumbnail_url ?? null,
        }))
      : [],
    children: Array.isArray(raw.children) ? raw.children.map(normalizePersonSummary) : [],
    tagged_gallery_photos: Array.isArray(raw.tagged_gallery_photos)
      ? raw.tagged_gallery_photos.map((gp) => normalizeGalleryPhoto(gp as GalleryPhoto))
      : [],
    recent_person_facts: Array.isArray(raw.recent_person_facts) ? raw.recent_person_facts : [],
  };
}

function authHeaders(): Headers {
  const h = new Headers();
  h.set('Accept', 'application/json');
  const t = getStoredToken();
  if (t) {
    h.set('Authorization', `Bearer ${t}`);
  }
  return h;
}

/** Safari may cache JSON that holds expiring Active Storage signed URLs. */
const NO_STORE: Pick<RequestInit, 'cache'> = { cache: 'no-store' };

/** Склеивает имя и фамилию для заголовков и списков. */
export function personDisplayName(p: {
  first_name: string;
  last_name: string | null | undefined;
}): string {
  const parts = [p.first_name?.trim(), p.last_name?.trim()].filter(
    (s): s is string => Boolean(s),
  );
  return parts.join(' ');
}

export async function fetchPerson(id: string): Promise<PersonDetail> {
  const res = await fetch(
    `${API_BASE}/api/v1/people/${encodeURIComponent(id)}`,
    { ...NO_STORE, headers: authHeaders() },
  );
  if (res.status === 404) {
    throw new Error('Персона не найдена');
  }
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body: unknown = await res.json();
      if (body && typeof body === 'object' && typeof (body as { error?: string }).error === 'string') {
        msg = (body as { error: string }).error;
      }
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  const json: unknown = await res.json();
  const o = json as { person?: PersonDetail };
  if (!o.person) {
    throw new Error('Не удалось получить персон');
  }
  return normalizePersonDetail(o.person);
}

export async function fetchRecentPeople(): Promise<PersonHomeRow[]> {
  const res = await fetch(`${API_BASE}/api/v1/people/recent`, {
    ...NO_STORE,
    headers: authHeaders(),
  });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body: unknown = await res.json();
      if (body && typeof body === 'object' && typeof (body as { error?: string }).error === 'string') {
        msg = (body as { error: string }).error;
      }
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  const json: unknown = await res.json();
  const o = json as { people?: PersonHomeRow[] };
  if (!Array.isArray(o.people)) {
    throw new Error('Некорректный ответ сервера');
  }
  return o.people;
}

export async function fetchUpcomingBirthdays(): Promise<PersonBirthdayRow[]> {
  const res = await fetch(`${API_BASE}/api/v1/people/upcoming_birthdays`, {
    ...NO_STORE,
    headers: authHeaders(),
  });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body: unknown = await res.json();
      if (body && typeof body === 'object' && typeof (body as { error?: string }).error === 'string') {
        msg = (body as { error: string }).error;
      }
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  const json: unknown = await res.json();
  const o = json as { birthdays?: PersonBirthdayRow[] };
  if (!Array.isArray(o.birthdays)) {
    throw new Error('Некорректный ответ сервера');
  }
  return o.birthdays.map((row) => ({
    ...row,
    deceased: Boolean(row.deceased),
    death_date_unknown: Boolean(row.death_date_unknown),
    days_offset: Number(row.days_offset),
    age: Number(row.age),
  }));
}

export async function fetchPeopleMapLocations(): Promise<PersonMapLocation[]> {
  const res = await fetch(`${API_BASE}/api/v1/people/map_locations`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body: unknown = await res.json();
      if (body && typeof body === 'object' && typeof (body as { error?: string }).error === 'string') {
        msg = (body as { error: string }).error;
      }
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  const json: unknown = await res.json();
  const o = json as { people?: PersonMapLocation[] };
  const list = Array.isArray(o.people) ? o.people : [];
  return list.map((row) => ({
    ...row,
    birth_latitude: parseCoord(row.birth_latitude as unknown),
    birth_longitude: parseCoord(row.birth_longitude as unknown),
    death_latitude: parseCoord(row.death_latitude as unknown),
    death_longitude: parseCoord(row.death_longitude as unknown),
  }));
}

export interface PersonUpdateInput {
  first_name: string;
  last_name: string | null;
  gender: string;
  bio: string | null;
  date_of_birth: string | null;
  date_of_death: string | null;
  birth_date_year_only: boolean;
  death_date_year_only: boolean;
  death_date_unknown: boolean;
  location_of_birth: string | null;
  location_of_death: string | null;
  birth_latitude: number | null;
  birth_longitude: number | null;
  death_latitude: number | null;
  death_longitude: number | null;
  /** Даты бракосочетания по существующим связям (partnership id). */
  partnerships?: { id: number; date_started: string | null }[];
  /** If set, request is sent as multipart/form-data with the file. */
  avatar?: File | null;
  /** When true, removes the existing avatar on save. */
  remove_avatar?: boolean;
}

function trimToNull(s: string | null | undefined): string | null {
  if (s == null) {
    return null;
  }
  const t = s.trim();
  return t === '' ? null : t;
}

function dateInputToApi(isoOrEmpty: string | null | undefined): string | null {
  const t = trimToNull(isoOrEmpty ?? null);
  if (t == null) {
    return null;
  }
  return t.length >= 10 ? t.slice(0, 10) : t;
}

function appendCoord(fd: FormData, key: string, value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) {
    fd.append(`person[${key}]`, '');
  } else {
    fd.append(`person[${key}]`, String(value));
  }
}

function appendPersonFormData(fd: FormData, input: PersonUpdateInput) {
  const p = (key: string, value: string) => {
    fd.append(`person[${key}]`, value);
  };
  p('first_name', input.first_name.trim());
  p('last_name', trimToNull(input.last_name) ?? '');
  p('gender', input.gender);
  p('bio', trimToNull(input.bio) ?? '');
  p('date_of_birth', dateInputToApi(input.date_of_birth) ?? '');
  p('date_of_death', dateInputToApi(input.date_of_death) ?? '');
  p('birth_date_year_only', input.birth_date_year_only ? '1' : '0');
  p('death_date_year_only', input.death_date_year_only ? '1' : '0');
  p('death_date_unknown', input.death_date_unknown ? '1' : '0');
  p('location_of_birth', trimToNull(input.location_of_birth) ?? '');
  p('location_of_death', trimToNull(input.location_of_death) ?? '');
  appendCoord(fd, 'birth_latitude', input.birth_latitude);
  appendCoord(fd, 'birth_longitude', input.birth_longitude);
  appendCoord(fd, 'death_latitude', input.death_latitude);
  appendCoord(fd, 'death_longitude', input.death_longitude);
  // Empty brackets are required for multipart: indexed keys like [0] are
  // parsed by Rack as a hash with numeric keys, not as an array.
  (input.partnerships ?? []).forEach((partnership) => {
    fd.append('person[partnerships_attributes][][id]', String(partnership.id));
    fd.append(
      'person[partnerships_attributes][][date_started]',
      dateInputToApi(partnership.date_started) ?? '',
    );
  });
}

export async function updatePerson(
  id: string,
  input: PersonUpdateInput,
): Promise<PersonDetail> {
  const hasAvatar = input.avatar instanceof File;
  const removeAvatar = Boolean(input.remove_avatar);
  const useMultipart = hasAvatar || removeAvatar;
  const res = await fetch(
    `${API_BASE}/api/v1/people/${encodeURIComponent(id)}`,
    useMultipart
      ? (() => {
          const fd = new FormData();
          appendPersonFormData(fd, input);
          if (hasAvatar) {
            fd.append('person[avatar]', input.avatar!);
          }
          if (removeAvatar) {
            fd.append('person[remove_avatar]', '1');
          }
          const h = authHeaders();
          return {
            ...NO_STORE,
            method: 'PATCH' as const,
            headers: h,
            body: fd,
          };
        })()
      : {
          ...NO_STORE,
          method: 'PATCH' as const,
          headers: (() => {
            const h = authHeaders();
            h.set('Content-Type', 'application/json');
            return h;
          })(),
          body: JSON.stringify({
            person: {
              first_name: input.first_name.trim(),
              last_name: trimToNull(input.last_name),
              gender: input.gender,
              bio: trimToNull(input.bio),
              date_of_birth: dateInputToApi(input.date_of_birth),
              date_of_death: dateInputToApi(input.date_of_death),
              birth_date_year_only: input.birth_date_year_only,
              death_date_year_only: input.death_date_year_only,
              death_date_unknown: input.death_date_unknown,
              location_of_birth: trimToNull(input.location_of_birth),
              location_of_death: trimToNull(input.location_of_death),
              birth_latitude: input.birth_latitude,
              birth_longitude: input.birth_longitude,
              death_latitude: input.death_latitude,
              death_longitude: input.death_longitude,
              ...(input.partnerships && input.partnerships.length > 0
                ? {
                    partnerships_attributes: input.partnerships.map((partnership) => ({
                      id: partnership.id,
                      date_started: dateInputToApi(partnership.date_started),
                    })),
                  }
                : {}),
              ...(removeAvatar ? { remove_avatar: true } : {}),
            },
          }),
        },
  );
  if (res.status === 404) {
    throw new Error('Персона не найдена');
  }
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body: unknown = await res.json();
      if (body && typeof body === 'object' && 'errors' in body) {
        const errs = (body as { errors?: unknown }).errors;
        if (Array.isArray(errs) && errs.length > 0) {
          msg = errs.map(String).join(' ');
        }
      } else if (
        body &&
        typeof body === 'object' &&
        typeof (body as { error?: string }).error === 'string'
      ) {
        msg = (body as { error: string }).error;
      }
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  const json: unknown = await res.json();
  const o = json as { person?: PersonDetail };
  if (!o.person) {
    throw new Error('Не удалось обновить персону');
  }
  const p = normalizePersonDetail(o.person);
  return {
    ...p,
    tagged_gallery_photos: Array.isArray(p.tagged_gallery_photos) ? p.tagged_gallery_photos : [],
  };
}
