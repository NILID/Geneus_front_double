import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomeBirthdaysBlock } from './HomeBirthdaysBlock';
import type { PersonBirthdayRow } from '../api/personApi';

function birthday(overrides: Partial<PersonBirthdayRow> = {}): PersonBirthdayRow {
  return {
    id: 1,
    chart_external_id: '1',
    first_name: 'Иван',
    last_name: 'Петров',
    avatar_url: null,
    days_offset: 0,
    age: 100,
    deceased: false,
    death_date_unknown: false,
    ...overrides,
  };
}

describe('HomeBirthdaysBlock', () => {
  it('shows years since birth when the death date is unknown', () => {
    render(
      <MemoryRouter>
        <HomeBirthdaysBlock
          birthdays={[birthday({ first_name: 'Неизвестный', death_date_unknown: true })]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('100 лет со дня рождения')).toBeInTheDocument();
    expect(screen.queryByText(/исполнилось/)).not.toBeInTheDocument();
  });
});
