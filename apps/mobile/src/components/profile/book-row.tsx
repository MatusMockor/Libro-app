import { StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import { authorsOf } from '../../profile/text-format';
import type { TopBook } from '../../profile/profile-types';
import { spacing } from '../../theme/tokens';
import { Card } from './card';
import { CardText } from './card-text';
import { SmallButton } from './small-button';

export interface BookRowAction {
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
}

interface BookRowProps {
  readonly book: TopBook | null;
  readonly detail?: string;
  readonly onPress?: () => void;
  readonly action?: BookRowAction;
}

export function BookRow({ book, detail = '', onPress, action }: BookRowProps) {
  const title = book?.title ?? t('profile.unknownBook');

  return (
    <Card accessibilityLabel={title} {...(onPress === undefined ? {} : { onPress })}>
      <View style={styles.row}>
        <View style={styles.text}>
          <CardText tone="title">{title}</CardText>
          <CardText>{book === null ? '' : authorsOf(book)}</CardText>
          <CardText tone="muted">{detail}</CardText>
        </View>
        {action === undefined ? null : <SmallButton {...action} />}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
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
