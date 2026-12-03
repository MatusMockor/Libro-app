export interface ContentModeration {
  ownerVisibleTo(viewerId: string, contentId: string): Promise<string | undefined>;
  remove(contentId: string): Promise<boolean>;
}
