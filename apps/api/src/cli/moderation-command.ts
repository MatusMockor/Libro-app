import {
  REMOVABLE_TARGET_TYPES,
  type ContentRemoval,
  type OpenReport,
  type OpenReports,
  type RemovableTargetType,
  type ReportDesk,
  type ReportResolution,
} from '../modules/moderation/index.js';
import type { CommandResult } from './command-result.js';

export const MODERATION_USAGE = [
  'Usage: pnpm moderation:reports',
  '       pnpm moderation:remove <post|review|insight> <id>',
  '       pnpm moderation:resolve <reportId>',
].join('\n');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ModerationCommand =
  | { readonly kind: 'reports' }
  | {
      readonly kind: 'remove';
      readonly targetType: RemovableTargetType;
      readonly targetId: string;
    }
  | { readonly kind: 'resolve'; readonly reportId: string };

export function parseModerationCommand(args: readonly string[]): ModerationCommand | undefined {
  const [kind, ...rest] = args;
  if (kind === 'reports' && rest.length === 0) {
    return { kind };
  }

  if (kind === 'remove') {
    return parseRemove(rest);
  }

  if (kind === 'resolve' && rest.length === 1 && isUuid(rest[0])) {
    return { kind, reportId: rest[0].toLowerCase() };
  }

  return undefined;
}

export async function runModerationCommand(
  desk: ReportDesk,
  command: ModerationCommand,
): Promise<CommandResult> {
  if (command.kind === 'reports') {
    return reportsResult(await desk.openReports());
  }

  if (command.kind === 'remove') {
    const removal = await desk.removeContent(command.targetType, command.targetId);

    return removalResult(removal, `${command.targetType} ${command.targetId}`);
  }

  return resolutionResult(await desk.resolve(command.reportId), command.reportId);
}

function parseRemove(args: readonly string[]): ModerationCommand | undefined {
  const [targetType, targetId] = args;
  if (args.length !== 2 || !isRemovable(targetType) || !isUuid(targetId)) {
    return undefined;
  }

  return { kind: 'remove', targetType, targetId: targetId.toLowerCase() };
}

function isRemovable(value: string | undefined): value is RemovableTargetType {
  return REMOVABLE_TARGET_TYPES.some((type) => type === value);
}

function isUuid(value: string | undefined): value is string {
  return value !== undefined && UUID.test(value);
}

function reportsResult({ reports, total }: OpenReports): CommandResult {
  if (reports.length === 0) {
    return { exitCode: 0, message: 'No open reports' };
  }

  return {
    exitCode: 0,
    message: [
      `The oldest ${String(reports.length)} of ${String(total)} open reports:`,
      ...reports.map(lineOf),
    ].join('\n'),
  };
}

function lineOf(report: OpenReport): string {
  const fields = [
    new Date(report.createdAt).toISOString(),
    `report ${report.id}`,
    `${report.targetType} ${report.targetId}`,
    `owner ${report.targetUserId}`,
    `reason ${report.reason}`,
    `open reports of this target ${String(report.openReportsOfTarget)}`,
  ];

  return [...fields, ...(report.text === null ? [] : [`text ${JSON.stringify(report.text)}`])].join(
    ' | ',
  );
}

function removalResult(removal: ContentRemoval, target: string): CommandResult {
  const messages: Readonly<Record<ContentRemoval, string>> = {
    removed: `Removed ${target} and resolved its open reports`,
    already_removed: `${target} was already gone; resolved its open reports`,
    not_found: `No ${target} was found and no open report names it`,
  };

  return { exitCode: removal === 'not_found' ? 1 : 0, message: messages[removal] };
}

function resolutionResult(resolution: ReportResolution, reportId: string): CommandResult {
  const messages: Readonly<Record<ReportResolution, string>> = {
    resolved: `Report ${reportId} is resolved`,
    unchanged: `Report ${reportId} was already resolved; nothing changed`,
    not_found: `No report has the id ${reportId}`,
  };

  return { exitCode: resolution === 'not_found' ? 1 : 0, message: messages[resolution] };
}
