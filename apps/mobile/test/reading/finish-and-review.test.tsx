import { describe, expect, it } from '@jest/globals';
import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { fakePhotoLibrary } from '../support/fake-photo-library';
import {
  bodyOf,
  formFieldOf,
  HeldResponse,
  json,
  networkFailure,
  noContent,
  problem,
} from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp, type Device } from '../support/test-app';
import {
  BOOK,
  COUNTED_SESSION,
  MEDIA_ID,
  PICKED_PHOTO,
  PICKED_PHOTO_BYTES,
  PICKED_PHOTO_FILE_NAME,
  READING_ID,
  readingSession,
  readingTree,
  serveSession,
  SESSION_ID,
} from './reading-fixtures';

const FINISH = `/v1/readings/${READING_ID}/finish`;
const REVIEW = `/v1/readings/${READING_ID}/review`;
const TREE = `/v1/readings/${READING_ID}/tree`;
const UPLOADED = `/v1/media/${MEDIA_ID}`;

const MEDIA = {
  id: MEDIA_ID,
  width: 1200,
  height: 1600,
  createdAt: '2026-12-07T10:05:00.000Z',
  variants: {
    small: { url: 'http://api.test/v1/media/files/s.webp', width: 192, height: 256 },
    medium: { url: 'http://api.test/v1/media/files/m.webp', width: 810, height: 1080 },
    large: { url: 'http://api.test/v1/media/files/l.webp', width: 1200, height: 1600 },
  },
  urlsExpireAt: '2026-12-07T11:05:00.000Z',
};

function savedReview(overrides: Record<string, unknown> = {}) {
  return {
    readingId: READING_ID,
    readerId: '0b7e7f5c-4a8e-4c43-9a51-2f1c0f3f4a10',
    reader: null,
    book: BOOK,
    rating: 4,
    text: 'Krásna a smutná.',
    finishedAt: '2026-12-07T10:00:00.000Z',
    createdAt: '2026-12-07T10:05:00.000Z',
    updatedAt: '2026-12-07T10:05:00.000Z',
    photo: null,
    ...overrides,
  };
}

async function finishedReading(): Promise<Device> {
  const device = await prepareDevice({ signedIn: true });
  device.api.on('GET', TREE, () => json(200, readingTree([COUNTED_SESSION], true)));
  device.api.on('GET', REVIEW, () => problem(404, 'review_not_found'));
  fakePhotoLibrary.offer(PICKED_PHOTO, PICKED_PHOTO_BYTES);

  return device;
}

async function chooseStars(count: number): Promise<void> {
  await fireEvent.press(
    await screen.findByRole('radio', { name: `Hodnotenie ${String(count)} z 5` }),
  );
}

describe('finishing a book', () => {
  it('finishes the book from the session summary and shows the fruits', async () => {
    const device = await prepareDevice({ signedIn: true });
    serveSession(
      device.api,
      readingSession({ status: 'ended', activeSeconds: 1800 }),
      readingTree([COUNTED_SESSION]),
    );
    device.api.on('POST', FINISH, () => {
      device.api.on('GET', TREE, () => json(200, readingTree([COUNTED_SESSION], true)));

      return json(200, {
        id: READING_ID,
        workId: readingSession().workId,
        startedAt: '2026-12-07T08:00:00.000Z',
        finishedAt: '2026-12-07T10:00:00.000Z',
      });
    });
    device.api.on('GET', REVIEW, () => problem(404, 'review_not_found'));
    await renderApp(`/reading-session/${SESSION_ID}`);

    await press('Knihu mám dočítanú');

    expect(await screen.findByRole('button', { name: 'Uložiť recenziu' })).toBeEnabled();
    expect(screen.getByText('Na strome dozreli plody. Chceš knihu ohodnotiť?')).toBeTruthy();
    expect(screen.getByRole('image', { name: 'Strom: malý stromček' })).toBeTruthy();
    expect(screen).toHavePathname(`/reading-finished/${READING_ID}`);
    expect(device.api.requestsTo('POST', FINISH)).toHaveLength(1);
  });

  it('explains that an open session must end first', async () => {
    const device = await prepareDevice({ signedIn: true });
    serveSession(
      device.api,
      readingSession({ status: 'ended', activeSeconds: 1800 }),
      readingTree([COUNTED_SESSION]),
    );
    device.api.on('POST', FINISH, () => problem(409, 'reading_session_open'));
    await renderApp(`/reading-session/${SESSION_ID}`);

    await press('Knihu mám dočítanú');

    expect(await screen.findByText('Knihu dočítaš, keď ukončíš otvorené sedenie.')).toBeTruthy();
  });
});

describe('review', () => {
  it('saves stars, text and a photo of the book, then returns to the read tab', async () => {
    const device = await finishedReading();
    device.api.on('POST', '/v1/media', () => json(201, MEDIA));
    device.api.on('PUT', REVIEW, () => json(200, savedReview()));
    device.api.on('GET', '/v1/reading-sessions/current', () =>
      problem(404, 'reading_session_not_found'),
    );
    await renderApp(`/reading-finished/${READING_ID}`);

    await chooseStars(4);
    await typeInto('Pár slov o knihe (nepovinné)', '  Krásna a smutná.  ');
    await press('Pridať fotku knihy');
    expect(await screen.findByLabelText('Vybraná fotka knihy')).toBeTruthy();
    await press('Uložiť recenziu');

    expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
    expect(screen).toHavePathname('/read');
    const [upload] = device.api.requestsTo('POST', '/v1/media');
    expect(upload?.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
    const file = await formFieldOf(upload, 'file');
    expect(file).toBeInstanceOf(Blob);
    expect((file as File).name).toBe(PICKED_PHOTO_FILE_NAME);
    expect((file as File).type).toBe(PICKED_PHOTO.mimeType);
    expect(new Uint8Array(await (file as File).arrayBuffer())).toEqual(PICKED_PHOTO_BYTES);
    expect(fakePhotoLibrary.launches).toEqual([
      { mediaTypes: ['images'], quality: 0.85, preferredAssetRepresentationMode: 'compatible' },
    ]);
    expect(fakePhotoLibrary.manipulations).toHaveLength(0);
    expect(await bodyOf(device.api.requestsTo('PUT', REVIEW)[0])).toEqual({
      rating: 4,
      text: 'Krásna a smutná.',
      photoId: MEDIA_ID,
    });
  });

  it('needs the stars before saving', async () => {
    const device = await finishedReading();
    await renderApp(`/reading-finished/${READING_ID}`);

    await press('Uložiť recenziu');

    expect(await screen.findByText('Vyber počet hviezdičiek.')).toBeTruthy();
    expect(device.api.requestsTo('PUT', REVIEW)).toHaveLength(0);
  });

  it('keeps the review when the photo is refused and reuses an uploaded photo on retry', async () => {
    const device = await finishedReading();
    device.api.on(
      'POST',
      '/v1/media',
      () => problem(415, 'unsupported_media_type'),
      () => json(201, MEDIA),
    );
    device.api.on(
      'PUT',
      REVIEW,
      () => problem(503, 'service_unavailable'),
      () => json(200, savedReview({ rating: 5, text: null })),
    );
    await renderApp(`/reading-finished/${READING_ID}`);

    await chooseStars(5);
    await press('Pridať fotku knihy');
    await press('Uložiť recenziu');
    expect(
      await screen.findByText('Tento formát fotky nepodporujeme. Vyber JPEG, PNG alebo WebP.'),
    ).toBeTruthy();
    await press('Uložiť recenziu');
    expect(await screen.findByText('Niečo sa pokazilo. Skús to znova.')).toBeTruthy();
    await press('Uložiť recenziu');

    expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(2);
    expect(device.api.requestsTo('PUT', REVIEW)).toHaveLength(2);
  });

  it('tells when the photo library could not be opened', async () => {
    await finishedReading();
    fakePhotoLibrary.failNext = true;
    await renderApp(`/reading-finished/${READING_ID}`);

    await press('Pridať fotku knihy');

    expect(await screen.findByText('Fotku sa nepodarilo vybrať. Skús to znova.')).toBeTruthy();
    expect(screen.queryByLabelText('Vybraná fotka knihy')).toBeNull();
  });

  it('lets the reader skip the review', async () => {
    const device = await finishedReading();
    await renderApp(`/reading-finished/${READING_ID}`);

    await press('Teraz nie');

    expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
    expect(device.api.requestsTo('PUT', REVIEW)).toHaveLength(0);
  });

  it('opens a saved review and keeps its text and photo when only the stars change', async () => {
    const device = await finishedReading();
    device.api.on('GET', REVIEW, () =>
      json(200, savedReview({ photo: { mediaId: MEDIA_ID, ...photoOf(MEDIA) } })),
    );
    device.api.on('PUT', REVIEW, () => json(200, savedReview({ rating: 5 })));
    await renderApp(`/reading-finished/${READING_ID}`);

    expect(await screen.findByDisplayValue('Krásna a smutná.')).toBeTruthy();
    expect(screen.getByLabelText('Vybraná fotka knihy')).toBeTruthy();
    await chooseStars(5);
    await press('Uložiť recenziu');

    expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(0);
    expect(await bodyOf(device.api.requestsTo('PUT', REVIEW)[0])).toEqual({
      rating: 5,
      text: 'Krásna a smutná.',
      photoId: MEDIA_ID,
    });
  });

  it('offers no review form for a reading that is not finished', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', TREE, () => json(200, readingTree([COUNTED_SESSION], false)));
    device.api.on('GET', REVIEW, () => problem(404, 'review_not_found'));
    await renderApp(`/reading-finished/${READING_ID}`);

    expect(await screen.findByText('Recenziu napíšeš po dočítaní knihy.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pridať fotku knihy' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Uložiť recenziu' })).toBeNull();
  });

  it('locks the review while it is being saved', async () => {
    const device = await finishedReading();
    const upload = new HeldResponse();
    device.api.on('POST', '/v1/media', upload.respond);
    device.api.on('PUT', REVIEW, () => json(200, savedReview()));
    await renderApp(`/reading-finished/${READING_ID}`);

    await chooseStars(4);
    await press('Pridať fotku knihy');
    await screen.findByLabelText('Vybraná fotka knihy');
    await press('Uložiť recenziu');

    expect(screen.getByLabelText('Pár slov o knihe (nepovinné)').props.editable).toBe(false);
    await chooseStars(2);
    await press('Teraz nie');
    await press('Vybrať inú fotku');
    expect(screen).toHavePathname(`/reading-finished/${READING_ID}`);
    expect(fakePhotoLibrary.launches).toHaveLength(1);
    await act(async () => {
      await upload.release(json(201, MEDIA));
    });

    expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('PUT', REVIEW)[0])).toEqual({
      rating: 4,
      text: null,
      photoId: MEDIA_ID,
    });
    expect(device.api.requestsTo('DELETE', UPLOADED)).toHaveLength(0);
  });

  it('does not publish the review when the reader left while the photo was uploading', async () => {
    const device = await finishedReading();
    const upload = new HeldResponse();
    device.api.on('POST', '/v1/media', upload.respond);
    device.api.on('GET', '/v1/reading-sessions/current', () =>
      problem(404, 'reading_session_not_found'),
    );
    await renderApp(`/reading-finished/${READING_ID}`);

    await chooseStars(4);
    await press('Pridať fotku knihy');
    await screen.findByLabelText('Vybraná fotka knihy');
    await press('Uložiť recenziu');
    await act(async () => {
      router.navigate('/read');
      await Promise.resolve();
    });
    expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
    await act(async () => {
      await upload.release(json(201, MEDIA));
    });

    expect(device.api.requestsTo('PUT', REVIEW)).toHaveLength(0);
    expect(device.api.requestsTo('DELETE', UPLOADED)).toHaveLength(1);
  });

  it('deletes the uploaded photo when the reader gives up after the review was refused', async () => {
    const device = await finishedReading();
    device.api.on('POST', '/v1/media', () => json(201, MEDIA));
    device.api.on('PUT', REVIEW, () => problem(404, 'media_not_found'));
    device.api.on('DELETE', UPLOADED, () => noContent());
    device.api.on('GET', '/v1/reading-sessions/current', () =>
      problem(404, 'reading_session_not_found'),
    );
    await renderApp(`/reading-finished/${READING_ID}`);

    await chooseStars(4);
    await press('Pridať fotku knihy');
    await screen.findByLabelText('Vybraná fotka knihy');
    await press('Uložiť recenziu');
    expect(await screen.findByRole('button', { name: 'Uložiť recenziu' })).toBeEnabled();
    expect(device.api.requestsTo('DELETE', UPLOADED)).toHaveLength(0);
    await press('Teraz nie');

    expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
    expect(device.api.requestsTo('DELETE', UPLOADED)).toHaveLength(1);
  });

  it.each([
    ['a network failure', networkFailure],
    ['a server error', () => problem(500, 'internal_error')],
  ])(
    'keeps the uploaded photo when it is unknown whether the review was saved after %s',
    async (_, failure) => {
      const device = await finishedReading();
      device.api.on('POST', '/v1/media', () => json(201, MEDIA));
      device.api.on('PUT', REVIEW, failure);
      device.api.on('GET', '/v1/reading-sessions/current', () =>
        problem(404, 'reading_session_not_found'),
      );
      await renderApp(`/reading-finished/${READING_ID}`);

      await chooseStars(4);
      await press('Pridať fotku knihy');
      await screen.findByLabelText('Vybraná fotka knihy');
      await press('Uložiť recenziu');
      expect(await screen.findByRole('button', { name: 'Uložiť recenziu' })).toBeEnabled();
      await press('Teraz nie');

      expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
      expect(device.api.requestsTo('DELETE', UPLOADED)).toHaveLength(0);
    },
  );

  it('shows that the review is being saved', async () => {
    const device = await finishedReading();
    const saved = new HeldResponse();
    device.api.on('PUT', REVIEW, saved.respond);
    device.api.on('GET', '/v1/reading-sessions/current', () =>
      problem(404, 'reading_session_not_found'),
    );
    await renderApp(`/reading-finished/${READING_ID}`);

    await chooseStars(5);
    await press('Uložiť recenziu');

    expect(await screen.findByRole('button', { name: 'Ukladám recenziu…' })).toBeDisabled();
    await act(async () => {
      await saved.release(json(200, savedReview({ rating: 5 })));
    });
    expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
  });

  it('names the problem of a too long review on the text field', async () => {
    await finishedReading();
    await renderApp(`/reading-finished/${READING_ID}`);

    await chooseStars(3);
    await typeInto('Pár slov o knihe (nepovinné)', 'a'.repeat(1001));
    await press('Uložiť recenziu');

    expect(
      await screen.findByLabelText(
        'Pár slov o knihe (nepovinné), Recenzia môže mať najviac 1000 znakov.',
      ),
    ).toBeTruthy();
  });
});

function photoOf(media: typeof MEDIA) {
  return { width: media.width, height: media.height, variants: media.variants };
}
