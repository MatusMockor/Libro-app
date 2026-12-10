export const MAX_MEDIA_REFERENCE_CHECKS_PER_CALL = 100;

export interface MediaReferences {
  referencedMedia(mediaIds: readonly string[]): Promise<ReadonlySet<string>>;
}
