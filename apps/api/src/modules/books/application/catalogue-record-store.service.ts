import { Inject, Injectable } from '@nestjs/common';
import { EVENT_BUS, type EventBus } from '../../../events/event-bus.js';
import type { CatalogueRecord } from '../domain/catalogue-record.js';
import { BookAddedToCatalogue } from '../events/book-added-to-catalogue.event.js';
import {
  CATALOGUE_RECORD_REPOSITORY,
  type CatalogueRecordRepository,
  type StoredRecord,
} from './catalogue-record-repository.js';

@Injectable()
export class CatalogueRecordStoreService {
  constructor(
    @Inject(CATALOGUE_RECORD_REPOSITORY) private readonly records: CatalogueRecordRepository,
    @Inject(EVENT_BUS) private readonly events: EventBus,
  ) {}

  async store(record: CatalogueRecord): Promise<StoredRecord> {
    const stored = await this.records.store(record);
    if (stored.status === 'existing') {
      return stored;
    }

    await this.events.publish(
      BookAddedToCatalogue.create({ workId: stored.workId, editionIds: stored.editionIds }),
    );

    return stored;
  }
}
