import { buildMapGroupInfoWindowHtml } from './mapInfoWindow';

describe('buildMapGroupInfoWindowHtml', () => {
  it('lists everyone in the group with links to person cards', () => {
    const html = buildMapGroupInfoWindowHtml([
      {
        personId: 1,
        name: 'Иван Петров',
        kind: 'birth',
        place: 'Москва',
      },
      {
        personId: 2,
        name: 'Мария Петрова',
        kind: 'death',
        place: 'Санкт-Петербург',
      },
    ]);

    expect(html).toContain('Персоны в этой точке · 2');
    expect(html).toContain('Иван Петров');
    expect(html).toContain('Мария Петрова');
    expect(html).toContain('href="/person/1"');
    expect(html).toContain('href="/person/2"');
    expect(html).toContain('рождение');
    expect(html).toContain('смерть');
  });

  it('escapes user-provided text', () => {
    const html = buildMapGroupInfoWindowHtml([
      {
        personId: 3,
        name: '<b>Иван</b>',
        kind: 'birth',
        place: 'Москва & область',
      },
    ]);

    expect(html).not.toContain('<b>Иван</b>');
    expect(html).toContain('&lt;b&gt;Иван&lt;/b&gt;');
    expect(html).toContain('Москва &amp; область');
  });
});
