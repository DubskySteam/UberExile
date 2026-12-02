/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, normalizePath, type Plugin } from 'vite';

const host = process.env.TAURI_DEV_HOST;
const appVersion: string = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
).version;
const devLogPath = fileURLToPath(new URL('../../.dev/Client.txt', import.meta.url));
const ipcIndex = fileURLToPath(new URL('./src/core/ipc/index.ts', import.meta.url));
const fakeBindings = fileURLToPath(new URL('./preview/fake-bindings.ts', import.meta.url));

/**
 * `vite --mode preview` (`pnpm preview`): the main window in a plain browser. The IPC facade's
 * `./bindings` import resolves to the typed fake, and preview/setup.ts mocks the Tauri runtime
 * (windows, plugins, events) before the app boots.
 */
const browserPreview = (): Plugin => ({
  name: 'uberexile-browser-preview',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source === './bindings' && importer && normalizePath(importer) === normalizePath(ipcIndex))
      return fakeBindings;
  },
  transformIndexHtml: (html) =>
    html.replace(
      '<script type="module" src="/src/main.tsx">',
      '<script type="module" src="/preview/setup.ts"></script>\n    $&',
    ),
});

// Two pages: index.html (main window) and overlay.html (transparent overlay window).
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'preview' ? [browserPreview()] : [])],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  define: {
    __DEV_LOG_PATH__: JSON.stringify(devLogPath),
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  clearScreen: false,
  server: {
    // The preview gets its own port, so it can run next to `pnpm dev`.
    port: mode === 'preview' ? 1430 : 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: {
    target: 'es2023',
    // Read by scripts/check-overlay-bundle.mjs (overlay size budget).
    manifest: true,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        overlay: fileURLToPath(new URL('./overlay.html', import.meta.url)),
      },
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    reporters: ['dot'],
  },
}));
