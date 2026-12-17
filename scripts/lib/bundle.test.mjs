import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { entryBytes, entryFiles, sourceMapLeaks } from './bundle.mjs';

const manifest = {
  'overlay.html': { file: 'assets/overlay.js', imports: ['_react.js'], isEntry: true },
  'index.html': { file: 'assets/main.js', imports: ['_react.js', '_app.js'], isEntry: true },
  '_react.js': { file: 'assets/react.js' },
  '_app.js': { file: 'assets/app.js', imports: ['_react.js'], dynamicImports: ['_lazy.js'] },
  '_lazy.js': { file: 'assets/lazy.js' },
};

describe('entryFiles', () => {
  it('follows static imports once and skips dynamic imports', () => {
    assert.deepEqual(entryFiles(manifest, 'index.html').sort(), [
      'assets/app.js',
      'assets/main.js',
      'assets/react.js',
    ]);
  });

  it('sums the sizes of an entry', () => {
    const sizes = { 'assets/overlay.js': 5, 'assets/react.js': 100 };
    assert.equal(
      entryBytes(manifest, 'overlay.html', (f) => sizes[f]),
      105,
    );
  });

  it('fails on an unknown entry', () => {
    assert.throws(() => entryFiles(manifest, 'nope.html'), /no entry/);
  });
});

describe('sourceMapLeaks', () => {
  const dist = () => {
    const dir = mkdtempSync(join(tmpdir(), 'uberexile-dist-'));
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, 'index.html'), '<script src="assets/main.js"></script>');
    writeFileSync(join(dir, 'assets/main.js'), 'console.log(1);\n');
    writeFileSync(join(dir, 'assets/main.css'), 'a{}\n');
    return dir;
  };

  it('passes a build without source maps', () => {
    assert.deepEqual(sourceMapLeaks(dist()), []);
  });

  it('finds a planted .map file and a sourceMappingURL comment', () => {
    const dir = dist();
    writeFileSync(join(dir, 'assets/main.js.map'), '{}');
    writeFileSync(join(dir, 'assets/main.css'), 'a{}\n/*#sourceMappingURL=main.css.map */\n');
    assert.deepEqual(sourceMapLeaks(dir), [
      join('assets', 'main.css (sourceMappingURL)'),
      join('assets', 'main.js.map'),
    ]);
  });
});
