// Runs before the first paint: marks the page as scripted and brings back the theme picked on an
// earlier page. The theme name stays in this browser; nothing is sent anywhere.
document.documentElement.classList.add('js');
try {
  const theme = localStorage.getItem('theme');
  if (theme) document.documentElement.dataset.theme = theme;
} catch {
  // Storage is blocked: the page keeps its own colours.
}
