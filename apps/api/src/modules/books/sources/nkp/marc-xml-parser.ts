import { SaxesParser, type SaxesTagPlain } from 'saxes';
import type { MarcDataField, MarcRecord, MarcSubfield } from './marc-record.js';

export const MAX_XML_DEPTH = 8;
export const MAX_XML_TOKEN_CHARACTERS = 64 * 1024;
export const MAX_MARC_RECORD_CHARACTERS = 512 * 1024;

const SLICE_CHARACTERS = 8 * 1024;
const TEXT_EVENT_LAG = 1;
const COMMENT_EVENT_LEAD = 1;

export type ParsedMarc =
  { readonly kind: 'record'; readonly record: MarcRecord } | { readonly kind: 'oversized' };

export class UnsafeMarcXmlError extends Error {}

interface OpenField {
  readonly tag: string;
  readonly ind1: string;
  readonly ind2: string;
  readonly subfields: MarcSubfield[];
}

interface OpenRecord {
  leader: string;
  readonly controlFields: Map<string, string[]>;
  readonly dataFields: MarcDataField[];
  readonly startedAt: number;
  oversized: boolean;
}

type TextTarget =
  | { readonly kind: 'leader' }
  | { readonly kind: 'control'; readonly tag: string }
  | { readonly kind: 'subfield'; readonly code: string };

export class MarcXmlParser {
  private readonly parser = new SaxesParser();
  private readonly completed: ParsedMarc[] = [];
  private record: OpenRecord | undefined;
  private field: OpenField | undefined;
  private target: TextTarget | undefined;
  private text = '';
  private depth = 0;
  private lastTokenEnd = 0;
  private fed = 0;

  constructor() {
    this.parser.on('doctype', () => {
      throw new UnsafeMarcXmlError('The dump declares a DTD, which is not accepted');
    });
    this.parser.on('opentag', (tag) => {
      const start = this.lastTokenEnd;
      this.tokenEndsAt(this.parser.position);
      this.open(tag, start);
    });
    this.parser.on('text', (text) => {
      this.tokenEndsAt(this.parser.position - TEXT_EVENT_LAG);
      this.appendText(text);
    });
    this.parser.on('cdata', (text) => {
      this.tokenEndsAt(this.parser.position);
      this.appendText(text);
    });
    this.parser.on('closetag', (tag) => {
      this.tokenEndsAt(this.parser.position);
      this.close(localName(tag.name));
    });
    this.parser.on('comment', () => {
      this.tokenEndsAt(this.parser.position + COMMENT_EVENT_LEAD);
    });
    for (const event of ['processinginstruction', 'xmldecl'] as const) {
      this.parser.on(event, () => {
        this.tokenEndsAt(this.parser.position);
      });
    }
  }

  write(chunk: string): ParsedMarc[] {
    for (let start = 0; start < chunk.length; start += SLICE_CHARACTERS) {
      const slice = chunk.slice(start, start + SLICE_CHARACTERS);
      this.parser.write(slice);
      this.fed += slice.length;
      this.checkTokenLength(this.fed);
      this.checkRecordSize(this.fed);
    }

    return this.completed.splice(0);
  }

  end(): ParsedMarc[] {
    this.parser.close();

    return this.completed.splice(0);
  }

  private tokenEndsAt(position: number): void {
    this.checkTokenLength(position);
    this.lastTokenEnd = Math.max(this.lastTokenEnd, position);
    this.checkRecordSize(this.lastTokenEnd);
  }

  private checkTokenLength(position: number): void {
    if (position - this.lastTokenEnd > MAX_XML_TOKEN_CHARACTERS) {
      throw tokenTooLong();
    }
  }

  private appendText(text: string): void {
    if (this.target === undefined || this.record?.oversized !== false) {
      return;
    }

    this.text += text;
  }

  private open(tag: SaxesTagPlain, start: number): void {
    this.depth += 1;
    if (this.depth > MAX_XML_DEPTH) {
      throw new UnsafeMarcXmlError(
        `The dump nests XML elements deeper than ${String(MAX_XML_DEPTH)} levels`,
      );
    }

    const name = localName(tag.name);
    const attribute = (key: string): string => tag.attributes[key] ?? '';
    this.text = '';
    if (name === 'record') {
      this.record = {
        leader: '',
        controlFields: new Map(),
        dataFields: [],
        startedAt: start,
        oversized: false,
      };
      this.checkRecordSize(this.lastTokenEnd);
      return;
    }

    if (this.record?.oversized === true) {
      return;
    }

    if (name === 'leader') {
      this.target = { kind: 'leader' };
      return;
    }

    if (name === 'controlfield') {
      this.target = { kind: 'control', tag: attribute('tag') };
      return;
    }

    if (name === 'datafield') {
      this.field = {
        tag: attribute('tag'),
        ind1: attribute('ind1'),
        ind2: attribute('ind2'),
        subfields: [],
      };
      return;
    }

    if (name === 'subfield') {
      this.target = { kind: 'subfield', code: attribute('code') };
    }
  }

  private checkRecordSize(position: number): void {
    const record = this.record;
    if (!record || record.oversized || position - record.startedAt <= MAX_MARC_RECORD_CHARACTERS) {
      return;
    }

    record.oversized = true;
    record.dataFields.length = 0;
    record.controlFields.clear();
    this.field = undefined;
    this.target = undefined;
    this.text = '';
  }

  private close(name: string): void {
    this.depth -= 1;
    if (name === 'record' && this.record) {
      this.completed.push(
        this.record.oversized
          ? { kind: 'oversized' }
          : {
              kind: 'record',
              record: {
                leader: this.record.leader,
                controlFields: this.record.controlFields,
                dataFields: this.record.dataFields,
              },
            },
      );
      this.record = undefined;
      return;
    }

    if (name === 'datafield' && this.field) {
      this.record?.dataFields.push(this.field);
      this.field = undefined;
      return;
    }

    this.closeText();
  }

  private closeText(): void {
    const target = this.target;
    this.target = undefined;
    if (!target || !this.record) {
      return;
    }

    if (target.kind === 'leader') {
      this.record.leader = this.text;
      return;
    }

    if (target.kind === 'control') {
      const values = this.record.controlFields.get(target.tag) ?? [];
      this.record.controlFields.set(target.tag, [...values, this.text]);
      return;
    }

    this.field?.subfields.push({ code: target.code, value: this.text });
  }
}

function tokenTooLong(): UnsafeMarcXmlError {
  return new UnsafeMarcXmlError(
    `The dump holds an XML token longer than ${String(MAX_XML_TOKEN_CHARACTERS)} characters`,
  );
}

function localName(name: string): string {
  return name.slice(name.indexOf(':') + 1);
}
