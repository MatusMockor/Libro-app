import { describe, expect, test } from 'vitest';
import {
  MAX_MARC_RECORD_CHARACTERS,
  MAX_XML_TOKEN_CHARACTERS,
  MarcXmlParser,
  type ParsedMarc,
} from '../../../src/modules/books/sources/nkp/marc-xml-parser.js';
import { marcCollectionOf } from './marc-dump.js';

const CHUNK_SIZES = [Number.MAX_SAFE_INTEGER, 1000, 7];

const TOKEN_TOO_LONG = `The dump holds an XML token longer than ${String(MAX_XML_TOKEN_CHARACTERS)} characters`;

const FILLER_TEXT = 60_000;

function parse(xml: string, chunkSize: number): ParsedMarc[] {
  const parser = new MarcXmlParser();
  const parsed: ParsedMarc[] = [];
  for (let start = 0; start < xml.length; start += chunkSize) {
    parsed.push(...parser.write(xml.slice(start, start + chunkSize)));
  }

  return [...parsed, ...parser.end()];
}

function datafield(text: string): string {
  return `<marc:datafield tag="500" ind1=" " ind2=" "><marc:subfield code="a">${text}</marc:subfield></marc:datafield>`;
}

function recordWithTag(tag: string): string {
  return `<marc:record><marc:datafield tag="${tag}" ind1=" " ind2=" "></marc:datafield></marc:record>`;
}

function openTagOfLength(length: number): string {
  const shell = '<marc:datafield tag="" ind1=" " ind2=" ">';

  return '9'.repeat(length - shell.length);
}

function recordOfLength(length: number): string {
  const open = '<marc:record>';
  const close = '</marc:record>';
  const empty = datafield('');
  const fillers: string[] = [];
  let remaining = length - open.length - close.length;
  while (remaining - empty.length > FILLER_TEXT + empty.length) {
    fillers.push(datafield('n'.repeat(FILLER_TEXT)));
    remaining -= empty.length + FILLER_TEXT;
  }

  fillers.push(datafield('n'.repeat(remaining - empty.length)));
  const record = `${open}${fillers.join('')}${close}`;
  expect(record).toHaveLength(length);

  return record;
}

const NEXT = '<marc:record><marc:leader>next</marc:leader></marc:record>';

function kinds(parsed: readonly ParsedMarc[]): string[] {
  return parsed.map((item) => item.kind);
}

describe('MarcXmlParser limits', () => {
  test.for(CHUNK_SIZES)('accepts an open tag of exactly the token limit (chunks of %i)', (size) => {
    const tag = openTagOfLength(MAX_XML_TOKEN_CHARACTERS);

    const parsed = parse(marcCollectionOf([recordWithTag(tag)]), size);

    expect(parsed).toMatchObject([{ kind: 'record', record: { dataFields: [{ tag }] } }]);
  });

  test.for(CHUNK_SIZES)(
    'refuses an open tag one character over the token limit (chunks of %i)',
    (size) => {
      const tag = openTagOfLength(MAX_XML_TOKEN_CHARACTERS + 1);

      expect(() => parse(marcCollectionOf([recordWithTag(tag)]), size)).toThrow(TOKEN_TOO_LONG);
    },
  );

  test.for(CHUNK_SIZES)('measures text and comments exactly (chunks of %i)', (size) => {
    const comment = (length: number) => `<!--${'c'.repeat(length - '<!---->'.length)}-->`;
    const text = (length: number) => recordWithLeader('t'.repeat(length));

    expect(kinds(parse(marcCollectionOf([comment(MAX_XML_TOKEN_CHARACTERS), NEXT]), size))).toEqual(
      ['record'],
    );
    expect(kinds(parse(marcCollectionOf([text(MAX_XML_TOKEN_CHARACTERS)]), size))).toEqual([
      'record',
    ]);
    expect(() =>
      parse(marcCollectionOf([comment(MAX_XML_TOKEN_CHARACTERS + 1), NEXT]), size),
    ).toThrow(TOKEN_TOO_LONG);
    expect(() => parse(marcCollectionOf([text(MAX_XML_TOKEN_CHARACTERS + 1)]), size)).toThrow(
      TOKEN_TOO_LONG,
    );
  });

  test.for(CHUNK_SIZES)(
    'keeps a record of exactly the size limit and drops one character more (chunks of %i)',
    (size) => {
      const parsed = parse(
        marcCollectionOf([
          recordOfLength(MAX_MARC_RECORD_CHARACTERS),
          recordOfLength(MAX_MARC_RECORD_CHARACTERS + 1),
          NEXT,
        ]),
        size,
      );

      expect(kinds(parsed)).toEqual(['record', 'oversized', 'record']);
      expect(parsed[2]).toMatchObject({ kind: 'record', record: { leader: 'next' } });
    },
  );

  test.for(CHUNK_SIZES)(
    'drops a record whose adjacent CDATA sections pass the size limit (chunks of %i)',
    (size) => {
      const section = `<![CDATA[${'d'.repeat(32 * 1024)}]]>`;
      const sections = section.repeat(Math.ceil(MAX_MARC_RECORD_CHARACTERS / section.length) + 1);

      const parsed = parse(
        marcCollectionOf([`<marc:record>${datafield(sections)}</marc:record>`, NEXT]),
        size,
      );

      expect(kinds(parsed)).toEqual(['oversized', 'record']);
    },
  );
});

function recordWithLeader(leader: string): string {
  return `<marc:record><marc:leader>${leader}</marc:leader></marc:record>`;
}
