// Points the download button at the installer of the latest public GitHub release. The repo slugs
// come from assets/project.js; it and the static links in the pages are written by
// `pnpm gen:project`. The pages work without JS (the button opens the releases page).
const PROJECT = window.UBEREXILE;

// Releases before 0.7.0 live in the old releases repo. Until this repo has one, take the latest
// from there. Resolves to null when neither has a release, undefined on any other error.
async function latestRelease() {
  for (const repo of [PROJECT.repo, PROJECT.legacyReleasesRepo]) {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (res.status === 404) continue;
    return res.ok ? res.json() : undefined;
  }
  return null;
}

function formatSize(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function fillDownload() {
  const buttons = document.querySelectorAll('[data-download]');
  const metas = document.querySelectorAll('[data-download-meta]');
  if (buttons.length === 0) return;
  const setMeta = (text) => {
    for (const m of metas) m.textContent = text;
  };
  try {
    const release = await latestRelease();
    if (release === null) {
      setMeta('The first public release is on its way. Join the Discord to hear when it lands.');
      return;
    }
    if (!release) return;
    const setup = release.assets.find((a) => /-setup\.exe$/i.test(a.name));
    if (!setup) return;
    for (const b of buttons) b.href = setup.browser_download_url;
    const version = release.tag_name.replace(/^v/, '');
    for (const v of document.querySelectorAll('[data-download-version]')) v.textContent = version;
    // Each line keeps its own words after the version (systems, games, no account).
    const head = `Version ${version} · ${formatSize(setup.size)}`;
    for (const m of metas) m.textContent = `${head} · ${m.textContent.trim()}`;
  } catch {
    // Offline or rate limited: the button keeps pointing at the releases page.
  }
}

fillDownload();
