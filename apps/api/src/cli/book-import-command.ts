import { resolve } from 'node:path';
import {
  DEFAULT_CATALOGUE_LANGUAGES,
  isCatalogueSourceName,
  isSupportedCatalogueLanguage,
  type CatalogueImporter,
  type CatalogueImportOptions,
} from '../modules/books/index.js';
import type { CommandResult } from './command-result.js';

export const BOOK_IMPORT_USAGE =
  'Usage: pnpm books:import <nkp_cnb|nkp_skc> <dump file (.xml or .xml.gz)> [--languages sk,cs,en] [--restart]';

const LANGUAGES_FLAG = '--languages';
const RESTART_FLAG = '--restart';

export function parseBookImportCommand(
  args: readonly string[],
): CatalogueImportOptions | undefined {
  const languagesFlags = args.flatMap((arg, index) => (arg === LANGUAGES_FLAG ? [index] : []));
  const [languagesAt] = languagesFlags;
  if (languagesFlags.length > 1) {
    return undefined;
  }

  const languagesValueAt = languagesAt === undefined ? -1 : languagesAt + 1;
  const positional = args.filter(
    (arg, index) => arg !== RESTART_FLAG && arg !== LANGUAGES_FLAG && index !== languagesValueAt,
  );
  const languages =
    languagesAt === undefined ? DEFAULT_CATALOGUE_LANGUAGES : languagesOf(args[languagesValueAt]);
  const [source, input] = positional;
  if (
    positional.length !== 2 ||
    source === undefined ||
    input === undefined ||
    !isCatalogueSourceName(source) ||
    input.startsWith('-') ||
    languages === undefined
  ) {
    return undefined;
  }

  return { source, input: resolve(input), languages, restart: args.includes(RESTART_FLAG) };
}

export async function runBookImportCommand(
  importer: CatalogueImporter,
  options: CatalogueImportOptions,
): Promise<CommandResult> {
  if (!importer.dumpSources.includes(options.source)) {
    return { exitCode: 1, message: `The source ${options.source} has no dump import` };
  }

  const { resumedFrom, position, counts } = await importer.import(options);
  const resumed = resumedFrom > 0 ? ` (resumed after record ${String(resumedFrom)})` : '';

  return {
    exitCode: 0,
    message: `Imported ${String(position)} records of ${options.source}${resumed}: ${String(counts.worksCreated)} works created, ${String(counts.worksMerged)} merged into existing works, ${String(counts.recordsExisting)} already in the catalogue, ${String(counts.recordsFiltered)} filtered, ${String(counts.recordsMalformed)} malformed, ${String(counts.recordsConflicting)} conflicting`,
  };
}

function languagesOf(value: string | undefined): readonly string[] | undefined {
  if (value === undefined || value.startsWith('-')) {
    return undefined;
  }

  const languages = [
    ...new Set(
      value
        .split(',')
        .map((code) => code.trim().toLowerCase())
        .filter((code) => code !== ''),
    ),
  ];
  const valid = languages.length > 0 && languages.every(isSupportedCatalogueLanguage);

  return valid ? languages : undefined;
}
