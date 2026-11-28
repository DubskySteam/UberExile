import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { entryBytes, entryFiles } from './bundle.mjs';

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
