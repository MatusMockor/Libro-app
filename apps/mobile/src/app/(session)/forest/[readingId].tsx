import { useLocalSearchParams } from 'expo-router';
import { TreeDetail } from '../../../components/profile/tree-detail';

export default function OwnTreeScreen() {
  const { readingId } = useLocalSearchParams<{ readingId: string }>();

  return <TreeDetail owner={{ kind: 'me' }} readingId={readingId} />;
}
