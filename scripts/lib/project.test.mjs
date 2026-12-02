import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  readProject,
  renderSiteJs,
  renderTs,
  targets,
  updaterEndpoints,
  withSiteLinks,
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

  it('renders the site constants as a browser global', () => {
    const js = renderSiteJs(readProject(repo()));
    assert.match(js, /^\/\/ GENERATED/);
    assert.match(js, /window\.UBEREXILE = \{/);
    assert.match(js, /repo: 'someone\/fork',/);
    assert.match(js, /legacyReleasesRepo: 'someone\/old',/);
  });

  it('rewrites only the marked links of a page', () => {
    const p = readProject(repo());
    const html = [
      '<a data-discord href="https://old">Discord</a>',
      '<a class="btn" data-download href="https://old/releases"\n  >Download</a>',
      '<p data-download-meta>Windows</p>',
      '<a href="https://other">x</a>',
      '<a data-repo href="https://old">Source</a>',
    ].join('\n');
    const out = withSiteLinks(html, p).split('\n');
    assert.equal(out[0], '<a data-discord href="https://discord.gg/abc">Discord</a>');
    assert.equal(
      out[1],
      '<a class="btn" data-download href="https://github.com/someone/fork/releases/latest"',
    );
    assert.equal(out[3], '<p data-download-meta>Windows</p>');
    assert.equal(out[4], '<a href="https://other">x</a>');
    assert.equal(out[5], '<a data-repo href="https://github.com/someone/fork">Source</a>');
  });

  it('includes the site targets only when the site exists', () => {
    const root = repo();
    assert.equal(targets(root).length, 2);
    mkdirSync(join(root, 'apps/site/assets'), { recursive: true });
    writeFileSync(join(root, 'apps/site/index.html'), '');
    assert.deepEqual(
      targets(root)
        .slice(2)
        .map((t) => t.path),
      ['apps/site/assets/project.js', 'apps/site/index.html'],
    );
  });
});
