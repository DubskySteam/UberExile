#!/usr/bin/env node
// Checks every commit a branch adds on top of its base: `node scripts/check-pr-commits.mjs [base] [head]`
// (defaults: master, HEAD). CI passes the pull request's base and head, and its title in PR_TITLE, which
// must not copy a commit subject. Rules: scripts/lib/commits.mjs.
import { execFileSync } from 'node:child_process';
import { checkBranchCommit, checkPrTitle } from './lib/commits.mjs';

const [base = 'master', head = 'HEAD'] = process.argv.slice(2);
const log = execFileSync('git', ['log', '--reverse', '--format=%h%x09%s', `${base}..${head}`], {
  encoding: 'utf8',
});
const commits = log
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const tab = line.indexOf('\t');
    return { sha: line.slice(0, tab), subject: line.slice(tab + 1) };
  });

let failed = 0;
for (const { sha, subject } of commits) {
  const problems = checkBranchCommit(subject);
  if (problems.length === 0) continue;
  failed++;
  console.error(`${sha} "${subject}":`);
  for (const p of problems) console.error(`  - ${p}`);
}
const title = process.env.PR_TITLE;
if (title) {
  for (const p of checkPrTitle(
    title,
    commits.map((c) => c.subject),
  )) {
    failed++;
    console.error(`PR title "${title}": ${p}`);
  }
}
if (commits.length === 0) {
  console.error(`no commits in ${base}..${head}`);
  process.exitCode = 1;
} else if (failed) {
  console.error(
    `${failed} problem(s) in ${commits.length} commit(s) and the title (see CONTRIBUTING.md).`,
  );
  process.exitCode = 1;
} else {
  console.log(`ok: ${commits.length} commit(s) in ${base}..${head}`);
}
