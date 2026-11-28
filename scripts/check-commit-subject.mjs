#!/usr/bin/env node
// Checks one commit subject or pull request title: `node scripts/check-commit-subject.mjs "<subject>"`.
// CI passes the PR title through the SUBJECT variable. Rules: scripts/lib/commits.mjs.
import { checkSubject } from './lib/commits.mjs';

const subject = process.argv[2] ?? process.env.SUBJECT ?? '';
const problems = checkSubject(subject);
if (problems.length) {
  console.error(`"${subject}" doesn't follow the commit format (see CONTRIBUTING.md):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exitCode = 1;
} else {
  console.log(`ok: ${subject}`);
}
