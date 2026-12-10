import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const GZIP_TRAILER_BYTES = 8;

export interface MarcAuthor {
  readonly name: string;
  readonly authorityId?: string;
  readonly surnameFirst?: boolean;
}

export interface MarcBook {
  readonly title?: string;
  readonly subtitle?: string;
  readonly isbns?: readonly string[];
  readonly language?: string;
  readonly year?: string;
  readonly author?: MarcAuthor;
  readonly coAuthors?: readonly MarcAuthor[];
  readonly translators?: readonly MarcAuthor[];
  readonly leaderType?: string;
  readonly physicalForm?: string;
  readonly contentType?: string;
  readonly recordId?: string | null;
}

function escape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function fixedField(language: string, year: string): string {
  return `201001s${year.padEnd(4, ' ').slice(0, 4)}${' '.repeat(24)}${language} d`;
}

function subfield(code: string, value: string): string {
  return `<marc:subfield code="${code}">${escape(value)}</marc:subfield>`;
}

function personField(tag: string, author: MarcAuthor, relator?: string): string {
  const ind1 = author.surnameFirst === false ? '0' : '1';
  const authority = author.authorityId === undefined ? '' : subfield('7', author.authorityId);
  const role = relator === undefined ? '' : subfield('4', relator);

  return `<marc:datafield tag="${tag}" ind1="${ind1}" ind2=" ">${subfield('a', author.name)}${authority}${role}</marc:datafield>`;
}

function recordIdField(book: MarcBook): string {
  if (book.recordId === null) {
    return '';
  }

  const id =
    book.recordId ??
    `cnb${createHash('sha256').update(JSON.stringify(book)).digest('hex').slice(0, 9)}`;

  return `<marc:controlfield tag="001">${escape(id)}</marc:controlfield>`;
}

export function marcRecord(book: MarcBook): string {
  const title =
    book.title === undefined ? '' : subfield('a', `${book.title}${book.subtitle ? ' :' : ' /'}`);
  const subtitle = book.subtitle === undefined ? '' : subfield('b', `${book.subtitle} /`);
  const physical =
    book.physicalForm === undefined
      ? ''
      : `<marc:controlfield tag="007">${book.physicalForm}u</marc:controlfield>`;
  const content =
    book.contentType === undefined
      ? ''
      : `<marc:datafield tag="336" ind1=" " ind2=" ">${subfield('b', book.contentType)}</marc:datafield>`;

  return [
    '<marc:record>',
    `<marc:leader>-----n${book.leaderType ?? 'am'} a22------ a 4500</marc:leader>`,
    recordIdField(book),
    physical,
    `<marc:controlfield tag="008">${fixedField(book.language ?? 'slo', book.year ?? '2020')}</marc:controlfield>`,
    ...(book.isbns ?? []).map(
      (isbn) =>
        `<marc:datafield tag="020" ind1=" " ind2=" ">${subfield('a', isbn)}</marc:datafield>`,
    ),
    book.author === undefined ? '' : personField('100', book.author),
    `<marc:datafield tag="245" ind1="1" ind2="0">${title}${subtitle}</marc:datafield>`,
    content,
    ...(book.coAuthors ?? []).map((author) => personField('700', author, 'aut')),
    ...(book.translators ?? []).map((author) => personField('700', author, 'trl')),
    '</marc:record>',
  ].join('');
}

export function marcCollectionOf(records: readonly string[], prolog = ''): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    prolog,
    '<marc:collection xmlns:marc="http://www.loc.gov/MARC21/slim">',
    ...records,
    '</marc:collection>',
  ].join('\n');
}

export function marcCollection(books: readonly MarcBook[]): string {
  return marcCollectionOf(books.map(marcRecord));
}

export class DumpDirectory {
  private constructor(private readonly path: string) {}

  static async create(): Promise<DumpDirectory> {
    return new DumpDirectory(await mkdtemp(join(tmpdir(), 'libro-books-import-')));
  }

  async xml(name: string, books: readonly MarcBook[]): Promise<string> {
    const file = join(this.path, name);
    await writeFile(file, marcCollection(books), 'utf8');

    return file;
  }

  async raw(name: string, content: string): Promise<string> {
    const file = join(this.path, name);
    await writeFile(file, content, 'utf8');

    return file;
  }

  async gzip(name: string, books: readonly MarcBook[]): Promise<string> {
    const file = join(this.path, name);
    await writeFile(file, gzipSync(Buffer.from(marcCollection(books), 'utf8')));

    return file;
  }

  async gzipWithoutTrailer(name: string, books: readonly MarcBook[]): Promise<string> {
    const file = join(this.path, name);
    const compressed = gzipSync(Buffer.from(marcCollection(books), 'utf8'));
    await writeFile(file, compressed.subarray(0, compressed.length - GZIP_TRAILER_BYTES));

    return file;
  }

  async remove(): Promise<void> {
    await rm(this.path, { recursive: true, force: true });
  }
}
