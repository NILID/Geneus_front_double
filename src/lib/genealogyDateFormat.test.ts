import {
  findChildBornBeforeParent,
  findParentBornAfterChild,
  formatFamilyChartYearLine,
  formatLifespanAgeNote,
  isBirthDateBeforeParent,
  isDateAfterToday,
  isDateBefore,
  isDeathDateBeforeBirth,
  todayIsoDate,
} from './genealogyDateFormat';

describe('formatFamilyChartYearLine', () => {
  it('shows years for known dates', () => {
    expect(formatFamilyChartYearLine({ birthday: '1910-05-01', death: '2000-01-01' })).toBe(
      '1910 - 2000',
    );
    expect(formatFamilyChartYearLine({ birthday: '1910-05-01' })).toBe('род. 1910');
    expect(formatFamilyChartYearLine({ death: '2000-01-01' })).toBe('ум. 2000');
  });

  it('shows dots for an unknown death date when birth year is known', () => {
    expect(
      formatFamilyChartYearLine({ birthday: '1900-05-01', death_date_unknown: true }),
    ).toBe('1900 - ....');
  });

  it('shows nothing for an unknown death date when birth date is unknown', () => {
    expect(formatFamilyChartYearLine({ death_date_unknown: true })).toBe('');
  });
});

describe('todayIsoDate', () => {
  it('formats the local calendar date as YYYY-MM-DD', () => {
    expect(todayIsoDate(new Date(2026, 2, 10))).toBe('2026-03-10');
    expect(todayIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('isDateAfterToday', () => {
  it('is true only for dates later than today', () => {
    expect(isDateAfterToday('2026-03-20', '2026-03-10')).toBe(true);
    expect(isDateAfterToday('2026-03-10', '2026-03-10')).toBe(false);
    expect(isDateAfterToday('2026-03-09', '2026-03-10')).toBe(false);
    expect(isDateAfterToday('2027-01-01', '2026-12-31')).toBe(true);
  });

  it('returns false for empty or invalid values', () => {
    expect(isDateAfterToday('', '2026-03-10')).toBe(false);
    expect(isDateAfterToday(null, '2026-03-10')).toBe(false);
    expect(isDateAfterToday(undefined, '2026-03-10')).toBe(false);
    expect(isDateAfterToday('not-a-date', '2026-03-10')).toBe(false);
  });
});

describe('isDateBefore', () => {
  it('compares full dates', () => {
    expect(isDateBefore('2020-05-01', '2020-05-02')).toBe(true);
    expect(isDateBefore('2020-05-02', '2020-05-01')).toBe(false);
    expect(isDateBefore('2020-05-01', '2020-05-01')).toBe(false);
  });

  it('returns false for empty or invalid values', () => {
    expect(isDateBefore('', '2020-05-01')).toBe(false);
    expect(isDateBefore(null, '2020-05-01')).toBe(false);
    expect(isDateBefore('not-a-date', '2020-05-01')).toBe(false);
  });
});

describe('isBirthDateBeforeParent', () => {
  it('compares full dates', () => {
    expect(isBirthDateBeforeParent('1970-05-01', '1980-05-01', false, false)).toBe(true);
    expect(isBirthDateBeforeParent('1980-05-01', '1980-05-01', false, false)).toBe(false);
    expect(isBirthDateBeforeParent('1990-05-01', '1980-05-01', false, false)).toBe(false);
  });

  it('compares years when either date is year-only', () => {
    expect(isBirthDateBeforeParent('1979-01-01', '1980-01-01', true, true)).toBe(true);
    expect(isBirthDateBeforeParent('1980-01-01', '1980-01-01', true, true)).toBe(false);
    expect(isBirthDateBeforeParent('1979-12-31', '1980-01-01', false, true)).toBe(true);
    expect(isBirthDateBeforeParent('1980-12-31', '1980-01-01', true, false)).toBe(false);
  });

  it('returns false when a date is missing or invalid', () => {
    expect(isBirthDateBeforeParent(null, '1980-05-01', false, false)).toBe(false);
    expect(isBirthDateBeforeParent('1970-05-01', null, false, false)).toBe(false);
    expect(isBirthDateBeforeParent('not-a-date', '1980-05-01', false, false)).toBe(false);
  });
});

describe('findParentBornAfterChild', () => {
  it('returns the first parent born after the child', () => {
    const parent = {
      first_name: 'Parent',
      last_name: 'Doe',
      date_of_birth: '1980-01-01',
      birth_date_year_only: false,
    };

    expect(findParentBornAfterChild('1970-01-01', false, [parent])).toBe(parent);
    expect(findParentBornAfterChild('1990-01-01', false, [parent])).toBeNull();
    expect(findParentBornAfterChild('', false, [parent])).toBeNull();
  });

  it('ignores parents without a known birth date', () => {
    expect(
      findParentBornAfterChild('1970-01-01', false, [
        { first_name: 'Unknown', date_of_birth: null },
        {
          first_name: 'Known',
          date_of_birth: '1980-01-01',
          birth_date_year_only: false,
        },
      ])?.first_name,
    ).toBe('Known');
  });
});

describe('findChildBornBeforeParent', () => {
  it('returns the first child born before the parent', () => {
    const child = {
      first_name: 'Child',
      last_name: 'Doe',
      date_of_birth: '1970-01-01',
      birth_date_year_only: false,
    };

    expect(findChildBornBeforeParent('1980-01-01', false, [child])).toBe(child);
    expect(findChildBornBeforeParent('1960-01-01', false, [child])).toBeNull();
    expect(findChildBornBeforeParent('', false, [child])).toBeNull();
  });

  it('compares years when either date is year-only', () => {
    const child = {
      first_name: 'Child',
      date_of_birth: '1980-01-01',
      birth_date_year_only: true,
    };

    expect(findChildBornBeforeParent('1980-01-01', true, [child])).toBeNull();
    expect(findChildBornBeforeParent('1981-01-01', false, [child])).toBe(child);
  });
});

describe('isDeathDateBeforeBirth', () => {
  it('compares full dates', () => {
    expect(isDeathDateBeforeBirth('1990-05-01', '1989-05-01', false, false)).toBe(true);
    expect(isDeathDateBeforeBirth('1990-05-01', '1990-05-01', false, false)).toBe(false);
    expect(isDeathDateBeforeBirth('1990-05-01', '1990-05-02', false, false)).toBe(false);
  });

  it('compares years when either date is year-only', () => {
    expect(isDeathDateBeforeBirth('1990-01-01', '1989-01-01', true, true)).toBe(true);
    expect(isDeathDateBeforeBirth('1990-01-01', '1990-01-01', true, true)).toBe(false);
    expect(isDeathDateBeforeBirth('1990-01-01', '1989-12-31', true, false)).toBe(true);
    expect(isDeathDateBeforeBirth('1990-01-01', '1990-12-31', true, false)).toBe(false);
    expect(isDeathDateBeforeBirth('1990-12-31', '1990-01-01', false, true)).toBe(false);
  });

  it('returns false when a date is missing or invalid', () => {
    expect(isDeathDateBeforeBirth(null, '1989-05-01', false, false)).toBe(false);
    expect(isDeathDateBeforeBirth('1990-05-01', null, false, false)).toBe(false);
    expect(isDeathDateBeforeBirth('', '', false, false)).toBe(false);
    expect(isDeathDateBeforeBirth('not-a-date', '1989-05-01', false, false)).toBe(false);
  });
});

describe('formatLifespanAgeNote', () => {
  it('shows completed years when both dates are full', () => {
    expect(formatLifespanAgeNote('1944-03-01', '1984-03-01', false, false)).toBe('40 лет');
    expect(formatLifespanAgeNote('1944-03-02', '1984-03-01', false, false)).toBe('39 лет');
    expect(formatLifespanAgeNote('2000-01-01', '2001-01-01', false, false)).toBe('1 год');
    expect(formatLifespanAgeNote('2000-01-01', '2002-01-01', false, false)).toBe('2 года');
  });

  it('shows months for infants younger than one year', () => {
    expect(formatLifespanAgeNote('2000-01-01', '2000-06-15', false, false)).toBe('5 месяцев');
    expect(formatLifespanAgeNote('2000-01-15', '2000-06-10', false, false)).toBe('4 месяца');
    expect(formatLifespanAgeNote('2000-01-01', '2000-12-01', false, false)).toBe('11 месяцев');
  });

  it('shows days for infants younger than one month', () => {
    expect(formatLifespanAgeNote('2000-01-01', '2000-01-02', false, false)).toBe('1 день');
    expect(formatLifespanAgeNote('2000-01-01', '2000-01-04', false, false)).toBe('3 дня');
    expect(formatLifespanAgeNote('2000-01-01', '2000-01-20', false, false)).toBe('19 дней');
    expect(formatLifespanAgeNote('2000-01-01', '2000-01-01', false, false)).toBe('0 дней');
  });

  it('shows an approximate age when either date is year-only', () => {
    expect(formatLifespanAgeNote('1944-01-01', '1984-08-07', true, false)).toBe('ок. 40 лет');
    expect(formatLifespanAgeNote('1944-08-07', '1984-01-01', false, true)).toBe('ок. 40 лет');
    expect(formatLifespanAgeNote('1944-01-01', '1984-01-01', true, true)).toBe('ок. 40 лет');
    expect(formatLifespanAgeNote('2000-01-01', '2001-06-01', true, false)).toBe('ок. 1 год');
    expect(formatLifespanAgeNote('2000-01-01', '2000-06-01', true, false)).toBeNull();
  });

  it('omits age when a date is missing or death is before birth', () => {
    expect(formatLifespanAgeNote(null, '1984-03-01', false, false)).toBeNull();
    expect(formatLifespanAgeNote('1944-03-01', null, false, false)).toBeNull();
    expect(formatLifespanAgeNote(null, null, false, false)).toBeNull();
    expect(formatLifespanAgeNote('1984-03-01', '1944-03-01', false, false)).toBeNull();
    expect(formatLifespanAgeNote('1984-01-01', '1944-01-01', true, true)).toBeNull();
  });
});
