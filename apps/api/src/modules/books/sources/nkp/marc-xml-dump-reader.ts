import { createReadStream } from 'node:fs';
import { pipeline, type Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { Injectable } from '@nestjs/common';
import type { CatalogueDumpReader, DumpItem } from '../../application/catalogue-sources.js';
import type { CatalogueSourceName } from '../../domain/catalogue-source-name.js';
import { catalogueItemOfMarc } from './marc-catalogue-record.js';
import { MarcXmlParser } from './marc-xml-parser.js';

const GZIP_EXTENSION = '.gz';

@Injectable()
export class MarcXmlDumpReader implements CatalogueDumpReader {
  readonly sources: readonly CatalogueSourceName[] = ['nkp_cnb', 'nkp_skc'];

  async *read(source: CatalogueSourceName, input: string): AsyncIterable<DumpItem> {
    const parser = new MarcXmlParser();
    for await (const chunk of textOf(input)) {
      for (const record of parser.write(chunk)) {
        yield catalogueItemOfMarc(record, source);
      }
    }

    for (const record of parser.end()) {
      yield catalogueItemOfMarc(record, source);
    }
  }
}

function textOf(input: string): AsyncIterable<string> {
  const file = createReadStream(input);
  const stream: Readable = input.endsWith(GZIP_EXTENSION)
    ? pipeline(file, createGunzip(), () => undefined)
    : file;
  stream.setEncoding('utf8');

  return stream as AsyncIterable<string>;
}
