import { scrubPersonal } from '@uberexile/domain/diagnostics';
import { GAME_LABEL, type GameId } from '@uberexile/domain/game';

export interface BugReportInput {
  /** `owner/name` of the GitHub repository. */
  repo: string;
  version: string;
  os: string;
  game: GameId;
  /** Recent error entries from the app log, oldest first. */
  errors: readonly string[];
  /** Names the player set, removed from the errors. */
  names?: readonly string[];
}

export interface BugReport {
  /** The diagnostics block: what "Copy diagnostics" copies and the issue form gets. */
  text: string;
  /** New-issue link with the bug form filled in. */
  url: string;
}

/** GitHub refuses very long new-issue links; stay well below its limit. */
export const MAX_URL_LENGTH = 6_000;

/**
 * The diagnostics for a bug report and a GitHub link that opens the bug form with them filled
 * in. Errors are scrubbed again (game text, the player's names); when the link would be too
 * long, the oldest errors go first.
 */
export function buildBugReport(input: BugReportInput): BugReport {
  const names = input.names ?? [];
  const errors = input.errors.map((e) => scrubPersonal(e, { names }));
  for (let from = 0; from <= errors.length; from++) {
    const report = assemble(input, errors.slice(from), from > 0);
    if (report.url.length <= MAX_URL_LENGTH) return report;
  }
  // Unreachable in practice: without errors the link holds only the version, OS and game.
  return assemble(input, [], errors.length > 0);
}

function assemble(input: BugReportInput, errors: readonly string[], dropped: boolean): BugReport {
  const lines = [
    `UberExile ${input.version}`,
    input.os,
    `Game: ${GAME_LABEL[input.game]}`,
    '',
    errors.length > 0
      ? `Recent errors in the app log (oldest first${dropped ? ', older ones left out' : ''}):`
      : dropped
        ? 'The recent errors are too long for this form; please attach the log file (Settings → Help → Open log folder).'
        : 'No recent errors in the app log.',
    ...errors,
  ];
  const text = lines.join('\n');
  const params = new URLSearchParams({
    template: 'bug.yml',
    version: input.version,
    game: GAME_LABEL[input.game],
    diagnostics: text,
  });
  return { text, url: `https://github.com/${input.repo}/issues/new?${params}` };
}
