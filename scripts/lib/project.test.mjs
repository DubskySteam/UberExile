import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  readProject,
  renderTs,
  targets,
  updaterEndpoints,
  withUpdaterEndpoint,
} from './project.mjs';

const VALID = {
  repo: 'someone/fork',
  site: 'https://fork.example/',
  discord: 'https://discord.gg/abc',
  legacyReleasesRepo: 'someone/old',
};

function repo(uberexile = VALID) {
  const root = mkdtempSync(join(tmpdir(), 'gen-project-'));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ uberexile }));
  return root;
}

describe('readProject', () => {
  it('derives URLs from the slug', () => {
    const p = readProject(repo());
    assert.equal(p.site, 'https://fork.example');
    assert.equal(p.issuesUrl, 'https://github.com/someone/fork/issues');
    assert.equal(
      p.updaterEndpoint,
      'https://github.com/someone/fork/releases/latest/download/latest.json',
    );
  });

  it('rejects missing or malformed fields', () => {
    assert.throws(
      () => readProject(repo({ ...VALID, repo: undefined })),
      /uberexile\.repo is missing/,
    );
    assert.throws(() => readProject(repo({ ...VALID, repo: 'no-slash' })), /owner\/name/);
    assert.throws(() => readProject(repo({ ...VALID, site: 'http://x' })), /must be https/);
  });
});

describe('generated files', () => {
  it('renders a TS constant with every public field', () => {
    const ts = renderTs(readProject(repo()));
    assert.match(ts, /^\/\/ GENERATED/);
    assert.match(ts, /repoUrl: 'https:\/\/github\.com\/someone\/fork',/);
    assert.match(ts, /\} as const;\n$/);
  });

  it('rewrites only the updater endpoints of tauri.conf.json', () => {
    const conf =
      '{\n  "a": [1, 2],\n  "plugins": { "updater": { "endpoints": [\n    "https://old"\n  ] } }\n}\n';
    const next = withUpdaterEndpoint(conf, 'https://new/latest.json');
    assert.deepEqual(updaterEndpoints(next), ['https://new/latest.json']);
    assert.ok(next.startsWith('{\n  "a": [1, 2],'));
  });

  it('includes the site target only when the site exists', () => {
    const root = repo();
    assert.equal(targets(root).length, 2);
    mkdirSync(join(root, 'apps/site/assets'), { recursive: true });
    assert.equal(targets(root).at(-1).path, 'apps/site/assets/project.js');
  });
});
