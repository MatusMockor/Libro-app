const MIME_TYPES: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
};

export class FakeFileSystem {
  private readonly files = new Map<string, Uint8Array<ArrayBuffer>>();
  onOpen: ((uri: string) => void) | undefined = undefined;

  open(uri: string): Uint8Array<ArrayBuffer> {
    this.onOpen?.(uri);

    return this.bytesAt(uri);
  }

  write(uri: string, bytes: Uint8Array<ArrayBuffer>): void {
    this.files.set(uri, bytes);
  }

  bytesAt(uri: string): Uint8Array<ArrayBuffer> {
    return this.files.get(uri) ?? new Uint8Array();
  }

  reset(): void {
    this.files.clear();
    this.onOpen = undefined;
  }
}

export const fakeFileSystem = new FakeFileSystem();

export class FakeExpoFile extends File {
  readonly uri: string;

  constructor(uri: string) {
    super([fakeFileSystem.open(uri)], nameOf(uri), { type: mimeTypeOf(uri) });
    this.uri = uri;
  }
}

function nameOf(uri: string): string {
  return uri.split('/').at(-1) ?? '';
}

function mimeTypeOf(uri: string): string {
  const extension = nameOf(uri).split('.').at(-1)?.toLowerCase() ?? '';

  return MIME_TYPES[extension] ?? '';
}
