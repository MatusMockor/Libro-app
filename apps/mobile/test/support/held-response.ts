import type { Responder } from './fake-api';

export interface HeldResponse {
  readonly responder: Responder;
  release(response: Response): void;
}

export function heldResponse(): HeldResponse {
  let resolve: ((response: Response) => void) | undefined = undefined;
  let early: Response | undefined = undefined;

  return {
    responder: () =>
      new Promise<Response>((done) => {
        if (early !== undefined) {
          done(early);

          return;
        }

        resolve = done;
      }),
    release(response: Response) {
      if (resolve === undefined) {
        early = response;

        return;
      }

      resolve(response);
    },
  };
}
