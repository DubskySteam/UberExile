// FAQ: a filter box narrows the questions (and the counts in the topic list), the topic list marks
// the topic being read, and a link to a question (faq.html#smartscreen) opens it. Without JS the
// page is the same <details> panels grouped by topic, reachable from the topic links.
const faq = document.querySelector('[data-faq]');

function setupFilter(rail) {
  const box = document.querySelector('[data-faq-filter]');
  const input = box.querySelector('input');
  const note = box.querySelector('[data-faq-note]');
  const empty = document.querySelector('[data-faq-empty]');
  const topics = [...faq.querySelectorAll('.topic')];
  const total = faq.querySelectorAll('.q').length;
  const textOf = new Map(
    [...faq.querySelectorAll('.q')].map((q) => [
      q,
      q.textContent.toLowerCase().replace(/\s+/g, ' '),
    ]),
  );

  const apply = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const topic of topics) {
      let count = 0;
      for (const q of topic.querySelectorAll('.q')) {
        q.hidden = !words.every((w) => textOf.get(q).includes(w));
        if (!q.hidden) count++;
      }
      topic.hidden = count === 0;
      shown += count;
      const link = document.querySelector(`.topics a[href="#${topic.id}"]`);
      link.querySelector('.count').textContent = count;
      link.classList.toggle('is-empty', count === 0);
    }
    note.textContent = words.length ? `${shown} of ${total} questions` : '';
    empty.hidden = shown > 0;
    // Never leave the rail on a topic the filter just hid.
    if (document.getElementById(rail.current())?.hidden) {
      const first = topics.find((t) => !t.hidden);
      if (first) rail.mark(first.id);
    }
  };

  input.addEventListener('input', apply);
  box.hidden = false;
}

/** Marks the topic link whose section is in the upper part of the window. */
function setupTopics() {
  const links = [...document.querySelectorAll('.topics a')];
  let current = '';
  const mark = (id) => {
    current = id;
    for (const a of links) a.setAttribute('aria-current', String(a.hash === `#${id}`));
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) mark(e.target.id);
    },
    { rootMargin: '-20% 0px -70% 0px' },
  );
  for (const topic of faq.querySelectorAll('.topic')) io.observe(topic);
  mark(faq.querySelector('.topic').id);
  return { mark, current: () => current };
}

function openFromHash() {
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target?.matches('details.q')) target.open = true;
}

if (faq) {
  setupFilter(setupTopics());
  openFromHash();
  addEventListener('hashchange', openFromHash);
}
