// Commit subject format, described in CONTRIBUTING.md under "Commit messages". Pull requests land
// as merge commits: every commit of the branch reaches master, and the PR title becomes the merge
// commit's subject, so CI checks both with the same rules.

export const COMMIT_TYPES = [
  'feat',
  'fix',
  'perf',
  'refactor',
  'test',
  'docs',
  'build',
  'ci',
  'chore',
  'revert',
];

export const MAX_SUBJECT = 72;

const SUBJECT = new RegExp(`^(${COMMIT_TYPES.join('|')})(\\([a-z0-9][a-z0-9-]*\\))?!?: (.*)$`);

/** Subjects that git or GitHub write themselves (merges, reverts, autosquash markers). */
const GENERATED = /^(Merge |Revert "|fixup! |squash! |amend! )/;

/** Problems with one commit subject (or PR title); empty when it is fine. */
export function checkSubject(subject) {
  const s = subject.trim();
  if (GENERATED.test(s)) return [];
  const m = s.match(SUBJECT);
  if (!m) {
    return [
      `use \`<type>(<scope>): <summary>\` with a lower-case type (${COMMIT_TYPES.join(', ')}) and an optional kebab-case scope`,
    ];
  }
  const out = [];
  const summary = m[3];
  if (!summary.trim()) out.push('add a summary after the colon');
  if (/^\s/.test(summary)) out.push('use exactly one space after the colon');
  if (/[.!]$/.test(summary)) out.push('drop the full stop at the end');
  if (s.length > MAX_SUBJECT) out.push(`keep it to ${MAX_SUBJECT} characters (now ${s.length})`);
  return out;
}

/** Problems with one commit of a pull request branch: the subject rules, plus nothing unfinished. */
export function checkBranchCommit(subject) {
  const s = subject.trim();
  if (/^(fixup|squash|amend)! /.test(s)) {
    return ['fold it into its commit first: `git rebase --autosquash master`'];
  }
  if (/^Merge /.test(s)) return ['rebase the branch onto master instead of merging master into it'];
  if (/^Revert "/.test(s)) return [];
  const summary = s.match(SUBJECT)?.[3] ?? s;
  if (/^wip\b/i.test(summary)) return ['finish or fold the work-in-progress commit'];
  return checkSubject(s);
}

/** Problems with a PR title next to its commits: it becomes the merge commit, so it sums them up. */
export function checkPrTitle(title, subjects) {
  const t = title.trim();
  if (subjects.some((s) => s.trim() === t)) {
    return ['sum up the whole branch instead of copying one commit subject'];
  }
  return [];
}
