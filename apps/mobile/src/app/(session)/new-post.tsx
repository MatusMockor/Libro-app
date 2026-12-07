import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { ApiProblem } from '../../api';
import { BookPicker } from '../../components/home/book-picker';
import { DetailFrame } from '../../components/home/detail-frame';
import { InlineProblem } from '../../components/home/state-views';
import { TextArea } from '../../components/home/text-area';
import { PrimaryButton } from '../../components/primary-button';
import { POST_PLACE_MAX_LENGTH, POST_TEXT_MAX_LENGTH, type BookChoice } from '../../feed/posts';
import { codePointLength } from '../../home/format';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, typography } from '../../theme/tokens';

function codePoints(value: string): number {
  return codePointLength(value.trim());
}

export default function NewPostScreen() {
  const router = useRouter();
  const { home } = useAppServices();
  const submission = useSubmission();
  const [text, setText] = useState('');
  const [place, setPlace] = useState('');
  const [book, setBook] = useState<BookChoice | undefined>(undefined);
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const textLength = codePoints(text);
  const valid =
    textLength > 0 &&
    textLength <= POST_TEXT_MAX_LENGTH &&
    codePoints(place) <= POST_PLACE_MAX_LENGTH;

  return (
    <DetailFrame title={t('feed.newPostTitle')}>
      <Text style={styles.intro}>{t('feed.newPostIntro')}</Text>
      <TextArea
        label={t('feed.postText')}
        value={text}
        onChangeText={setText}
        maxLength={POST_TEXT_MAX_LENGTH}
      />
      <BookPicker selected={book} onSelect={setBook} />
      <TextArea
        label={t('feed.postPlace')}
        value={place}
        onChangeText={setPlace}
        maxLength={POST_PLACE_MAX_LENGTH}
        multiline={false}
      />
      <InlineProblem problem={problem} />
      <PrimaryButton
        label={t('feed.publish')}
        disabled={!valid || submission.busy}
        onPress={() =>
          void submission.run(async () => {
            setProblem(undefined);
            const outcome = await home.posts.create({ text, place, workId: book?.id });
            if (!outcome.ok) {
              setProblem(outcome.problem);
              return;
            }

            router.back();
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
