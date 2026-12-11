const WORK_ID = /^(?:\/works\/)?(OL\d+W)$/;
const AUTHOR_ID = /^(?:\/authors\/)?(OL\d+A)$/;

export function openLibraryWorkId(key: string | undefined): string | null {
  return WORK_ID.exec(key?.trim() ?? '')?.[1] ?? null;
}

export function openLibraryAuthorId(key: string | undefined): string | null {
  return AUTHOR_ID.exec(key?.trim() ?? '')?.[1] ?? null;
}
