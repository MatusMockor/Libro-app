import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { fakeImagePicker } from '../support/fake-image-picker';
import { bodyOf, json, noContent, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp, type Device } from '../support/test-app';
import {
  COUNTED_SESSION,
  MEDIA_ID,
  READING_ID,
  readingSession,
  readingTree,
  serveSession,
  SESSION_ID,
} from './reading-fixtures';

const FINISH = `/v1/readings/${READING_ID}/finish`;
const REVIEW = `/v1/readings/${READING_ID}/review`;
const TREE = `/v1/readings/${READING_ID}/tree`;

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

async function finishedReading(): Promise<Device> {
  const device = await prepareDevice({ signedIn: true });
  device.api.on('GET', TREE, () => json(200, readingTree([COUNTED_SESSION], true)));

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
    device.api.on('POST', FINISH, () =>
      json(200, {
        id: READING_ID,
        workId: readingSession().workId,
        startedAt: '2026-12-07T08:00:00.000Z',
        finishedAt: '2026-12-07T10:00:00.000Z',
      }),
    );
    await renderApp(`/reading-session/${SESSION_ID}`);

    await press('Knihu mám dočítanú');

    expect(await screen.findByText('Kniha je dočítaná')).toBeTruthy();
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
    device.api.on('PUT', REVIEW, () => json(200, {}));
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
    expect(await upload?.clone().text()).toContain('name="file"');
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
      () => noContent(200),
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
    fakeImagePicker.answer = 'fail';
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
});
