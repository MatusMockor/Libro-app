import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { ApiProblem } from '../../api';
import { BookPicker } from '../../components/home/book-picker';
import { DetailFrame } from '../../components/home/detail-frame';
import { PostPhotoPicker } from '../../components/home/post-photo-picker';
import { InlineProblem } from '../../components/home/state-views';
import { TextArea } from '../../components/home/text-area';
import { FormMessage } from '../../components/form-message';
import { PrimaryButton } from '../../components/primary-button';
import { POST_PLACE_MAX_LENGTH, POST_TEXT_MAX_LENGTH, type BookChoice } from '../../feed/posts';
import { usePostPhotos } from '../../feed/use-post-photos';
import { textLength } from '../../home/format';
import { t } from '../../i18n';
import { useFocusVisit } from '../../navigation/use-focus-visit';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, typography } from '../../theme/tokens';

export default function NewPostScreen() {
  const { home } = useAppServices();
  const submission = useSubmission();
  const [text, setText] = useState('');
  const [place, setPlace] = useState('');
  const [book, setBook] = useState<BookChoice | undefined>(undefined);
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const [published, setPublished] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const photos = usePostPhotos();
  const beginVisit = useFocusVisit();
  const locked = submission.busy;

  const publish = async () => {
    setProblem(undefined);
    const outcome = await photos.publish(beginVisit(), (photoIds) =>
      home.posts.create({ text, place, workId: book?.id, photoIds }),
    );
    if (outcome === undefined) {
      return;
    }

    if (!outcome.ok) {
      setProblem(outcome.problem);
      return;
    }

    setPublished(true);
  };

  if (published) {
    return (
      <DetailFrame title={t('feed.newPostTitle')}>
        <FormMessage message={t('feed.published')} tone="info" />
      </DetailFrame>
    );
  }

  const textCount = textLength(text);
  const valid =
    (textCount > 0 || photos.photos.length > 0) &&
    textCount <= POST_TEXT_MAX_LENGTH &&
    textLength(place) <= POST_PLACE_MAX_LENGTH;

  return (
    <DetailFrame title={t('feed.newPostTitle')}>
      <Text style={styles.intro}>{t('feed.newPostIntro')}</Text>
      <TextArea
        label={t('feed.postText')}
        value={text}
        onChangeText={(next) => {
          if (!locked) {
            setText(next);
          }
        }}
        maxLength={POST_TEXT_MAX_LENGTH}
      />
      <PostPhotoPicker
        photos={photos.photos}
        canAdd={photos.canAdd}
        disabled={locked}
        onAdd={() =>
          void submission.run(async () => {
            setProblem(undefined);
            setProblem(await photos.pick());
          })
        }
        onRemove={(key) =>
          void submission.run(() => {
            photos.remove(key);

            return Promise.resolve();
          })
        }
      />
      <BookPicker
        selected={book}
        onSelect={(next) => {
          if (!locked) {
            setBook(next);
          }
        }}
      />
      <TextArea
        label={t('feed.postPlace')}
        value={place}
        onChangeText={(next) => {
          if (!locked) {
            setPlace(next);
          }
        }}
        maxLength={POST_PLACE_MAX_LENGTH}
        multiline={false}
      />
      <InlineProblem problem={problem} />
      <PrimaryButton
        label={publishing ? t('feed.publishing') : t('feed.publish')}
        disabled={!valid || locked}
        onPress={() =>
          void submission.run(async () => {
            setPublishing(true);
            try {
              await publish();
            } finally {
              setPublishing(false);
            }
          })
        }
      />
    </DetailFrame>
  );
}

const styles = StyleSheet.create({
  intro: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
