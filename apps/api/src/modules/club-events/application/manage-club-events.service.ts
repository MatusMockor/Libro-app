import { Inject, Injectable } from '@nestjs/common';
import { EVENT_BUS, type EventBus } from '../../../events/event-bus.js';
import { RequestValidationException } from '../../../http/problem-details/request-validation.exception.js';
import {
  changesWithPhotoOwner,
  withPhotoOwner,
  type ClubEvent,
  type ClubEventChanges,
  type ClubEventDetails,
} from '../domain/club-event.js';
import { ClubEventCancelled } from '../events/club-event-cancelled.event.js';
import { ClubEventPublished } from '../events/club-event-published.event.js';
import { ClubEventCancelledException } from './club-event-cancelled.exception.js';
import { ClubEventInputsService } from './club-event-inputs.service.js';
import { ClubEventLookupService } from './club-event-lookup.service.js';
import { ClubEventManagersService } from './club-event-managers.service.js';
import { ClubEventNotFoundException } from './club-event-not-found.exception.js';
import {
  CLUB_EVENT_REPOSITORY,
  type ClubEventRepository,
  type ClubEventUpdateOutcome,
} from './club-event-repository.js';

@Injectable()
export class ManageClubEventsService {
  constructor(
    @Inject(CLUB_EVENT_REPOSITORY) private readonly events: ClubEventRepository,
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    private readonly managers: ClubEventManagersService,
    private readonly inputs: ClubEventInputsService,
    private readonly lookup: ClubEventLookupService,
  ) {}

  async create(managerId: string, details: ClubEventDetails): Promise<ClubEvent> {
    await this.managers.ensureManager(managerId);
    await this.inputs.ensureValid(managerId, details);
    const eventId = await this.events.create({
      ...withPhotoOwner(managerId, details),
      createdBy: managerId,
    });
    await this.bus.publish(ClubEventPublished.create({ eventId }));

    return this.lookup.find(managerId, eventId);
  }

  async update(managerId: string, eventId: string, changes: ClubEventChanges): Promise<ClubEvent> {
    await this.managers.ensureManager(managerId);
    await this.inputs.ensureValid(managerId, changes);
    ensureUpdated(await this.events.update(eventId, changesWithPhotoOwner(managerId, changes)));

    return this.lookup.find(managerId, eventId);
  }

  async cancel(managerId: string, eventId: string): Promise<ClubEvent> {
    await this.managers.ensureManager(managerId);
    const outcome = await this.events.cancel(eventId);
    if (outcome === 'not_found') {
      throw new ClubEventNotFoundException();
    }

    if (outcome === 'cancelled') {
      await this.bus.publish(ClubEventCancelled.create({ eventId }));
    }

    return this.lookup.find(managerId, eventId);
  }
}

function ensureUpdated(outcome: ClubEventUpdateOutcome): void {
  if (outcome === 'not_found') {
    throw new ClubEventNotFoundException();
  }

  if (outcome === 'cancelled') {
    throw new ClubEventCancelledException();
  }

  if (outcome === 'invalid_period') {
    throw new RequestValidationException([
      { path: 'endsAt', message: 'Must be after startsAt', code: 'custom' },
    ]);
  }
}
