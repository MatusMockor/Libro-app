import { useState } from 'react';
import { FormMessage } from '../../components/form-message';
import { BookSearchPanel } from '../../components/profile/book-search-panel';
import { ProfileScreenFrame } from '../../components/profile/profile-screen-frame';
import { t } from '../../i18n';
import { profileMessageOf } from '../../profile/profile-problem-messages';
import type { BookSummary } from '../../profile/profile-types';
import { usePendingItems } from '../../profile/use-pending-items';
import { useAppServices } from '../../services/app-services-context';

export default function LibraryAddScreen() {
  const { library } = useAppServices();
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState<string | undefined>(undefined);
  const pending = usePendingItems();

  const add = (book: BookSummary) =>
    pending.run(book.id, async () => {
      setMessage(undefined);
      const outcome = await library.wantToRead(book.id);
      if (!outcome.ok) {
        const key = profileMessageOf(outcome.problem);
        setMessage(key === undefined ? undefined : t(key));

        return;
      }

      setAdded((current) => new Set([...current, book.id]));
    });

  return (
    <ProfileScreenFrame title={t('library.addTitle')}>
      <FormMessage message={message} />
      <BookSearchPanel
        actionLabel={t('profile.edit.addShort')}
        actionAccessibilityKey="library.addBook"
        pickedLabel={t('library.added')}
        isPicked={(book) => added.has(book.id)}
        isPending={(book) => pending.isPending(book.id)}
        onPick={(book) => void add(book)}
      />
    </ProfileScreenFrame>
  );
}
