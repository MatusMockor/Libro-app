import { describe, expect, it } from '@jest/globals';
import { router } from 'expo-router';
import { act, screen } from 'expo-router/testing-library';
import {
  bodyOf,
  formFieldOf,
  HeldResponse,
  json,
  networkFailure,
  noContent,
  problem,
  type Responder,
} from '../support/fake-api';
import { fakePhotoLibrary } from '../support/fake-photo-library';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp, type Device } from '../support/test-app';
import { post, quietHome, uuidFor } from './home-fixtures';

const FIRST_MEDIA_ID = uuidFor('media-1');
const SECOND_MEDIA_ID = uuidFor('media-2');
const NEW_POST_ID = uuidFor('new-post');

function photoUri(position: number): string {
  return `file:///cache/ImagePicker/photo-${String(position)}.jpeg`;
}

function photoBytes(position: number): Uint8Array<ArrayBuffer> {
  return Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, position]);
}

function mediaResponse(mediaId: string): Response {
  return json(201, {
    id: mediaId,
    width: 1200,
    height: 1600,
    createdAt: '2026-12-07T10:05:00.000Z',
    variants: {
      small: { url: `http://api.test/v1/media/files/${mediaId}/s.webp`, width: 192, height: 256 },
      medium: {
        url: `http://api.test/v1/media/files/${mediaId}/m.webp`,
        width: 810,
        height: 1080,
      },
      large: {
        url: `http://api.test/v1/media/files/${mediaId}/l.webp`,
        width: 1200,
        height: 1600,
      },
    },
    urlsExpireAt: '2026-12-07T11:05:00.000Z',
  });
}

function uploaded(mediaId: string): Responder {
  return () => mediaResponse(mediaId);
}

async function photoDevice(): Promise<Device> {
  const device = await prepareDevice({ signedIn: true });
  quietHome(device.api);
  device.api
    .on('POST', '/v1/media', uploaded(FIRST_MEDIA_ID), uploaded(SECOND_MEDIA_ID))
    .on('DELETE', `/v1/media/${FIRST_MEDIA_ID}`, () => noContent())
    .on('DELETE', `/v1/media/${SECOND_MEDIA_ID}`, () => noContent());

  return device;
}

async function openNewPost(): Promise<void> {
  await renderApp();
  await press('Napísať');
}

async function addPhoto(position: number): Promise<void> {
  fakePhotoLibrary.offer(
    {
      uri: photoUri(position),
      fileName: `IMG_000${String(position)}.HEIC`,
      mimeType: 'image/jpeg',
    },
    photoBytes(position),
  );
  await press('Pridať fotku');
  expect(await screen.findByLabelText(`Vybraná fotka ${String(position)}`)).toBeTruthy();
}

const THIRD_MEDIA_ID = uuidFor('media-3');

interface HeldAnswer {
  readonly respond: Responder;
  answer(responder: Responder): Promise<void>;
}

function heldAnswer(): HeldAnswer {
  let choose: (responder: Responder) => void = () => undefined;
  const chosen = new Promise<Responder>((resolve) => {
    choose = resolve;
  });
  let answered: Promise<unknown> = Promise.resolve();

  return {
    respond: (request) => {
      const answer = chosen.then((responder) => responder(request));
      answered = answer.catch(() => undefined);

      return answer;
    },
    async answer(responder: Responder) {
      await act(async () => {
        choose(responder);
        await answered;
      });
    },
  };
}

interface PressFiber {
  readonly memoizedProps: { readonly onPress?: unknown } | null;
  readonly return: PressFiber | null;
}

type Button = ReturnType<typeof screen.getByRole>;

function pressHandlerOf(button: Button): () => void {
  let fiber = (button as unknown as { readonly unstable_fiber: PressFiber | null }).unstable_fiber;
  while (fiber !== null && typeof fiber.memoizedProps?.onPress !== 'function') {
    fiber = fiber.return;
  }
  const handler = fiber?.memoizedProps?.onPress;
  expect(typeof handler).toBe('function');

  return handler as () => void;
}

async function pressTogether(...buttons: readonly Button[]): Promise<void> {
  const handlers = buttons.map(pressHandlerOf);
  await act(async () => {
    handlers.forEach((handler) => {
      handler();
    });
    await Promise.resolve();
  });
}

async function publishedSoon(): Promise<void> {
  expect(
    await screen.findByText('Príspevok je zverejnený. Nájdeš ho medzi statusmi.'),
  ).toBeTruthy();
}

function deletesOf(device: Device): number {
  return (
    device.api.requestsTo('DELETE', `/v1/media/${FIRST_MEDIA_ID}`).length +
    device.api.requestsTo('DELETE', `/v1/media/${SECOND_MEDIA_ID}`).length
  );
}

describe('photos in a new post', () => {
  it('publishes a post with only photos, uploaded in the chosen order', async () => {
    const device = await photoDevice();
    device.api.on('POST', '/v1/posts', () => json(201, post(NEW_POST_ID, { text: '' })));

    await openNewPost();
    expect(await screen.findByRole('button', { name: 'Zverejniť' })).toBeDisabled();
    await typeInto('Text', '   ');
    await addPhoto(1);
    await addPhoto(2);
    expect(screen.getByText('Fotky (nepovinné) 2 / 4')).toBeTruthy();
    await press('Zverejniť');

    expect(
      await screen.findByText('Príspevok je zverejnený. Nájdeš ho medzi statusmi.'),
    ).toBeTruthy();
    const uploads = device.api.requestsTo('POST', '/v1/media');
    expect(uploads).toHaveLength(2);
    for (const [index, upload] of uploads.entries()) {
      expect(upload.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
      const file = (await formFieldOf(upload, 'file')) as File;
      expect(file).toBeInstanceOf(Blob);
      expect(file.name).toBe(`photo-${String(index + 1)}.jpeg`);
      expect(file.type).toBe('image/jpeg');
      expect(new Uint8Array(await file.arrayBuffer())).toEqual(photoBytes(index + 1));
    }
    expect(fakePhotoLibrary.launches).toEqual([
      { mediaTypes: ['images'], quality: 0.85, preferredAssetRepresentationMode: 'compatible' },
      { mediaTypes: ['images'], quality: 0.85, preferredAssetRepresentationMode: 'compatible' },
    ]);
    expect(fakePhotoLibrary.manipulations).toHaveLength(0);
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[0])).toEqual({
      text: null,
      workId: null,
      place: null,
      photoIds: [FIRST_MEDIA_ID, SECOND_MEDIA_ID],
    });
    expect(deletesOf(device)).toBe(0);
  });

  it('allows at most four photos', async () => {
    await photoDevice();

    await openNewPost();
    await addPhoto(1);
    await addPhoto(2);
    await addPhoto(3);
    await addPhoto(4);

    expect(screen.getByText('Fotky (nepovinné) 4 / 4')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pridať fotku' })).toBeNull();
    await press('Odobrať fotku 2');
    expect(await screen.findByRole('button', { name: 'Pridať fotku' })).toBeEnabled();
    expect(screen.getByText('Fotky (nepovinné) 3 / 4')).toBeTruthy();
  });

  it('never uploads a photo removed before publishing', async () => {
    const device = await photoDevice();
    device.api.on('POST', '/v1/posts', () => json(201, post(NEW_POST_ID)));

    await openNewPost();
    await addPhoto(1);
    await addPhoto(2);
    await press('Odobrať fotku 1');
    await press('Zverejniť');

    expect(
      await screen.findByText('Príspevok je zverejnený. Nájdeš ho medzi statusmi.'),
    ).toBeTruthy();
    const uploads = device.api.requestsTo('POST', '/v1/media');
    expect(uploads).toHaveLength(1);
    expect(((await formFieldOf(uploads[0], 'file')) as File).name).toBe('photo-2.jpeg');
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[0])).toEqual({
      text: null,
      workId: null,
      place: null,
      photoIds: [FIRST_MEDIA_ID],
    });
  });

  it('reuses uploaded photos on a retry and deletes one removed after the post was refused', async () => {
    const device = await photoDevice();
    device.api.on(
      'POST',
      '/v1/posts',
      () => problem(429, 'post_limit_reached'),
      () => json(201, post(NEW_POST_ID)),
    );

    await openNewPost();
    await typeInto('Text', 'Kaviareň a kniha');
    await addPhoto(1);
    await addPhoto(2);
    await press('Zverejniť');

    expect(await screen.findByText('Dnes už bolo príspevkov dosť. Skús to zajtra.')).toBeTruthy();
    expect(deletesOf(device)).toBe(0);
    await press('Odobrať fotku 1');
    expect(device.api.requestsTo('DELETE', `/v1/media/${FIRST_MEDIA_ID}`)).toHaveLength(1);
    await press('Zverejniť');

    expect(
      await screen.findByText('Príspevok je zverejnený. Nájdeš ho medzi statusmi.'),
    ).toBeTruthy();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(2);
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[1])).toEqual({
      text: 'Kaviareň a kniha',
      workId: null,
      place: null,
      photoIds: [SECOND_MEDIA_ID],
    });
    expect(deletesOf(device)).toBe(1);
  });

  it('deletes the uploaded photos when the reader leaves after the post was refused', async () => {
    const device = await photoDevice();
    device.api.on('POST', '/v1/posts', () => problem(429, 'post_limit_reached'));

    await openNewPost();
    await addPhoto(1);
    await addPhoto(2);
    await press('Zverejniť');
    expect(await screen.findByText('Dnes už bolo príspevkov dosť. Skús to zajtra.')).toBeTruthy();
    await press('Späť');

    expect(await screen.findByRole('button', { name: 'Napísať' })).toBeTruthy();
    expect(device.api.requestsTo('DELETE', `/v1/media/${FIRST_MEDIA_ID}`)).toHaveLength(1);
    expect(device.api.requestsTo('DELETE', `/v1/media/${SECOND_MEDIA_ID}`)).toHaveLength(1);
  });

  it('uploads the photos again when the post says a photo is gone', async () => {
    const device = await photoDevice();
    device.api.on(
      'POST',
      '/v1/posts',
      () => problem(404, 'media_not_found'),
      () => json(201, post(NEW_POST_ID)),
    );

    await openNewPost();
    await addPhoto(1);
    await press('Zverejniť');

    expect(
      await screen.findByText('Niektorá fotka sa nenašla. Skús príspevok zverejniť znova.'),
    ).toBeTruthy();
    expect(device.api.requestsTo('DELETE', `/v1/media/${FIRST_MEDIA_ID}`)).toHaveLength(1);
    await press('Zverejniť');

    expect(
      await screen.findByText('Príspevok je zverejnený. Nájdeš ho medzi statusmi.'),
    ).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[1])).toEqual({
      text: null,
      workId: null,
      place: null,
      photoIds: [SECOND_MEDIA_ID],
    });
  });

  it.each([
    ['a network failure', networkFailure],
    ['a server error', () => problem(500, 'internal_error')],
  ])(
    'keeps the uploaded photo when it is unknown whether the post was saved after %s',
    async (_, failure: Responder) => {
      const device = await photoDevice();
      device.api.on('POST', '/v1/posts', failure, () => json(201, post(NEW_POST_ID)));

      await openNewPost();
      await addPhoto(1);
      await press('Zverejniť');
      expect(await screen.findByRole('button', { name: 'Zverejniť' })).toBeEnabled();
      await press('Odobrať fotku 1');
      await press('Späť');

      expect(await screen.findByRole('button', { name: 'Napísať' })).toBeTruthy();
      expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(1);
      expect(deletesOf(device)).toBe(0);
    },
  );

  it('retries a failed upload without uploading the earlier photos again', async () => {
    const device = await photoDevice();
    device.api
      .on(
        'POST',
        '/v1/media',
        uploaded(FIRST_MEDIA_ID),
        () => problem(415, 'unsupported_media_type'),
        uploaded(SECOND_MEDIA_ID),
      )
      .on('POST', '/v1/posts', () => json(201, post(NEW_POST_ID)));

    await openNewPost();
    await addPhoto(1);
    await addPhoto(2);
    await press('Zverejniť');

    expect(
      await screen.findByText(
        'Túto fotku nevieme spracovať. Skús fotku vo formáte JPEG, PNG alebo WebP.',
      ),
    ).toBeTruthy();
    expect(device.api.requestsTo('POST', '/v1/posts')).toHaveLength(0);
    await press('Zverejniť');

    expect(
      await screen.findByText('Príspevok je zverejnený. Nájdeš ho medzi statusmi.'),
    ).toBeTruthy();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(3);
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[0])).toEqual({
      text: null,
      workId: null,
      place: null,
      photoIds: [FIRST_MEDIA_ID, SECOND_MEDIA_ID],
    });
  });

  it('deletes a photo uploaded before a failed upload when the reader leaves', async () => {
    const device = await photoDevice();
    device.api.on('POST', '/v1/media', uploaded(FIRST_MEDIA_ID), () =>
      problem(413, 'media_too_large'),
    );

    await openNewPost();
    await addPhoto(1);
    await addPhoto(2);
    await press('Zverejniť');
    expect(await screen.findByText('Fotka je príliš veľká, môže mať najviac 10 MB.')).toBeTruthy();
    await press('Späť');

    expect(await screen.findByRole('button', { name: 'Napísať' })).toBeTruthy();
    expect(device.api.requestsTo('DELETE', `/v1/media/${FIRST_MEDIA_ID}`)).toHaveLength(1);
    expect(device.api.requestsTo('POST', '/v1/posts')).toHaveLength(0);
  });

  it('locks the form while the photos are uploaded', async () => {
    const device = await photoDevice();
    const upload = new HeldResponse();
    device.api
      .on('POST', '/v1/media', upload.respond)
      .on('POST', '/v1/posts', () => json(201, post(NEW_POST_ID)));

    await openNewPost();
    await addPhoto(1);
    await press('Zverejniť');

    expect(await screen.findByRole('button', { name: 'Zverejňujem…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Pridať fotku' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Odobrať fotku 1' })).toBeDisabled();
    await act(async () => {
      await upload.release(mediaResponse(FIRST_MEDIA_ID));
    });
    expect(
      await screen.findByText('Príspevok je zverejnený. Nájdeš ho medzi statusmi.'),
    ).toBeTruthy();
  });

  it('neither publishes nor keeps a photo uploaded after the reader left', async () => {
    const device = await photoDevice();
    const upload = new HeldResponse();
    device.api.on('POST', '/v1/media', upload.respond);

    await openNewPost();
    await addPhoto(1);
    await press('Zverejniť');
    await screen.findByRole('button', { name: 'Zverejňujem…' });
    await press('Späť');
    expect(await screen.findByRole('button', { name: 'Napísať' })).toBeTruthy();
    await act(async () => {
      await upload.release(mediaResponse(FIRST_MEDIA_ID));
    });

    expect(device.api.requestsTo('POST', '/v1/posts')).toHaveLength(0);
    expect(device.api.requestsTo('DELETE', `/v1/media/${FIRST_MEDIA_ID}`)).toHaveLength(1);
  });

  it('uploads no further photo once the reader left during an upload', async () => {
    const device = await photoDevice();
    const firstUpload = new HeldResponse();
    device.api.on(
      'POST',
      '/v1/media',
      firstUpload.respond,
      uploaded(SECOND_MEDIA_ID),
      uploaded(THIRD_MEDIA_ID),
    );

    await openNewPost();
    await addPhoto(1);
    await addPhoto(2);
    await addPhoto(3);
    await press('Zverejniť');
    await screen.findByRole('button', { name: 'Zverejňujem…' });
    await press('Späť');
    expect(await screen.findByRole('button', { name: 'Napísať' })).toBeTruthy();
    await act(async () => {
      await firstUpload.release(mediaResponse(FIRST_MEDIA_ID));
    });

    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(1);
    expect(device.api.requestsTo('POST', '/v1/posts')).toHaveLength(0);
    expect(device.api.requestsTo('DELETE', `/v1/media/${FIRST_MEDIA_ID}`)).toHaveLength(1);
  });

  it('does not publish while another screen covers the composer and reuses the upload later', async () => {
    const device = await photoDevice();
    const upload = new HeldResponse();
    device.api
      .on('POST', '/v1/media', upload.respond)
      .on('POST', '/v1/posts', () => json(201, post(NEW_POST_ID)));

    await openNewPost();
    await addPhoto(1);
    await press('Zverejniť');
    await screen.findByRole('button', { name: 'Zverejňujem…' });
    await act(async () => {
      router.push('/settings');
      await Promise.resolve();
    });
    await act(async () => {
      await upload.release(mediaResponse(FIRST_MEDIA_ID));
    });

    expect(device.api.requestsTo('POST', '/v1/posts')).toHaveLength(0);
    expect(deletesOf(device)).toBe(0);
    await act(async () => {
      router.back();
      await Promise.resolve();
    });
    await press('Zverejniť');

    await publishedSoon();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(1);
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[0])).toEqual({
      text: null,
      workId: null,
      place: null,
      photoIds: [FIRST_MEDIA_ID],
    });
  });

  it.each<[string, Responder, number]>([
    ['the post was created', () => json(201, post(NEW_POST_ID)), 0],
    ['a network failure', networkFailure, 0],
    ['a server error', () => problem(500, 'internal_error'), 0],
    ['a refusal', () => problem(429, 'post_limit_reached'), 2],
  ])(
    'after leaving while the post was sent, %s leaves %i photos deleted',
    async (_, answer, deletes) => {
      const device = await photoDevice();
      const created = heldAnswer();
      device.api.on('POST', '/v1/posts', created.respond);

      await openNewPost();
      await addPhoto(1);
      await addPhoto(2);
      await press('Zverejniť');
      await act(async () => {
        await Promise.resolve();
      });
      expect(await screen.findByRole('button', { name: 'Zverejňujem…' })).toBeTruthy();
      expect(device.api.requestsTo('POST', '/v1/posts')).toHaveLength(1);
      await press('Späť');
      expect(await screen.findByRole('button', { name: 'Napísať' })).toBeTruthy();
      expect(deletesOf(device)).toBe(0);
      await created.answer(answer);

      expect(deletesOf(device)).toBe(deletes);
    },
  );

  it('sends one upload sequence and one post for a double tap', async () => {
    const device = await photoDevice();
    device.api.on('POST', '/v1/posts', () => json(201, post(NEW_POST_ID)));

    await openNewPost();
    await addPhoto(1);
    await addPhoto(2);
    const publish = screen.getByRole('button', { name: 'Zverejniť' });
    await pressTogether(publish, publish);

    await publishedSoon();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(2);
    expect(device.api.requestsTo('POST', '/v1/posts')).toHaveLength(1);
  });

  it('reuses the same photos on a retry after the post outcome was unknown', async () => {
    const device = await photoDevice();
    device.api.on('POST', '/v1/posts', networkFailure, () => json(201, post(NEW_POST_ID)));

    await openNewPost();
    await addPhoto(1);
    await addPhoto(2);
    await press('Zverejniť');
    expect(await screen.findByRole('button', { name: 'Zverejniť' })).toBeEnabled();
    await press('Zverejniť');

    await publishedSoon();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(2);
    const posts = device.api.requestsTo('POST', '/v1/posts');
    expect(posts).toHaveLength(2);
    for (const sent of posts) {
      expect(await bodyOf(sent)).toEqual({
        text: null,
        workId: null,
        place: null,
        photoIds: [FIRST_MEDIA_ID, SECOND_MEDIA_ID],
      });
    }
    expect(deletesOf(device)).toBe(0);
  });

  it('uploads the photos again after a network failure when the retry says a photo is gone', async () => {
    const device = await photoDevice();
    device.api.on(
      'POST',
      '/v1/posts',
      networkFailure,
      () => problem(404, 'media_not_found'),
      () => json(201, post(NEW_POST_ID)),
    );

    await openNewPost();
    await addPhoto(1);
    await press('Zverejniť');
    expect(await screen.findByRole('button', { name: 'Zverejniť' })).toBeEnabled();
    await press('Zverejniť');
    expect(
      await screen.findByText('Niektorá fotka sa nenašla. Skús príspevok zverejniť znova.'),
    ).toBeTruthy();
    await press('Zverejniť');

    await publishedSoon();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(2);
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[2])).toEqual({
      text: null,
      workId: null,
      place: null,
      photoIds: [SECOND_MEDIA_ID],
    });
    expect(deletesOf(device)).toBe(0);
  });

  it('ignores a remove pressed together with publishing', async () => {
    const device = await photoDevice();
    device.api.on('POST', '/v1/posts', () => problem(429, 'post_limit_reached'));

    await openNewPost();
    await addPhoto(1);
    await addPhoto(2);
    const publish = screen.getByRole('button', { name: 'Zverejniť' });
    const removeFirst = screen.getByRole('button', { name: 'Odobrať fotku 1' });
    await pressTogether(publish, removeFirst);

    expect(await screen.findByText('Dnes už bolo príspevkov dosť. Skús to zajtra.')).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[0])).toEqual({
      text: null,
      workId: null,
      place: null,
      photoIds: [FIRST_MEDIA_ID, SECOND_MEDIA_ID],
    });
    expect(screen.getByLabelText('Vybraná fotka 2')).toBeTruthy();
    expect(screen.getByText('Fotky (nepovinné) 2 / 4')).toBeTruthy();
    expect(deletesOf(device)).toBe(0);
  });

  it('says when the photo library cannot be opened', async () => {
    await photoDevice();
    fakePhotoLibrary.failNext = true;

    await openNewPost();
    await press('Pridať fotku');

    expect(await screen.findByText('Galériu sa nepodarilo otvoriť. Skús to znova.')).toBeTruthy();
  });
});
