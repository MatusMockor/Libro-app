import { nextOf, type Page } from '../data/paging';
import type { ProfileSummary } from './profile-types';

export const PROFILE_PAGE_SIZE = 20;

interface SummaryPage {
  readonly items: ProfileSummary[];
  readonly nextOffset: number | null;
}

export function summaryPageOf(page: SummaryPage): Page<ProfileSummary> {
  return { items: page.items, next: nextOf(page.nextOffset) };
}
