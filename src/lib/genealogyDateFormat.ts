import { ruDaysAfter, ruMonths, ruYears } from './ruPlural';

/** YYYY from full date, year-only, or YYYY-MM; otherwise null. */
export function extractGenealogyYear(value: string | null | undefined): string | null {
  if (value == null) {
    return null;
  }
  const s = value.trim();
  if (s === '') {
    return null;
  }
  const y4 = /^(\d{4})\b/.exec(s);
  if (y4) {
    return y4[1];
  }
  return null;
}

function deathYearFromChartData(data: Record<string, unknown>): string | null {
  const keys = ['deathday', 'date of death', 'death', 'date_of_death'] as const;
  for (const k of keys) {
    const y = extractGenealogyYear(data[k] as string | undefined);
    if (y) {
      return y;
    }
  }
  return null;
}

/**
 * Tree card line: years only, no day/month.
 * — both dates: "1910 - 2000"
 * — birth only: "род. 1910"
 * — death only: "ум. 2000"
 * — death date unknown and birth known: "1910 - ...."
 * — death date unknown and birth unknown: ""
 */
export function formatFamilyChartYearLine(data: Record<string, unknown>): string {
  const birth = extractGenealogyYear(data['birthday'] as string | undefined);
  if (Boolean(data['death_date_unknown'])) {
    return birth ? `${birth} - ....` : '';
  }
  const death = deathYearFromChartData(data);
  if (birth && death) {
    return `${birth} - ${death}`;
  }
  if (birth) {
    return `род. ${birth}`;
  }
  if (death) {
    return `ум. ${death}`;
  }
  return '';
}

const UNKNOWN_NAME = /^unknown$/i;

/**
 * Строка имени на карточке family-chart: пустые поля и плейсхолдеры вроде «Unknown» → «Неизвестно».
 * `chartNode` — тот же объект, что передаёт `setCardDisplay` в функции-форматтеры (`d` с полем `data`).
 */
export function formatFamilyChartPersonNameLine(chartNode: { data?: Record<string, unknown> }): string {
  const person = chartNode.data ?? {};
  const firstRaw = typeof person['first name'] === 'string' ? person['first name'].trim() : '';
  const lastRaw = typeof person['last name'] === 'string' ? person['last name'].trim() : '';

  const isBlankOrUnknown = (s: string) => s === '' || UNKNOWN_NAME.test(s);
  if (isBlankOrUnknown(firstRaw) && isBlankOrUnknown(lastRaw)) {
    return 'Неизвестно';
  }

  const first = isBlankOrUnknown(firstRaw) ? '' : firstRaw;
  const last = isBlankOrUnknown(lastRaw) ? '' : lastRaw;
  const line = [first, last].filter(Boolean).join(' ').trim();
  return line || 'Неизвестно';
}

/** Genitive month names for dates like "7 августа 1984". */
const RU_MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
] as const;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a stored date (typically `YYYY-MM-DD`) for display, e.g. "7 августа 1984".
 * Non-ISO values are returned unchanged.
 */
export function formatGenealogyDateForDisplay(value: string | null | undefined): string {
  if (value == null) {
    return '';
  }
  const s = value.trim();
  if (s === '') {
    return '';
  }
  const m = ISO_DATE.exec(s.length >= 10 ? s.slice(0, 10) : s);
  if (!m) {
    return s;
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return s;
  }
  return `${day} ${RU_MONTHS_GEN[month - 1]} ${year}`;
}

/** Для персоны: при флаге «только год» показываем четырёхзначный год, иначе полная дата. */
export function formatPersonGenealogyDate(
  iso: string | null | undefined,
  yearOnly: boolean | null | undefined,
): string {
  if (!iso) {
    return '';
  }
  if (yearOnly) {
    return extractGenealogyYear(iso) ?? formatGenealogyDateForDisplay(iso);
  }
  return formatGenealogyDateForDisplay(iso);
}

function parseIsoDateParts(
  value: string,
): { year: number; month: number; day: number } | null {
  const s = value.trim();
  const m = ISO_DATE.exec(s.length >= 10 ? s.slice(0, 10) : s);
  if (!m) {
    return null;
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return { year, month, day };
}

/** Локальная календарная дата в формате YYYY-MM-DD (для `max` у input[type=date] и сравнений). */
export function todayIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** true, если ISO-дата позже сегодняшней (по локальному календарю). */
export function isDateAfterToday(
  value: string | null | undefined,
  today: string = todayIsoDate(),
): boolean {
  if (!value) {
    return false;
  }
  const date = parseIsoDateParts(value);
  const todayParts = parseIsoDateParts(today);
  if (!date || !todayParts) {
    return false;
  }
  const dateUtc = Date.UTC(date.year, date.month - 1, date.day);
  const todayUtc = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day);
  return dateUtc > todayUtc;
}

/** true, если ISO-дата `value` строго раньше ISO-даты `other`. */
export function isDateBefore(
  value: string | null | undefined,
  other: string | null | undefined,
): boolean {
  if (!value || !other) {
    return false;
  }
  const date = parseIsoDateParts(value);
  const otherDate = parseIsoDateParts(other);
  if (!date || !otherDate) {
    return false;
  }
  return (
    Date.UTC(date.year, date.month - 1, date.day) <
    Date.UTC(otherDate.year, otherDate.month - 1, otherDate.day)
  );
}

/**
 * true, если дата/год смерти раньше даты/года рождения.
 * Если хотя бы одна из дат задана «только годом», сравниваются годы.
 */
export function isDeathDateBeforeBirth(
  birthIso: string | null | undefined,
  deathIso: string | null | undefined,
  birthYearOnly: boolean | null | undefined,
  deathYearOnly: boolean | null | undefined,
): boolean {
  if (!birthIso || !deathIso) {
    return false;
  }

  if (birthYearOnly || deathYearOnly) {
    const birthYear = extractGenealogyYear(birthIso);
    const deathYear = extractGenealogyYear(deathIso);
    if (!birthYear || !deathYear) {
      return false;
    }
    return Number(deathYear) < Number(birthYear);
  }

  const birth = parseIsoDateParts(birthIso);
  const death = parseIsoDateParts(deathIso);
  if (!birth || !death) {
    return false;
  }
  return (
    Date.UTC(death.year, death.month - 1, death.day) <
    Date.UTC(birth.year, birth.month - 1, birth.day)
  );
}

/**
 * true, если дата/год рождения ребёнка раньше даты/года рождения родителя.
 * Если хотя бы одна из дат задана «только годом», сравниваются годы.
 */
export function isBirthDateBeforeParent(
  childIso: string | null | undefined,
  parentIso: string | null | undefined,
  childYearOnly: boolean | null | undefined,
  parentYearOnly: boolean | null | undefined,
): boolean {
  if (!childIso || !parentIso) {
    return false;
  }

  if (childYearOnly || parentYearOnly) {
    const childYear = extractGenealogyYear(childIso);
    const parentYear = extractGenealogyYear(parentIso);
    if (!childYear || !parentYear) {
      return false;
    }
    return Number(childYear) < Number(parentYear);
  }

  return isDateBefore(childIso, parentIso);
}

export type RelativeBirthDateInfo = {
  first_name: string;
  last_name?: string | null;
  date_of_birth: string | null;
  birth_date_year_only?: boolean | null;
};

/** Первый родитель, родившийся позже ребёнка (противоречивая дата рождения). */
export function findParentBornAfterChild(
  childIso: string | null | undefined,
  childYearOnly: boolean | null | undefined,
  parents: readonly RelativeBirthDateInfo[],
): RelativeBirthDateInfo | null {
  return (
    parents.find((parent) =>
      isBirthDateBeforeParent(
        childIso,
        parent.date_of_birth,
        childYearOnly,
        parent.birth_date_year_only,
      ),
    ) ?? null
  );
}

/** Первый ребёнок, родившийся раньше родителя (противоречивая дата рождения). */
export function findChildBornBeforeParent(
  parentIso: string | null | undefined,
  parentYearOnly: boolean | null | undefined,
  children: readonly RelativeBirthDateInfo[],
): RelativeBirthDateInfo | null {
  return (
    children.find((child) =>
      isBirthDateBeforeParent(
        child.date_of_birth,
        parentIso,
        child.birth_date_year_only,
        parentYearOnly,
      ),
    ) ?? null
  );
}

function daysBetweenDates(
  birth: { year: number; month: number; day: number },
  death: { year: number; month: number; day: number },
): number {
  const birthUtc = Date.UTC(birth.year, birth.month - 1, birth.day);
  const deathUtc = Date.UTC(death.year, death.month - 1, death.day);
  return Math.round((deathUtc - birthUtc) / 86_400_000);
}

/**
 * Подпись возраста к дате смерти.
 * Обе даты полные — «40 лет»; младше года — «N месяцев»; младше месяца — «N дней».
 * Хотя бы одна «только год» — «ок. 40 лет».
 * Нет одной из дат или смерть раньше рождения — null.
 */
export function formatLifespanAgeNote(
  birthIso: string | null | undefined,
  deathIso: string | null | undefined,
  birthYearOnly: boolean | null | undefined,
  deathYearOnly: boolean | null | undefined,
): string | null {
  if (!birthIso || !deathIso) {
    return null;
  }

  if (birthYearOnly || deathYearOnly) {
    const birthYear = extractGenealogyYear(birthIso);
    const deathYear = extractGenealogyYear(deathIso);
    if (!birthYear || !deathYear) {
      return null;
    }
    const years = Number(deathYear) - Number(birthYear);
    if (years < 1) {
      return null;
    }
    return `ок. ${ruYears(years)}`;
  }

  const birth = parseIsoDateParts(birthIso);
  const death = parseIsoDateParts(deathIso);
  if (!birth || !death) {
    return null;
  }

  let months = (death.year - birth.year) * 12 + (death.month - birth.month);
  if (death.day < birth.day) {
    months -= 1;
  }
  if (months < 0) {
    return null;
  }
  if (months >= 12) {
    return ruYears(Math.floor(months / 12));
  }
  if (months >= 1) {
    return ruMonths(months);
  }

  const days = daysBetweenDates(birth, death);
  if (days < 0) {
    return null;
  }
  return ruDaysAfter(days);
}
