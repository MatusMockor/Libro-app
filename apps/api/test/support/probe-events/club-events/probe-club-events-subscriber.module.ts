import { Module } from '@nestjs/common';
import { ProbeEventRecorder } from '../subscriber/probe-event-recorder.js';
import { ProbeClubEventsHandler } from './probe-club-events.handler.js';

@Module({
  providers: [ProbeEventRecorder, ProbeClubEventsHandler],
})
export class ProbeClubEventsSubscriberModule {}
