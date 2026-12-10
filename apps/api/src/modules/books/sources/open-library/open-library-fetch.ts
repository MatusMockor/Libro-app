export const OPEN_LIBRARY_FETCH = Symbol('OPEN_LIBRARY_FETCH');

export type OpenLibraryFetch = (url: string, init: RequestInit) => Promise<Response>;

export function globalOpenLibraryFetch(): OpenLibraryFetch {
  return (url, init) => fetch(url, init);
}
