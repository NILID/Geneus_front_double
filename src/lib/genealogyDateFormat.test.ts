import { formatLifespanAgeNote } from './genealogyDateFormat';

describe('formatLifespanAgeNote', () => {
  it('shows completed years when both dates are full', () => {
    expect(formatLifespanAgeNote('1944-03-01', '1984-03-01', false, false)).toBe('40 лет');
    expect(formatLifespanAgeNote('1944-03-02', '1984-03-01', false, false)).toBe('39 лет');
    expect(formatLifespanAgeNote('2000-01-01', '2001-01-01', false, false)).toBe('1 год');
    expect(formatLifespanAgeNote('2000-01-01', '2002-01-01', false, false)).toBe('2 года');
  });

  it('shows an approximate age when either date is year-only', () => {
    expect(formatLifespanAgeNote('1944-01-01', '1984-08-07', true, false)).toBe('ок. 40 лет');
    expect(formatLifespanAgeNote('1944-08-07', '1984-01-01', false, true)).toBe('ок. 40 лет');
    expect(formatLifespanAgeNote('1944-01-01', '1984-01-01', true, true)).toBe('ок. 40 лет');
    expect(formatLifespanAgeNote('2000-01-01', '2001-06-01', true, false)).toBe('ок. 1 год');
  });

  it('omits age when a date is missing or death is before birth', () => {
    expect(formatLifespanAgeNote(null, '1984-03-01', false, false)).toBeNull();
    expect(formatLifespanAgeNote('1944-03-01', null, false, false)).toBeNull();
    expect(formatLifespanAgeNote(null, null, false, false)).toBeNull();
    expect(formatLifespanAgeNote('1984-03-01', '1944-03-01', false, false)).toBeNull();
    expect(formatLifespanAgeNote('1984-01-01', '1944-01-01', true, true)).toBeNull();
  });
});
