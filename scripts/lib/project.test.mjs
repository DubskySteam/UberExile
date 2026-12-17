import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  missingHeadTags,
  readProject,
  renderRobots,
  renderRust,
  renderSiteJs,
  renderSitemap,
  renderTs,
  sitemapPages,
  targets,
  updaterEndpoints,
  withSiteLd,
  withSiteLinks,
  withSiteUrls,
  withUpdaterEndpoint,
} from './project.mjs';

const VALID = {
  repo: 'someone/fork',
  site: 'https://fork.example/',
  discord: 'https://discord.gg/abc',
  legacyReleasesRepo: 'someone/old',
};

/** A head with every share tag, titles matching the page's. */
const HEAD = [
  '<title>T</title>',
  '<meta name="description" content="D" />',
  '<link rel="canonical" data-site-path="" href="" />',
  '<meta property="og:title" content="T" />',
  '<meta property="og:description" content="D" />',
  '<meta property="og:url" data-site-path="" content="" />',
  '<meta property="og:image" data-site-path="assets/og.jpg" content="" />',
  '<meta name="twitter:card" content="summary_large_image" />',
].join('\n');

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
    assert.throws(
      () => readProject(repo({ ...VALID, sentryDsn: 'https://sentry.io/123' })),
      /must be a Sentry DSN/,
    );
  });

  it('treats the Sentry DSN as optional', () => {
    assert.equal(readProject(repo()).sentryDsn, '');
    const dsn = 'https://abc123@o1.ingest.de.sentry.io/456';
    assert.equal(readProject(repo({ ...VALID, sentryDsn: dsn })).sentryDsn, dsn);
  });

  it('treats the Sentry project as optional, as org/project', () => {
    assert.equal(readProject(repo()).sentryProject, '');
    assert.equal(
      readProject(repo({ ...VALID, sentryProject: 'org/app' })).sentryProject,
      'org/app',
    );
    assert.throws(
      () => readProject(repo({ ...VALID, sentryProject: 'app' })),
      /must be "org\/project"/,
    );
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

  it('renders the Sentry DSN as a Rust constant, empty without one', () => {
    const dsn = 'https://abc123@o1.ingest.de.sentry.io/456';
    const rs = renderRust(readProject(repo({ ...VALID, sentryDsn: dsn })));
    assert.match(rs, /^\/\/ GENERATED/);
    assert.ok(rs.endsWith(`pub const SENTRY_DSN: &str = "${dsn}";\n`));
    assert.ok(renderRust(readProject(repo())).endsWith('pub const SENTRY_DSN: &str = "";\n'));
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

  it('sets absolute URLs on the marked head tags only', () => {
    const p = readProject(repo());
    const html = [
      '<link rel="canonical" data-site-path="" href="https://old/" />',
      '<link rel="canonical" href="https://keep/" />',
      '<meta property="og:url" data-site-path="faq.html" content="" />',
      '<meta property="og:image" content="x" data-site-path="assets/og.png" />',
    ].join('\n');
    assert.deepEqual(withSiteUrls(html, p).split('\n'), [
      '<link rel="canonical" data-site-path="" href="https://fork.example/" />',
      '<link rel="canonical" href="https://keep/" />',
      '<meta property="og:url" data-site-path="faq.html" content="https://fork.example/faq.html" />',
      '<meta property="og:image" content="https://fork.example/assets/og.png" data-site-path="assets/og.png" />',
    ]);
  });

  it('lists every page but the 404 in the sitemap, the index as the root', () => {
    const p = readProject(repo());
    assert.deepEqual(sitemapPages(['faq.html', '404.html', 'index.html', 'credits.html']), [
      'index.html',
      'credits.html',
      'faq.html',
    ]);
    const xml = renderSitemap(p, ['faq.html', 'index.html', '404.html']);
    assert.match(xml, /<loc>https:\/\/fork\.example\/<\/loc>/);
    assert.match(xml, /<loc>https:\/\/fork\.example\/faq\.html<\/loc>/);
    assert.doesNotMatch(xml, /404/);
  });

  it('names the share tags a page is missing', () => {
    assert.deepEqual(missingHeadTags('<title>x</title>'), [
      'canonical',
      'og:title',
      'og:description',
      'og:url',
      'og:image',
      'twitter:card',
    ]);
    assert.deepEqual(missingHeadTags(HEAD), []);
  });

  it('flags share titles that drifted from the page title', () => {
    const drifted = HEAD.replace('og:title" content="T"', 'og:title" content="Old"').replace(
      'og:description" content="D"',
      'og:description" content="Old"',
    );
    assert.deepEqual(missingHeadTags(drifted), [
      'og:title matching <title>',
      'og:description matching the description',
    ]);
  });

  it('refuses a marked head tag with nothing to fill', () => {
    assert.throws(
      () => withSiteUrls('<link rel="canonical" data-site-path="" />', readProject(repo())),
      /no href or content/,
    );
  });

  it('fills the structured data block with parseable JSON', () => {
    const p = readProject(repo());
    const html = '<script type="application/ld+json" data-site-ld>{}</script>';
    const out = withSiteLd(html, p);
    const ld = JSON.parse(out.slice(out.indexOf('>') + 1, out.lastIndexOf('<')));
    assert.equal(ld['@type'], 'SoftwareApplication');
    assert.equal(ld.url, 'https://fork.example/');
    assert.equal(ld.downloadUrl, 'https://github.com/someone/fork/releases/latest');
    assert.equal(withSiteLd(out, p), out);
  });

  it('points robots.txt at the sitemap', () => {
    assert.match(
      renderRobots(readProject(repo())),
      /^Sitemap: https:\/\/fork\.example\/sitemap\.xml$/m,
    );
  });

  it('includes the site targets only when the site exists', () => {
    const root = repo();
    assert.equal(targets(root).length, 3);
    mkdirSync(join(root, 'apps/site/assets'), { recursive: true });
    writeFileSync(join(root, 'apps/site/index.html'), '');
    assert.deepEqual(
      targets(root)
        .slice(3)
        .map((t) => t.path),
      [
        'apps/site/assets/project.js',
        'apps/site/index.html',
        'apps/site/sitemap.xml',
        'apps/site/robots.txt',
      ],
    );
  });

  it('reports a stale sitemap and fails on a listed page without its share tags', () => {
    const root = repo();
    mkdirSync(join(root, 'apps/site/assets'), { recursive: true });
    writeFileSync(join(root, 'apps/site/index.html'), HEAD);
    writeFileSync(join(root, 'apps/site/404.html'), '<title>Lost</title>');
    const byPath = (path) => targets(root).find((t) => t.path === path);
    const sitemap = byPath('apps/site/sitemap.xml');
    const fresh = sitemap.expected('');
    assert.ok(sitemap.same(fresh, fresh));
    assert.ok(!sitemap.same(fresh.replace('fork.example/', 'old.example/'), fresh));
    assert.doesNotThrow(() => byPath('apps/site/404.html').expected('<title>Lost</title>'));
    assert.throws(
      () => byPath('apps/site/index.html').expected('<title>T</title>'),
      /index\.html: head lacks canonical/,
    );
  });
});
