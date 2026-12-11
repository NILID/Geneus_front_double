/** Пол в формате данных family-chart (`data.gender`). */
export type FamilyChartGender = 'M' | 'F';

/**
 * Цвет пола из оформления древа: family-chart задаёт `--male-color` / `--female-color`
 * на контейнере `.f3`. Fallback — те же значения, чтобы цвет работал и вне древа
 * (например, в диалоге, который рендерится в портале).
 */
export function familyChartGenderColor(gender: FamilyChartGender | undefined): string | undefined {
  if (gender === 'F') {
    return 'var(--female-color, rgb(196, 138, 146))';
  }
  if (gender === 'M') {
    return 'var(--male-color, rgb(120, 159, 172))';
  }
  return undefined;
}
