import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import { spacing } from '../../theme/tokens';
import { ForestSection } from './forest-section';
import { LibrarySection } from './library-section';
import { ReviewsSection } from './reviews-section';
import { SegmentedControl, type Segment } from './segmented-control';

type SectionKey = 'forest' | 'library' | 'reviews';

interface ProfileSectionsProps {
  readonly userId: string;
  readonly own: boolean;
  readonly accessKey?: string;
}

export function ProfileSections({ userId, own, accessKey = '' }: ProfileSectionsProps) {
  const [section, setSection] = useState<SectionKey>('forest');
  const segments: Segment<SectionKey>[] = [
    { key: 'forest', label: t('profile.tabs.forest') },
    ...(own ? [{ key: 'library' as const, label: t('profile.tabs.library') }] : []),
    { key: 'reviews', label: t('profile.tabs.reviews') },
  ];

  return (
    <View style={styles.sections}>
      <SegmentedControl
        label={t('profile.tabs.label')}
        segments={segments}
        selected={section}
        onSelect={setSection}
      />
      <View key={`${section}-${accessKey}`}>
        {section === 'forest' ? (
          <ForestSection owner={own ? { kind: 'me' } : { kind: 'user', userId }} />
        ) : null}
        {section === 'library' && own ? <LibrarySection /> : null}
        {section === 'reviews' ? <ReviewsSection userId={userId} own={own} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.lg,
  },
});
