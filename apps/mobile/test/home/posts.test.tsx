import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { bodyOf, json, noContent, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import {
  KRAKATIT,
  MALY_PRINC,
  post,
  postActivity,
  queryOf,
  quietHome,
  uuidFor,
} from './home-fixtures';

const POST_ID = uuidFor('post-1');
const NEW_POST_ID = uuidFor('new-post');

async function postDevice() {
  const device = await prepareDevice({ signedIn: true });
  quietHome(device.api);

  return device;
}

describe('new post', () => {
  it('publishes a post about a book and a place and shows it on home', async () => {
    const device = await postDevice();
    const published = post(NEW_POST_ID, { text: 'Čapek je stále aktuálny.', book: KRAKATIT });
    device.api
      .on('GET', '/v1/books', () => json(200, { items: [KRAKATIT], nextOffset: null }))
      .on('POST', '/v1/posts', () => json(201, published))
      .on(
        'GET',
        '/v1/feed/activity',
        () => json(200, { items: [], nextCursor: null }),
        () => json(200, { items: [postActivity(published)], nextCursor: null }),
      );

    await renderApp();
    await press('Napísať');
    await typeInto('Text', '  Čapek je stále aktuálny.  ');
    await typeInto('Kniha (nepovinné)', 'krakatit');
    await press('Hľadať knihu');
    await press('Krakatit, Karel Čapek');
    await typeInto('Miesto', 'park');
    await press('Zverejniť');

    expect(
      await screen.findByText('Príspevok je zverejnený. Nájdeš ho medzi statusmi.'),
    ).toBeTruthy();
    await press('Späť');

    expect(await screen.findByText('Čapek je stále aktuálny.')).toBeTruthy();
    expect(screen).toHavePathname('/');
    expect(queryOf(device.api.requestsTo('GET', '/v1/books')[0]).get('q')).toBe('krakatit');
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[0])).toEqual({
      text: 'Čapek je stále aktuálny.',
      workId: KRAKATIT.id,
      place: 'park',
      photoIds: [],
    });
  });

  it('loads more books and drops the results when the search changes', async () => {
    const device = await postDevice();
    device.api.on(
      'GET',
      '/v1/books',
      () => json(200, { items: [KRAKATIT], nextOffset: 8 }),
      () => json(200, { items: [MALY_PRINC], nextOffset: null }),
    );

    await renderApp('/new-post');
    await typeInto('Kniha (nepovinné)', 'kniha');
    await press('Hľadať knihu');
    expect(await screen.findByText('Krakatit')).toBeTruthy();
    await press('Načítať ďalšie');

    expect(await screen.findByText('Malý princ')).toBeTruthy();
    expect(queryOf(device.api.requestsTo('GET', '/v1/books')[1]).get('offset')).toBe('8');

    await typeInto('Kniha (nepovinné)', 'iná kniha');

    expect(screen.queryByText('Krakatit')).toBeNull();
    expect(screen.queryByText('Malý princ')).toBeNull();
  });

  it('keeps the draft when the daily limit is reached', async () => {
    const device = await postDevice();
    device.api.on('POST', '/v1/posts', () => problem(429, 'post_limit_reached'));

    await renderApp('/new-post');
    await typeInto('Text', 'Ešte jedna myšlienka');
    await press('Zverejniť');

    expect(await screen.findByText('Dnes už bolo príspevkov dosť. Skús to zajtra.')).toBeTruthy();
    expect(screen.getByDisplayValue('Ešte jedna myšlienka')).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/posts')[0])).toEqual({
      text: 'Ešte jedna myšlienka',
      workId: null,
      place: null,
      photoIds: [],
    });
  });

  it('does not publish an empty post', async () => {
    await postDevice();

    await renderApp('/new-post');

    expect(await screen.findByRole('button', { name: 'Zverejniť' })).toBeDisabled();
  });

  it('counts decomposed letters like the server', async () => {
    await postDevice();

    await renderApp('/new-post');
    await typeInto('Miesto', `  ${'č'.repeat(100)}  `);

    expect(await screen.findByText('100 / 100')).toBeTruthy();
  });
});

describe('reporting a post', () => {
  it('reports a post with a reason and a note', async () => {
    const device = await postDevice();
    device.api
      .on('GET', '/v1/feed/activity', () =>
        json(200, { items: [postActivity(post(POST_ID))], nextCursor: null }),
      )
      .on('POST', '/v1/reports', () => noContent());

    await renderApp();
    await press('Nahlásiť');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Spam alebo reklama' }));
    await typeInto('Poznámka (nepovinné)', ' Reklama na e-shop ');
    await press('Nahlásiť');

    expect(await screen.findByText('Ďakujeme, nahlásenie sme prijali.')).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/reports')[0])).toEqual({
      targetType: 'post',
      targetId: POST_ID,
      reason: 'spam',
      text: 'Reklama na e-shop',
    });
  });

  it('needs a reason before sending', async () => {
    await postDevice();

    await renderApp(`/report-post/${POST_ID}`);

    expect(await screen.findByRole('button', { name: 'Nahlásiť' })).toBeDisabled();
  });

  it('goes home from a report opened without history', async () => {
    const device = await postDevice();
    device.api.on('POST', '/v1/reports', () => noContent());

    await renderApp(`/report-post/${POST_ID}`);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Spam alebo reklama' }));
    await press('Nahlásiť');
    await press('Späť');

    expect(await screen.findByRole('button', { name: 'Napísať' })).toBeTruthy();
    expect(screen).toHavePathname('/');
  });
});
