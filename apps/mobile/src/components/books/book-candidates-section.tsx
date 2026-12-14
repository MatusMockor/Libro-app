import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  FEW_LOCAL_RESULTS,
  type BookCandidate,
  type CatalogueBook,
} from '../../books/book-candidates';
import { candidateAdoptMessage, candidateSearchMessage } from '../../books/candidate-problems';
import { useBookCandidates } from '../../books/use-book-candidates';
import { fill, joinList } from '../../data/format';
import { t, type MessageKey } from '../../i18n';
import { colors, spacing } from '../../theme/tokens';
import { FormMessage } from '../form-message';
import { OutlineButton } from '../outline-button';
import { Card } from '../profile/card';
import { CardText } from '../profile/card-text';
import { SectionTitle } from '../profile/section-title';
import { SmallButton } from '../profile/small-button';
import { StateMessage } from '../profile/state-message';

export interface LocalResults {
  readonly count: number;
  readonly complete: boolean;
}

interface BookCandidatesSectionProps {
  readonly query: string;
  readonly local: LocalResults | undefined;
  readonly actionLabel?: string;
  readonly pickedLabel?: string;
  readonly accessibilityLabelOf?: (title: string) => string;
  readonly disabled?: boolean;
  readonly isPicked?: (book: CatalogueBook) => boolean;
  readonly isPending?: (book: CatalogueBook) => boolean;
  readonly onPick: (book: CatalogueBook) => void;
  readonly onAdoptingChange?: (adopting: boolean) => void;
}

const IGNORE_ADOPTING = (): void => undefined;

export function BookCandidatesSection({
  query,
  local,
  actionLabel = t('books.candidates.pick'),
  pickedLabel = actionLabel,
  accessibilityLabelOf = (title) => fill('books.candidates.pickLabel', { title }),
  disabled = false,
  isPicked = () => false,
  isPending = () => false,
  onPick,
  onAdoptingChange = IGNORE_ADOPTING,
}: BookCandidatesSectionProps) {
  const candidates = useBookCandidates(query, onPick);
  const { list, pick, load } = candidates;
  const adopting = pick.isbn13 !== undefined;

  useEffect(() => {
    onAdoptingChange(adopting);

    return () => {
      onAdoptingChange(false);
    };
  }, [adopting, onAdoptingChange]);
  const shouldLoad =
    local?.complete === true && local.count < FEW_LOCAL_RESULTS && list.status === 'idle';

  useEffect(() => {
    if (shouldLoad) {
      load();
    }
  }, [shouldLoad, load]);

  if (local === undefined || list.status === 'off' || shouldLoad) {
    return null;
  }

  if (list.status === 'idle') {
    return <OutlineButton label={t('books.candidates.searchMore')} onPress={load} />;
  }

  return (
    <View style={styles.section}>
      <SectionTitle title={t('books.candidates.title')} />
      {list.status === 'loading' ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
      ) : null}
      {list.status === 'failed' ? (
        <StateMessage
          message={textOf(candidateSearchMessage(list.problem)) ?? ''}
          actionLabel={t('books.candidates.retry')}
          onAction={load}
        />
      ) : null}
      {list.status === 'loaded' && list.items.length === 0 ? (
        <StateMessage message={t('books.candidates.empty')} />
      ) : null}
      {list.status === 'loaded'
        ? list.items.map((candidate) => {
            const book = candidates.adopted(candidate);
            const picked = book !== undefined && isPicked(book);
            const adopting = pick.isbn13 === candidate.isbn13;

            return (
              <CandidateRow
                key={candidate.isbn13}
                candidate={candidate}
                label={labelOf({ adopting, picked, actionLabel, pickedLabel })}
                accessibilityLabel={accessibilityLabelOf(candidate.title)}
                disabled={
                  disabled ||
                  picked ||
                  pick.isbn13 !== undefined ||
                  (book !== undefined && isPending(book))
                }
                onPress={() => {
                  candidates.choose(candidate);
                }}
              />
            );
          })
        : null}
      <FormMessage
        message={
          pick.problem === undefined ? undefined : textOf(candidateAdoptMessage(pick.problem))
        }
      />
    </View>
  );
}

function labelOf({
  adopting,
  picked,
  actionLabel,
  pickedLabel,
}: {
  readonly adopting: boolean;
  readonly picked: boolean;
  readonly actionLabel: string;
  readonly pickedLabel: string;
}): string {
  if (adopting) {
    return t('books.candidates.adding');
  }

  return picked ? pickedLabel : actionLabel;
}

function textOf(key: MessageKey | undefined): string | undefined {
  return key === undefined ? undefined : t(key);
}

interface CandidateRowProps {
  readonly candidate: BookCandidate;
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly disabled: boolean;
  readonly onPress: () => void;
}

function CandidateRow({
  candidate,
  label,
  accessibilityLabel,
  disabled,
  onPress,
}: CandidateRowProps) {
  const edition =
    candidate.publishedYear === null
      ? fill('books.candidates.language', { language: candidate.language.toUpperCase() })
      : fill('books.candidates.edition', {
          language: candidate.language.toUpperCase(),
          year: candidate.publishedYear,
        });

  return (
    <Card accessibilityLabel={candidate.title}>
      <View style={styles.row}>
        <View style={styles.text}>
          <CardText tone="title">{candidate.title}</CardText>
          <CardText>{joinList(candidate.authors.map((author) => author.name))}</CardText>
          <CardText tone="muted">{edition}</CardText>
        </View>
        <SmallButton
          label={label}
          accessibilityLabel={accessibilityLabel}
          disabled={disabled}
          onPress={onPress}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
});
