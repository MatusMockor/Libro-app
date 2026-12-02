import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { REPORT_DESK, type ReportDesk } from '../modules/moderation/index.js';
import type { CommandResult } from './command-result.js';
import {
  MODERATION_USAGE,
  parseModerationCommand,
  runModerationCommand,
  type ModerationCommand,
} from './moderation-command.js';

const logger = new Logger('Moderation');

async function run(command: ModerationCommand | undefined): Promise<CommandResult> {
  if (!command) {
    return { exitCode: 1, message: MODERATION_USAGE };
  }

  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    return await runModerationCommand(app.get<ReportDesk>(REPORT_DESK), command);
  } finally {
    await app.close();
  }
}

function report({ exitCode, message }: CommandResult): void {
  process.exitCode = exitCode;
  if (exitCode !== 0) {
    logger.error(message);
    return;
  }

  logger.log(message);
}

report(await run(parseModerationCommand(process.argv.slice(2))));
