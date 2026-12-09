import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { SESSIONS_PURGE, type SessionsPurge } from '../modules/auth/index.js';
import { purgeEndedSessions } from './sessions-purge.js';

const logger = new Logger('PurgeSessions');

const app = await NestFactory.createApplicationContext(AppModule);

try {
  const { exitCode, message } = await purgeEndedSessions(app.get<SessionsPurge>(SESSIONS_PURGE));
  process.exitCode = exitCode;
  logger.log(message);
} finally {
  await app.close();
}
