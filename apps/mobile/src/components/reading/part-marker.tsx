import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { pageOf } from '../../reading/reading-rules';
import {
  MARKED_PART_KINDS,
  type MarkedPartKind,
  type PartToMark,
} from '../../reading/reading-types';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { OutlineButton } from '../outline-button';
import { PrimaryButton } from '../primary-button';
import { TextButton } from '../text-button';
import { TextField } from '../text-field';
import { ChoiceChip } from './choice-chip';
import { partKindLabel } from './part-labels';

interface PartMarkerProps {
  readonly lastPage: number | undefined;
  readonly disabled: boolean;
  readonly onMark: (part: PartToMark) => Promise<boolean>;
}

interface PartProblems {
  readonly fromPage?: string;
  readonly toPage?: string;
}

export function PartMarker({ lastPage, disabled, onMark }: PartMarkerProps) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<MarkedPartKind>('good');
  const [fromPage, setFromPage] = useState('');
  const [toPage, setToPage] = useState('');
  const [problems, setProblems] = useState<PartProblems>({});

  const start = () => {
    const prefill = lastPage === undefined ? '' : String(lastPage);
    setFromPage(prefill);
    setToPage(prefill);
    setProblems({});
    setOpen(true);
  };

  const save = async () => {
    const from = pageOf(fromPage);
    const to = pageOf(toPage);
    if (!from.ok || !to.ok) {
      setProblems({
        ...(from.ok ? {} : { fromPage: t(from.problem) }),
        ...(to.ok ? {} : { toPage: t(to.problem) }),
      });

      return;
    }

    if (from.page > to.page) {
      setProblems({ toPage: t('reading.errors.partRange') });

      return;
    }

    setProblems({});
    if (await onMark({ kind, fromPage: from.page, toPage: to.page })) {
      setOpen(false);
    }
  };

  if (!open) {
    return (
      <OutlineButton label={t('reading.session.markToggle')} disabled={disabled} onPress={start} />
    );
  }

  return (
    <View style={styles.panel}>
      <Text style={styles.question}>{t('reading.session.markKind')}</Text>
      <View accessibilityRole="radiogroup" style={styles.kinds}>
        {MARKED_PART_KINDS.map((option) => (
          <ChoiceChip
            key={option}
            label={t(partKindLabel(option))}
            selected={kind === option}
            disabled={disabled}
            onPress={() => {
              setKind(option);
            }}
          />
        ))}
      </View>
      <TextField
        label={t('reading.session.fromPage')}
        value={fromPage}
        onChangeText={setFromPage}
        keyboardType="number-pad"
        editable={!disabled}
        error={problems.fromPage}
      />
      <TextField
        label={t('reading.session.toPage')}
        value={toPage}
        onChangeText={setToPage}
        keyboardType="number-pad"
        editable={!disabled}
        error={problems.toPage}
      />
      <PrimaryButton
        label={t('reading.session.saveMark')}
        disabled={disabled}
        onPress={() => void save()}
      />
      <TextButton
        label={t('reading.session.cancelMark')}
        disabled={disabled}
        onPress={() => {
          setOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: spacing.md,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
    padding: spacing.lg,
  },
  question: {
    ...typography.label,
    color: colors.textSecondary,
  },
  kinds: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
