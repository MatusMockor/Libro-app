import type { DumpItem } from '../../application/catalogue-sources.js';
import { languageOfMarcCode } from '../../domain/catalogue-language.js';
import {
  cleanTitle,
  distinctAuthors,
  publishedYearOf,
  type CatalogueAuthor,
} from '../../domain/catalogue-record.js';
import type { CatalogueSourceName } from '../../domain/catalogue-source-name.js';
import { canonicalIsbn13 } from '../../domain/isbn.js';
import {
  controlFieldsOf,
  dataFieldsOf,
  firstSubfield,
  subfieldsOf,
  type MarcDataField,
  type MarcRecord,
} from './marc-record.js';

const LANGUAGE_MATERIAL = 'a';
const MONOGRAPH = 'm';
const NON_TEXT_PHYSICAL_FORMS = new Set(['s', 'f']);
const NON_TEXT_CONTENT_TYPES = new Set(['tct', 'spw', 'snd', 'prm']);
const AUDIO_MEDIA_TYPE = 's';
const AUTHOR_RELATOR = 'aut';
const SURNAME_FIRST = '1';
const YEAR = /\b(\d{4})\b/;
const TRAILING_PUNCTUATION = /[\s/:;,.=]+$/;
const RECORD_ID = /^[\x21-\x7e]{1,64}$/;

export function catalogueItemOfMarc(record: MarcRecord, source: CatalogueSourceName): DumpItem {
  const rejection = nonTextMonographReason(record);
  if (rejection !== undefined) {
    return { kind: 'filtered', reason: rejection };
  }

  const isbns = [
    ...new Set(
      dataFieldsOf(record, '020')
        .flatMap((field) => subfieldsOf(field, 'a'))
        .map(canonicalIsbn13)
        .filter((isbn) => isbn !== undefined),
    ),
  ];
  if (isbns.length === 0) {
    return { kind: 'filtered', reason: 'no valid ISBN' };
  }

  const language = languageOf(record);
  if (language === undefined) {
    return { kind: 'filtered', reason: 'language without an ISO 639-1 code' };
  }

  const title = titleOf(record);
  if (title === undefined) {
    return { kind: 'malformed', reason: 'no title in field 245' };
  }

  const publishedYear = publishedYearOf(yearOf(record));

  return {
    kind: 'record',
    record: {
      source,
      workExternalId: recordIdOf(record),
      title,
      authors: distinctAuthors(authorsOf(record)),
      editions: isbns.map((isbn13) => ({ isbn13, language, title: null, publishedYear })),
    },
  };
}

function recordIdOf(record: MarcRecord): string | null {
  const id = controlFieldsOf(record, '001')[0]?.trim() ?? '';

  return RECORD_ID.test(id) ? id : null;
}

function nonTextMonographReason(record: MarcRecord): string | undefined {
  if (record.leader[6] !== LANGUAGE_MATERIAL || record.leader[7] !== MONOGRAPH) {
    return 'not a text monograph';
  }

  const physical = controlFieldsOf(record, '007').some((value) =>
    NON_TEXT_PHYSICAL_FORMS.has(value.charAt(0)),
  );
  const content = dataFieldsOf(record, '336')
    .flatMap((field) => subfieldsOf(field, 'b'))
    .some((code) => NON_TEXT_CONTENT_TYPES.has(code.trim()));
  const media = dataFieldsOf(record, '337')
    .flatMap((field) => subfieldsOf(field, 'b'))
    .some((code) => code.trim() === AUDIO_MEDIA_TYPE);

  return physical || content || media ? 'sound recording or tactile material' : undefined;
}

function languageOf(record: MarcRecord): string | undefined {
  const fixed = controlFieldsOf(record, '008')[0]?.slice(35, 38) ?? '';
  const primary = languageOfMarcCode(fixed.toLowerCase());
  if (primary !== undefined) {
    return primary;
  }

  const [declared] = dataFieldsOf(record, '041').flatMap((field) => subfieldsOf(field, 'a'));

  return declared === undefined ? undefined : languageOfMarcCode(declared.trim().toLowerCase());
}

function titleOf(record: MarcRecord): string | undefined {
  const [field] = dataFieldsOf(record, '245');
  const main = trimPunctuation(firstSubfield(field, 'a'));
  const rest = trimPunctuation(firstSubfield(field, 'b'));
  if (main === undefined) {
    return undefined;
  }

  return cleanTitle(rest === undefined ? main : `${main}: ${rest}`);
}

function yearOf(record: MarcRecord): number | undefined {
  const fixed = controlFieldsOf(record, '008')[0]?.slice(7, 11) ?? '';
  if (/^\d{4}$/.test(fixed)) {
    return Number(fixed);
  }

  const imprint = [...dataFieldsOf(record, '264'), ...dataFieldsOf(record, '260')]
    .flatMap((field) => subfieldsOf(field, 'c'))
    .map((value) => YEAR.exec(value)?.[1])
    .find((year) => year !== undefined);

  return imprint === undefined ? undefined : Number(imprint);
}

function authorsOf(record: MarcRecord): CatalogueAuthor[] {
  const credited = dataFieldsOf(record, '700').filter((field) =>
    subfieldsOf(field, '4').some((code) => code.trim() === AUTHOR_RELATOR),
  );

  return [...dataFieldsOf(record, '100'), ...credited]
    .map(authorOf)
    .filter((author) => author !== undefined);
}

function authorOf(field: MarcDataField): CatalogueAuthor | undefined {
  const name = trimPunctuation(firstSubfield(field, 'a'));
  if (name === undefined) {
    return undefined;
  }

  const authorityId = firstSubfield(field, '7')?.trim();

  return {
    name: field.ind1 === SURNAME_FIRST ? givenNameFirst(name) : name,
    externalId: authorityId === undefined || authorityId === '' ? null : authorityId,
  };
}

function givenNameFirst(name: string): string {
  const comma = name.indexOf(',');
  if (comma < 0) {
    return name;
  }

  const given = name.slice(comma + 1).trim();

  return given === '' ? name.slice(0, comma) : `${given} ${name.slice(0, comma).trim()}`;
}

function trimPunctuation(value: string | undefined): string | undefined {
  const trimmed = value?.replace(TRAILING_PUNCTUATION, '').trim();

  return trimmed === '' ? undefined : trimmed;
}
