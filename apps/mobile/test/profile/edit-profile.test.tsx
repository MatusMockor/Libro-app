import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { editedBytesOf, fakePhotoLibrary } from '../support/fake-photo-library';
import { bodyOf, json, problem } from '../support/fake-api';
import { returnToForeground } from '../support/app-state';
import { press, settleApp, typeInto } from '../support/screen-actions';
import { heldResponse } from '../support/held-response';
import { prepareDevice, renderApp } from '../support/test-app';
import { BOOK, MEDIA_ID, OTHER_BOOK, ownProfile, page, servesOwnProfile } from './profile-fixtures';

const MEDIA = {
  id: MEDIA_ID,
  width: 800,
  height: 800,
  createdAt: '2026-12-07T12:00:00.000Z',
  variants: {
    small: { url: 'http://api.test/small.webp', width: 256, height: 256 },
    medium: { url: 'http://api.test/medium.webp', width: 800, height: 800 },
    large: { url: 'http://api.test/large.webp', width: 800, height: 800 },
  },
  urlsExpireAt: '2026-12-07T13:00:00.000Z',
};

async function editingReader() {
  const device = await prepareDevice({ signedIn: true });
  servesOwnProfile(device.api);
  device.api.on('GET', '/v1/me/forest', () => json(200, page([])));

  return device;
}

describe('edit profile', () => {
  it('saves only what changed and returns to the profile', async () => {
    const device = await editingReader();
    device.api.on('PATCH', '/v1/me/profile', () =>
      json(200, ownProfile({ displayName: 'Mária K.' })),
    );
    await renderApp('/profile');

    await press('Upraviť profil');
    await typeInto('Meno', '  Mária K.  ');
    await typeInto('O mne', '');
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Poézia' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Fantasy' }));
    await press('Uložiť');

    expect(await screen.findByRole('button', { name: 'Upraviť profil' })).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      displayName: 'Mária K.',
      bio: null,
      favouriteGenres: ['classics', 'fantasy'],
    });
  });

  it('keeps a genre the app does not know when other fields change', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', '/v1/me/profile', () =>
      json(200, { ...ownProfile(), favouriteGenres: ['classics', 'cozy_mystery'] }),
    );
    device.api.on('PATCH', '/v1/me/profile', () => json(200, ownProfile()));
    device.api.on('GET', '/v1/me/forest', () => json(200, page([])));
    await renderApp('/profile');

    await press('Upraviť profil');
    await typeInto('O mne', 'Nový text.');
    await press('Uložiť');

    expect(await screen.findByRole('button', { name: 'Upraviť profil' })).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      bio: 'Nový text.',
    });
  });

  it('checks the handle before sending', async () => {
    const device = await editingReader();
    await renderApp('/profile-edit');

    await typeInto('Prezývka', 'a..b');
    await press('Uložiť');

    expect(
      await screen.findByText(
        'Prezývka musí mať 3 až 30 znakov: malé písmená, číslice, bodku alebo podčiarkovník.',
      ),
    ).toBeTruthy();
    expect(device.api.requestsTo('PATCH', '/v1/me/profile')).toHaveLength(0);
  });

  it('shows a taken handle at the field', async () => {
    const device = await editingReader();
    device.api.on('PATCH', '/v1/me/profile', () => problem(409, 'handle_taken'));
    await renderApp('/profile-edit');

    await typeInto('Prezývka', ' Jana.Novakova ');
    await press('Uložiť');

    expect(await screen.findByText('Táto prezývka je už obsadená.')).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      handle: 'jana.novakova',
    });
  });

  it('maps server validation to the fields', async () => {
    const device = await editingReader();
    device.api.on('PATCH', '/v1/me/profile', () =>
      problem(400, 'validation_failed', {
        errors: [{ path: 'favouriteCafe', message: 'Too big', code: 'too_big' }],
      }),
    );
    await renderApp('/profile-edit');

    await typeInto('Obľúbená kaviareň', 'Iná kaviareň');
    await press('Uložiť');

    expect(await screen.findByText('Názov môže mať najviac 100 znakov.')).toBeTruthy();
  });

  it('keeps a value changed on another device when saving an untouched field', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api);
    let loads = 0;
    device.api.on('GET', '/v1/me/profile', () => {
      loads += 1;

      return json(200, ownProfile(loads === 1 ? {} : { bio: 'Text z tabletu.' }));
    });
    device.api.on('PATCH', '/v1/me/profile', () => json(200, ownProfile()));
    await renderApp('/profile-edit');

    await typeInto('Meno', 'Mária K.');
    await press('Zmeniť fotku alebo avatar');
    await press('Späť');

    expect(await screen.findByDisplayValue('Text z tabletu.')).toBeTruthy();
    expect(screen.getByDisplayValue('Mária K.')).toBeTruthy();

    await press('Uložiť');

    await screen.findByRole('button', { name: 'Upraviť profil' });
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      displayName: 'Mária K.',
    });
  });

  it('keeps an edited field through refreshes that change it on the server', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api);
    device.api.on(
      'GET',
      '/v1/me/profile',
      () => json(200, ownProfile()),
      () => json(200, ownProfile({ bio: 'Nový text.' })),
      () => json(200, ownProfile({ bio: 'Text z tabletu.', displayName: 'Mária z tabletu' })),
    );
    device.api.on('PATCH', '/v1/me/profile', () => json(200, ownProfile({ bio: 'Nový text.' })));
    await renderApp('/profile-edit');

    await typeInto('O mne', 'Nový text.');
    await returnToForeground();
    await settleApp();
    await returnToForeground();

    expect(await screen.findByDisplayValue('Mária z tabletu')).toBeTruthy();
    expect(screen.getByDisplayValue('Nový text.')).toBeTruthy();

    await press('Uložiť');

    await screen.findByRole('button', { name: 'Upraviť profil' });
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      bio: 'Nový text.',
    });
  });

  it('freezes the form while saving and stays where the reader went meanwhile', async () => {
    const device = await editingReader();
    const save = heldResponse();
    device.api.on('PATCH', '/v1/me/profile', save.responder);
    await renderApp('/profile');

    await press('Upraviť profil');
    await typeInto('Meno', 'Mária K.');
    await press('Uložiť');

    expect(screen.getByLabelText('Meno')).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Fantasy' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Zmeniť fotku alebo avatar' })).toBeDisabled();

    await press('Späť');
    await press('Hľadať čitateľov');
    await screen.findByLabelText('Meno alebo prezývka');
    save.release(json(200, ownProfile({ displayName: 'Mária K.' })));
    await settleApp();

    expect(screen.getByLabelText('Meno alebo prezývka')).toBeTruthy();
  });

  it('keeps genres the app does not know when the reader changes the genres', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api, {
      favouriteGenres: ['classics', 'cozy_mystery'] as ReturnType<
        typeof ownProfile
      >['favouriteGenres'],
    });
    device.api.on('PATCH', '/v1/me/profile', () => json(200, ownProfile()));
    await renderApp('/profile-edit');

    expect(await screen.findByRole('checkbox', { name: 'Iný žáner' })).toBeChecked();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Fantasy' }));
    await press('Uložiť');

    await screen.findByRole('button', { name: 'Upraviť profil' });
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      favouriteGenres: ['classics', 'cozy_mystery', 'fantasy'],
    });
  });

  it('tells a character the server cannot store from a text that is too long', async () => {
    const device = await editingReader();
    device.api.on('PATCH', '/v1/me/profile', () =>
      problem(400, 'validation_failed', {
        errors: [{ path: 'bio', message: 'Invalid string', code: 'invalid_format' }],
      }),
    );
    await renderApp('/profile-edit');

    await typeInto('O mne', 'Iný text');
    await press('Uložiť');

    expect(await screen.findByText('Text obsahuje znak, ktorý nevieme uložiť.')).toBeTruthy();
    expect(screen.getByLabelText('O mne, Text obsahuje znak, ktorý nevieme uložiť.')).toBeTruthy();
  });

  it('replaces a top book through book search', async () => {
    const device = await editingReader();
    device.api.on('GET', '/v1/books', () =>
      json(200, { items: [BOOK, OTHER_BOOK], nextOffset: null }),
    );
    device.api.on('PATCH', '/v1/me/profile', () => json(200, ownProfile()));
    await renderApp('/profile-edit');

    await press('Pridať knihu');
    await typeInto('Hľadať knihu', 'kafka');

    expect(
      await screen.findByRole('button', { name: `Pridať ${BOOK.title} medzi obľúbené` }),
    ).toBeDisabled();

    await press(`Pridať ${OTHER_BOOK.title} medzi obľúbené`);
    await press(`Odobrať ${BOOK.title}`);
    await press('Uložiť');

    expect(await screen.findByRole('button', { name: 'Upraviť profil' })).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      topBookIds: [OTHER_BOOK.id],
    });
  });
});

describe('avatar', () => {
  it('picks a preset avatar', async () => {
    const device = await editingReader();
    device.api.on('PATCH', '/v1/me/profile', () =>
      json(200, ownProfile({ avatarPreset: 'avatar_02' })),
    );
    await renderApp('/profile-edit');

    await press('Zmeniť fotku alebo avatar');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Avatar 2' }));

    expect(await screen.findByText('Uložené.')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Avatar 2' })).toBeChecked();
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      avatarPreset: 'avatar_02',
    });
  });

  it('uploads the picked photo as a JPEG file part and sets it as the avatar', async () => {
    const device = await editingReader();
    fakePhotoLibrary.next = { uri: 'file:///photos/me.gif', width: 800, height: 800 };
    device.api.on('POST', '/v1/media', () => json(201, MEDIA));
    device.api.on('PATCH', '/v1/me/profile', () =>
      json(
        200,
        ownProfile({ avatar: { variants: MEDIA.variants, urlsExpireAt: MEDIA.urlsExpireAt } }),
      ),
    );
    await renderApp('/profile-avatar');

    await press('Vybrať fotku z galérie');

    expect(await screen.findByText('Uložené.')).toBeTruthy();
    expect(screen.getByTestId('avatar-photo')).toBeTruthy();
    expect(fakePhotoLibrary.launches[0]).toMatchObject({ allowsEditing: true, aspect: [1, 1] });
    expect(fakePhotoLibrary.manipulations).toEqual([
      expect.objectContaining({
        source: 'file:///photos/me.gif',
        resize: undefined,
        saveOptions: { format: 'jpeg', compress: 0.9 },
      }),
    ]);
    const [upload] = device.api.requestsTo('POST', '/v1/media');
    const boundary = upload?.headers.get('Content-Type')?.match(/boundary=(.+)$/)?.[1];
    expect(boundary).toBeDefined();
    const body = new Uint8Array((await upload?.clone().arrayBuffer()) ?? new ArrayBuffer(0));
    expect(latin1(body)).toBe(
      [
        `--${String(boundary)}\r\n`,
        'Content-Disposition: form-data; name="file"; filename="edited-1.jpg"\r\n',
        'Content-Type: image/jpeg\r\n\r\n',
        latin1(editedBytesOf('file:///photos/me.gif')),
        `\r\n--${String(boundary)}--\r\n`,
      ].join(''),
    );
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      avatarMediaId: MEDIA_ID,
    });
  });

  it('scales a large photo down to the largest variant before uploading', async () => {
    const device = await editingReader();
    fakePhotoLibrary.next = { uri: 'file:///photos/wide.jpg', width: 4000, height: 3000 };
    device.api.on('POST', '/v1/media', () => json(201, MEDIA));
    device.api.on('PATCH', '/v1/me/profile', () => json(200, ownProfile()));
    await renderApp('/profile-avatar');

    await press('Vybrať fotku z galérie');

    expect(await screen.findByText('Uložené.')).toBeTruthy();
    expect(fakePhotoLibrary.manipulations[0]?.resize).toEqual({ width: 2048 });
  });

  it('explains a photo that cannot be converted and uploads nothing', async () => {
    const device = await editingReader();
    fakePhotoLibrary.next = { uri: 'file:///photos/broken.heic' };
    fakePhotoLibrary.failManipulation = true;
    await renderApp('/profile-avatar');

    await press('Vybrať fotku z galérie');

    expect(await screen.findByText('Túto fotku nevieme spracovať. Skús inú fotku.')).toBeTruthy();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(0);
  });

  it('sets the uploaded photo again without a second upload after a failed save', async () => {
    const device = await editingReader();
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };
    device.api.on('POST', '/v1/media', () => json(201, MEDIA));
    device.api.on(
      'PATCH',
      '/v1/me/profile',
      () => problem(503, 'service_unavailable'),
      () => json(200, ownProfile()),
    );
    await renderApp('/profile-avatar');

    await press('Vybrať fotku z galérie');
    await press('Skúsiť znova nastaviť fotku');

    expect(await screen.findByText('Uložené.')).toBeTruthy();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(1);
    const saves = device.api.requestsTo('PATCH', '/v1/me/profile');
    expect(saves).toHaveLength(2);
    expect(await bodyOf(saves[1])).toEqual({ avatarMediaId: MEDIA_ID });
    expect(screen.queryByRole('button', { name: 'Skúsiť znova nastaviť fotku' })).toBeNull();
  });

  it('offers setting the uploaded photo again when the avatar screen is reopened', async () => {
    const device = await editingReader();
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };
    device.api.on('POST', '/v1/media', () => json(201, MEDIA));
    device.api.on('PATCH', '/v1/me/profile', () => problem(503, 'service_unavailable'));
    await renderApp('/profile-edit');

    await press('Zmeniť fotku alebo avatar');
    await press('Vybrať fotku z galérie');
    await screen.findByRole('button', { name: 'Skúsiť znova nastaviť fotku' });
    await press('Späť');
    await press('Zmeniť fotku alebo avatar');

    expect(await screen.findByRole('button', { name: 'Skúsiť znova nastaviť fotku' })).toBeTruthy();
  });

  it('offers the retry on a reopened avatar screen when the earlier save fails', async () => {
    const device = await editingReader();
    const upload = heldResponse();
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };
    device.api.on('POST', '/v1/media', upload.responder);
    device.api.on('PATCH', '/v1/me/profile', () => problem(503, 'service_unavailable'));
    await renderApp('/profile-edit');

    await press('Zmeniť fotku alebo avatar');
    await press('Vybrať fotku z galérie');
    await press('Späť');
    await press('Zmeniť fotku alebo avatar');
    upload.release(json(201, MEDIA));

    expect(await screen.findByRole('button', { name: 'Skúsiť znova nastaviť fotku' })).toBeTruthy();
  });

  it('does nothing when picking is cancelled', async () => {
    const device = await editingReader();
    await renderApp('/profile-avatar');

    await press('Vybrať fotku z galérie');

    expect(fakePhotoLibrary.launches).toHaveLength(1);
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(0);
    expect(screen.queryByText('Uložené.')).toBeNull();
  });

  it('explains a photo the server cannot use', async () => {
    const device = await editingReader();
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };
    device.api.on('POST', '/v1/media', () => problem(415, 'unsupported_media_type'));
    await renderApp('/profile-avatar');

    await press('Vybrať fotku z galérie');

    expect(
      await screen.findByText(
        'Túto fotku nevieme spracovať. Skús fotku vo formáte JPEG, PNG alebo WebP.',
      ),
    ).toBeTruthy();
    expect(device.api.requestsTo('PATCH', '/v1/me/profile')).toHaveLength(0);
  });

  it('explains when the gallery cannot be opened', async () => {
    const device = await editingReader();
    fakePhotoLibrary.failNext = true;
    await renderApp('/profile-avatar');

    await press('Vybrať fotku z galérie');

    expect(await screen.findByText('Galériu sa nepodarilo otvoriť. Skús to znova.')).toBeTruthy();
    expect(device.api.requestsTo('POST', '/v1/media')).toHaveLength(0);
  });

  it('removes the avatar', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api, { avatarPreset: 'avatar_05' });
    device.api.on('PATCH', '/v1/me/profile', () => json(200, ownProfile()));
    await renderApp('/profile-avatar');

    await press('Odstrániť fotku aj avatar');

    expect(await screen.findByText('Uložené.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Odstrániť fotku aj avatar' })).toBeNull();
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      avatarMediaId: null,
      avatarPreset: null,
    });
  });
});

function latin1(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes);
}
