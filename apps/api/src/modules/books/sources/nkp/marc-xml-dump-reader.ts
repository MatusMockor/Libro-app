import { createReadStream } from 'node:fs';
import { pipeline, type Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { Injectable } from '@nestjs/common';
import type { CatalogueDumpReader, DumpItem } from '../../application/catalogue-sources.js';
import type { CatalogueSourceName } from '../../domain/catalogue-source-name.js';
import { fileFingerprint } from '../file-fingerprint.js';
import { catalogueItemOfMarc } from './marc-catalogue-record.js';
import { MAX_MARC_RECORD_CHARACTERS, MarcXmlParser, type ParsedMarc } from './marc-xml-parser.js';

const GZIP_EXTENSION = '.gz';

@Injectable()
export class MarcXmlDumpReader implements CatalogueDumpReader {
  readonly sources: readonly CatalogueSourceName[] = ['nkp_cnb', 'nkp_skc'];

  fingerprint(input: string): Promise<string> {
    return fileFingerprint(input);
  }

  async *read(source: CatalogueSourceName, input: string): AsyncIterable<DumpItem> {
    const parser = new MarcXmlParser();
    for await (const chunk of textOf(input)) {
      for (const parsed of parser.write(chunk)) {
        yield itemOf(parsed, source);
      }
    }

    for (const parsed of parser.end()) {
      yield itemOf(parsed, source);
    }
  }
}

function itemOf(parsed: ParsedMarc, source: CatalogueSourceName): DumpItem {
  if (parsed.kind === 'oversized') {
    return {
      kind: 'malformed',
      reason: `record longer than ${String(MAX_MARC_RECORD_CHARACTERS)} characters`,
    };
  }

  return catalogueItemOfMarc(parsed.record, source);
}

function textOf(input: string): AsyncIterable<string> {
  const file = createReadStream(input);
  const stream: Readable = input.endsWith(GZIP_EXTENSION)
    ? pipeline(file, createGunzip(), () => undefined)
    : file;
  stream.setEncoding('utf8');

  return stream as AsyncIterable<string>;
}
