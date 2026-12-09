import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { MEDIA_ORPHANS, type MediaOrphans } from '../modules/media/index.js';
import { mediaReferencesOf, purgeOrphanedMedia } from './orphaned-media-purge.js';

const logger = new Logger('PurgeOrphanedMedia');

const app = await NestFactory.createApplicationContext(AppModule);

try {
  const report = await purgeOrphanedMedia({
    orphans: app.get<MediaOrphans>(MEDIA_ORPHANS),
    references: mediaReferencesOf(app),
  });
  logger.log(
    `Checked ${String(report.candidates)} media unused for the grace period, kept ${String(report.referenced)} still referenced, deleted ${String(report.deleted)} orphaned media`,
  );
} finally {
  await app.close();
}
