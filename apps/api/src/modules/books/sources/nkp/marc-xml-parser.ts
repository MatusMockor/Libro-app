import { SaxesParser, type SaxesTagPlain } from 'saxes';
import type { MarcDataField, MarcRecord, MarcSubfield } from './marc-record.js';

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
}

type TextTarget =
  | { readonly kind: 'leader' }
  | { readonly kind: 'control'; readonly tag: string }
  | { readonly kind: 'subfield'; readonly code: string };

export class MarcXmlParser {
  private readonly parser = new SaxesParser();
  private readonly completed: MarcRecord[] = [];
  private record: OpenRecord | undefined;
  private field: OpenField | undefined;
  private target: TextTarget | undefined;
  private text = '';

  constructor() {
    this.parser.on('opentag', (tag) => {
      this.open(tag);
    });
    this.parser.on('text', (text) => {
      this.text += text;
    });
    this.parser.on('closetag', (tag) => {
      this.close(localName(tag.name));
    });
  }

  write(chunk: string): MarcRecord[] {
    this.parser.write(chunk);

    return this.completed.splice(0);
  }

  end(): MarcRecord[] {
    this.parser.close();

    return this.completed.splice(0);
  }

  private open(tag: SaxesTagPlain): void {
    const name = localName(tag.name);
    const attribute = (key: string): string => tag.attributes[key] ?? '';
    this.text = '';
    if (name === 'record') {
      this.record = { leader: '', controlFields: new Map(), dataFields: [] };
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

  private close(name: string): void {
    if (name === 'record' && this.record) {
      this.completed.push(this.record);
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

function localName(name: string): string {
  return name.slice(name.indexOf(':') + 1);
}
