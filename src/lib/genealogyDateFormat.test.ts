import { formatLifespanAgeNote } from './genealogyDateFormat';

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
