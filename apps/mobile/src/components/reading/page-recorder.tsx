import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import { pageOf } from '../../reading/reading-rules';
import { spacing } from '../../theme/tokens';
import { OutlineButton } from '../outline-button';
import { TextField } from '../text-field';

interface PageRecorderProps {
  readonly paused: boolean;
  readonly disabled: boolean;
  readonly onRecord: (page: number) => Promise<boolean>;
}

export function PageRecorder({ paused, disabled, onRecord }: PageRecorderProps) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | undefined>(undefined);

  const record = async () => {
    const input = pageOf(text);
    if (!input.ok) {
      setProblem(t(input.problem));

      return;
    }

    setProblem(undefined);
    if (await onRecord(input.page)) {
      setText((current) => (current === text ? '' : current));
    }
  };

  return (
    <View style={styles.recorder}>
      <TextField
        label={t('reading.session.pageField')}
        value={text}
        onChangeText={setText}
        keyboardType="number-pad"
        editable={!disabled}
        error={problem}
        hint={paused ? t('reading.session.pausedHint') : undefined}
      />
      <OutlineButton
        label={t('reading.session.recordPage')}
        disabled={disabled || paused}
        onPress={() => void record()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  recorder: {
    gap: spacing.sm,
  },
});
