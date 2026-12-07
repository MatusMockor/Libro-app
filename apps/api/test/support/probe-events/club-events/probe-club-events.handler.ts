import { Injectable } from '@nestjs/common';
import { OnDomainEvent } from '../../../../src/events/on-domain-event.decorator.js';
import {
  ClubEventCancelled,
  ClubEventPublished,
} from '../../../../src/modules/club-events/index.js';
import { ProbeEventRecorder } from '../subscriber/probe-event-recorder.js';

@Injectable()
export class ProbeClubEventsHandler {
  constructor(private readonly recorder: ProbeEventRecorder) {}

  @OnDomainEvent(ClubEventPublished)
  onClubEventPublished(event: ClubEventPublished): void {
    this.recorder.record('club-events.v1', event);
  }

  @OnDomainEvent(ClubEventCancelled)
  onClubEventCancelled(event: ClubEventCancelled): void {
    this.recorder.record('club-events.v1', event);
  }
}
