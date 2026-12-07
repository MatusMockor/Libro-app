import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FormMessage } from '../../../../components/form-message';
import { PrimaryButton } from '../../../../components/primary-button';
import { ProfileScreenFrame } from '../../../../components/profile/profile-screen-frame';
import { ProfileTextField } from '../../../../components/profile/profile-text-field';
import { ChoiceList } from '../../../../components/profile/choice-list';
import { CardText } from '../../../../components/profile/card-text';
import { t } from '../../../../i18n';
import { profileMessageOf } from '../../../../profile/profile-problem-messages';
import { exceeds, REPORT_TEXT_MAX_LENGTH } from '../../../../profile/profile-rules';
import type { ReportReason } from '../../../../profile/profile-types';
import { useAppServices } from '../../../../services/app-services-context';
import { useSubmission } from '../../../../services/use-submission';

const REASONS: readonly ReportReason[] = ['spam', 'offensive', 'inappropriate', 'other'];

const REASON_LABELS = {
  spam: 'profile.report.reason.spam',
  offensive: 'profile.report.reason.offensive',
  inappropriate: 'profile.report.reason.inappropriate',
  other: 'profile.report.reason.other',
} as const;

export default function ReportProfileScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { profile } = useAppServices();
  const submission = useSubmission();
  const [reason, setReason] = useState<ReportReason | undefined>(undefined);
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [textError, setTextError] = useState<string | undefined>(undefined);
  const [sent, setSent] = useState(false);

  const submit = (chosen: ReportReason) =>
    submission.run(async () => {
      setMessage(undefined);
      const tooLong = exceeds(text, REPORT_TEXT_MAX_LENGTH);
      setTextError(tooLong ? t('profile.report.textTooLong') : undefined);
      if (tooLong) {
        return;
      }

      const outcome = await profile.social.report(userId, chosen, text);
      if (!outcome.ok) {
        const key = profileMessageOf(outcome.problem);
        setMessage(key === undefined ? undefined : t(key));

        return;
      }

      setSent(true);
    });

  if (sent) {
    return (
      <ProfileScreenFrame title={t('profile.report.title')}>
        <FormMessage tone="info" message={t('profile.report.done')} />
      </ProfileScreenFrame>
    );
  }

  return (
    <ProfileScreenFrame title={t('profile.report.title')}>
      <CardText>{t('profile.report.intro')}</CardText>
      <ChoiceList
        label={t('profile.report.reasons')}
        choices={REASONS.map((key) => ({ key, label: t(REASON_LABELS[key]) }))}
        selected={reason}
        onSelect={setReason}
      />
      <ProfileTextField
        label={t('profile.report.text')}
        value={text}
        onChangeText={setText}
        error={textError}
        multiline
      />
      <FormMessage message={message} />
      <PrimaryButton
        label={t('profile.report.submit')}
        disabled={reason === undefined || submission.busy}
        onPress={() => {
          if (reason === undefined) {
            return;
          }

          void submit(reason);
        }}
      />
    </ProfileScreenFrame>
  );
}
