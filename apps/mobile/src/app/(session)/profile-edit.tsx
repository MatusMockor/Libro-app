import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FormMessage } from '../../components/form-message';
import { OutlineButton } from '../../components/outline-button';
import { PrimaryButton } from '../../components/primary-button';
import { Avatar } from '../../components/profile/avatar';
import { BookRow } from '../../components/profile/book-row';
import { BookSearchPanel } from '../../components/profile/book-search-panel';
import { CardText } from '../../components/profile/card-text';
import { Chip } from '../../components/profile/chip';
import { ChipGroup } from '../../components/profile/chip-group';
import { ProfileScreenFrame } from '../../components/profile/profile-screen-frame';
import { ProfileTextField } from '../../components/profile/profile-text-field';
import { RemoteView } from '../../components/profile/remote-view';
import { SectionTitle } from '../../components/profile/section-title';
import { t } from '../../i18n';
import { GENRES, genreLabel } from '../../profile/labels';
import {
  changesOf,
  fieldErrorsOf,
  formOf,
  hasErrors,
  validate,
  type ProfileFieldErrors,
  type ProfileForm,
} from '../../profile/profile-form';
import { profileMessageOf } from '../../profile/profile-problem-messages';
import { MAX_GENRES, MAX_TOP_BOOKS } from '../../profile/profile-rules';
import type { Genre, OwnProfile } from '../../profile/profile-types';
import { goBackOrToProfile } from '../../profile/navigation';
import { fill } from '../../profile/text-format';
import { useRemote } from '../../profile/use-remote';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { spacing } from '../../theme/tokens';

export default function EditProfileScreen() {
  const { profile } = useAppServices();
  const own = useRemote(useCallback(() => profile.profiles.own(), [profile]));

  return (
    <ProfileScreenFrame title={t('profile.edit.title')}>
      <RemoteView remote={own} failedMessage={t('profile.loadFailed')}>
        {(loaded) => <EditProfileForm profile={loaded} />}
      </RemoteView>
    </ProfileScreenFrame>
  );
}

function EditProfileForm({ profile: current }: { readonly profile: OwnProfile }) {
  const router = useRouter();
  const { profile } = useAppServices();
  const submission = useSubmission();
  const [form, setForm] = useState<ProfileForm>(() => formOf(current));
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [addingBook, setAddingBook] = useState(false);

  const change = <K extends keyof ProfileForm>(field: K, value: ProfileForm[K]) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const toggleGenre = (genre: Genre) => {
    const selected = form.favouriteGenres.includes(genre);
    if (!selected && form.favouriteGenres.length >= MAX_GENRES) {
      return;
    }

    change(
      'favouriteGenres',
      selected
        ? form.favouriteGenres.filter((candidate) => candidate !== genre)
        : [...form.favouriteGenres, genre],
    );
  };

  const save = () =>
    submission.run(async () => {
      setMessage(undefined);
      const invalid = validate(form);
      setErrors(invalid);
      if (hasErrors(invalid)) {
        return;
      }

      const changes = changesOf(form, current);
      if (Object.keys(changes).length === 0) {
        goBackOrToProfile(router);

        return;
      }

      const outcome = await profile.profiles.update(changes);
      if (outcome.ok) {
        goBackOrToProfile(router);

        return;
      }

      const fieldErrors = fieldErrorsOf(outcome.problem);
      setErrors(fieldErrors);
      if (hasErrors(fieldErrors)) {
        return;
      }

      const key = profileMessageOf(outcome.problem);
      setMessage(key === undefined ? undefined : t(key));
    });

  const errorOf = (field: keyof ProfileFieldErrors) => {
    const key = errors[field];

    return key === undefined ? undefined : t(key);
  };

  return (
    <View style={styles.form}>
      <View style={styles.avatar}>
        <Avatar
          avatar={current.avatar}
          preset={current.avatarPreset}
          name={current.displayName ?? current.handle}
          size="large"
        />
        <OutlineButton
          label={t('profile.edit.changeAvatar')}
          onPress={() => {
            router.push('/profile-avatar');
          }}
        />
      </View>
      <ProfileTextField
        label={t('profile.edit.handle')}
        value={form.handle}
        onChangeText={(value) => {
          change('handle', value);
        }}
        autoCapitalize="none"
        error={errorOf('handle')}
        hint={t('profile.edit.handleHint')}
      />
      <ProfileTextField
        label={t('profile.edit.displayName')}
        value={form.displayName}
        onChangeText={(value) => {
          change('displayName', value);
        }}
        autoCapitalize="words"
        error={errorOf('displayName')}
      />
      <ProfileTextField
        label={t('profile.edit.bio')}
        value={form.bio}
        onChangeText={(value) => {
          change('bio', value);
        }}
        error={errorOf('bio')}
        multiline
      />
      <ProfileTextField
        label={t('profile.favouriteQuote')}
        value={form.favouriteQuote}
        onChangeText={(value) => {
          change('favouriteQuote', value);
        }}
        error={errorOf('favouriteQuote')}
        multiline
      />
      <ProfileTextField
        label={t('profile.favouriteCafe')}
        value={form.favouriteCafe}
        onChangeText={(value) => {
          change('favouriteCafe', value);
        }}
        error={errorOf('favouriteCafe')}
      />
      <View style={styles.block}>
        <SectionTitle title={t('profile.genres')} />
        <CardText tone="muted">{t('profile.edit.genresHint')}</CardText>
        <ChipGroup>
          {GENRES.map((genre) => {
            const label = genreLabel(genre);

            return label === undefined ? null : (
              <Chip
                key={genre}
                label={t(label)}
                selected={form.favouriteGenres.includes(genre)}
                onPress={() => {
                  toggleGenre(genre);
                }}
              />
            );
          })}
        </ChipGroup>
      </View>
      <View style={styles.block}>
        <SectionTitle title={t('profile.topBooks')} />
        <CardText tone="muted">{t('profile.edit.topBooksHint')}</CardText>
        {form.topBooks.map((book) => (
          <BookRow
            key={book.id}
            book={book}
            action={{
              label: t('library.removeShort'),
              accessibilityLabel: fill('profile.edit.removeBook', { title: book.title }),
              onPress: () => {
                change(
                  'topBooks',
                  form.topBooks.filter((candidate) => candidate.id !== book.id),
                );
              },
            }}
          />
        ))}
        {form.topBooks.length >= MAX_TOP_BOOKS ? (
          <CardText tone="muted">{t('profile.edit.topBooksFull')}</CardText>
        ) : null}
        {form.topBooks.length < MAX_TOP_BOOKS && !addingBook ? (
          <OutlineButton
            label={t('profile.edit.addBook')}
            onPress={() => {
              setAddingBook(true);
            }}
          />
        ) : null}
        {form.topBooks.length < MAX_TOP_BOOKS && addingBook ? (
          <BookSearchPanel
            actionLabel={t('profile.edit.addShort')}
            actionAccessibilityKey="profile.edit.addBookTitle"
            pickedLabel={t('profile.edit.picked')}
            isPicked={(book) => form.topBooks.some((picked) => picked.id === book.id)}
            onPick={(book) => {
              change('topBooks', [...form.topBooks, book]);
              setAddingBook(false);
            }}
          />
        ) : null}
      </View>
      <FormMessage message={message} />
      <PrimaryButton
        label={t('profile.edit.save')}
        disabled={submission.busy}
        onPress={() => void save()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
  avatar: {
    alignItems: 'center',
    gap: spacing.md,
  },
  block: {
    gap: spacing.sm,
  },
});
