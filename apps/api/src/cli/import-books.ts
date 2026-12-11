import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import {
  CATALOGUE_IMPORTER,
  type CatalogueImporter,
  type CatalogueImportOptions,
} from '../modules/books/index.js';
import {
  BOOK_IMPORT_USAGE,
  parseBookImportCommand,
  runBookImportCommand,
} from './book-import-command.js';
import type { CommandResult } from './command-result.js';

const logger = new Logger('ImportBooks');

async function run(options: CatalogueImportOptions | undefined): Promise<CommandResult> {
  if (!options) {
    return { exitCode: 1, message: BOOK_IMPORT_USAGE };
  }

  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    return await runBookImportCommand(app.get<CatalogueImporter>(CATALOGUE_IMPORTER), options);
  } catch (error) {
    return { exitCode: 1, message: error instanceof Error ? error.message : String(error) };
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

report(await run(parseBookImportCommand(process.argv.slice(2))));
