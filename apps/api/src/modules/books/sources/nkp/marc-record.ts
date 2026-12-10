export interface MarcSubfield {
  readonly code: string;
  readonly value: string;
}

export interface MarcDataField {
  readonly tag: string;
  readonly ind1: string;
  readonly ind2: string;
  readonly subfields: readonly MarcSubfield[];
}

export interface MarcRecord {
  readonly leader: string;
  readonly controlFields: ReadonlyMap<string, readonly string[]>;
  readonly dataFields: readonly MarcDataField[];
}

export function controlFieldsOf(record: MarcRecord, tag: string): readonly string[] {
  return record.controlFields.get(tag) ?? [];
}

export function dataFieldsOf(record: MarcRecord, tag: string): readonly MarcDataField[] {
  return record.dataFields.filter((field) => field.tag === tag);
}

export function subfieldsOf(field: MarcDataField, code: string): string[] {
  return field.subfields.filter((subfield) => subfield.code === code).map(({ value }) => value);
}

export function firstSubfield(field: MarcDataField | undefined, code: string): string | undefined {
  return field === undefined ? undefined : subfieldsOf(field, code)[0];
}
