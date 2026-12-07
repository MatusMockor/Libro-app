export type Fetch = (input: Request) => Promise<Response>;

export function isApiRequest(request: Request, apiOrigin: string): boolean {
  return new URL(request.url).origin === apiOrigin;
}

export async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}
