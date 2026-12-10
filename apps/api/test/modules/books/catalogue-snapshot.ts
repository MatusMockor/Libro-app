import type { DataSource } from 'typeorm';

export interface CatalogueWork {
  readonly title: string;
  readonly authors: readonly string[];
  readonly editions: readonly {
    readonly isbn13: string | null;
    readonly language: string;
    readonly publishedYear: number | null;
  }[];
}

export interface CatalogueTotals {
  readonly works: number;
  readonly editions: number;
  readonly authors: number;
}

const WORKS = `
  SELECT
    works.title,
    coalesce(
      (
        SELECT json_agg(authors.name ORDER BY work_authors.position)
        FROM books.work_authors
        JOIN books.authors ON authors.id = work_authors.author_id
        WHERE work_authors.work_id = works.id
      ),
      '[]'
    ) AS authors,
    (
      SELECT json_agg(
        json_build_object(
          'isbn13', editions.isbn13,
          'language', editions.language,
          'publishedYear', editions.published_year
        )
        ORDER BY editions.isbn13
      )
      FROM books.editions
      WHERE editions.work_id = works.id
    ) AS editions
  FROM books.works
  ORDER BY works.title
`;

const TOTALS = `
  SELECT
    (SELECT count(*)::int FROM books.works) AS works,
    (SELECT count(*)::int FROM books.editions) AS editions,
    (SELECT count(*)::int FROM books.authors) AS authors
`;

export function catalogueWorks(dataSource: DataSource): Promise<CatalogueWork[]> {
  return dataSource.query<CatalogueWork[]>(WORKS);
}

export async function catalogueTotals(
  dataSource: DataSource,
): Promise<CatalogueTotals | undefined> {
  const [totals] = await dataSource.query<CatalogueTotals[]>(TOTALS);

  return totals;
}
