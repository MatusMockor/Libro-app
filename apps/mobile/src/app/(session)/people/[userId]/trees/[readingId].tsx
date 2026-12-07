import { useLocalSearchParams } from 'expo-router';
import { TreeDetail } from '../../../../../components/profile/tree-detail';

export default function PersonTreeScreen() {
  const { userId, readingId } = useLocalSearchParams<{ userId: string; readingId: string }>();

  return <TreeDetail owner={{ kind: 'user', userId }} readingId={readingId} />;
}
