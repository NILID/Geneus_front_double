import { familyChartGenderColor } from './genderColors';

describe('familyChartGenderColor', () => {
  it('uses the female card color from the tree for F', () => {
    expect(familyChartGenderColor('F')).toBe('var(--female-color, rgb(196, 138, 146))');
  });

  it('uses the male card color from the tree for M', () => {
    expect(familyChartGenderColor('M')).toBe('var(--male-color, rgb(120, 159, 172))');
  });

  it('returns undefined when gender is unknown', () => {
    expect(familyChartGenderColor(undefined)).toBeUndefined();
  });
});
