// The roadmap shows one release at a time, picked on the bar or by the address (#v0160, or #v0161
// for a fix release in it). Without scripts the bar links down to them all.
const links = [...document.querySelectorAll('.run a:not(.run-next)')];
const releases = [...document.querySelectorAll('.release')];

function show(id) {
  const target = id && document.getElementById(id)?.closest('.release');
  if (!target) return false;
  for (const release of releases) release.classList.toggle('is-shown', release === target);
  for (const link of links) {
    if (link.hash === `#${target.id}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  return true;
}

for (const link of links) {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    show(link.hash.slice(1));
    history.replaceState(null, '', link.hash);
  });
}

addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1));
