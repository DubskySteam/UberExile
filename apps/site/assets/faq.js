// FAQ in columns: pick a topic, then a question, and its answer shows in the card beside the list,
// with the other questions of its topic under it. The search looks through every question and
// answer. A link to a question (faq.html#smartscreen) or a topic (faq.html#privacy) opens it.
// Without JS the page is the same questions as <details> panels, grouped by topic.
const faq = document.querySelector('[data-faq]');

/** Reads the topics and their questions from the plain list in the page. */
function readQuestions() {
  return [...faq.querySelectorAll('.topic')].map((section) => {
    const topic = { id: section.id, name: section.querySelector('h2').textContent.trim() };
    topic.qs = [...section.querySelectorAll('details.q')].map((d) => {
      const answer = d.querySelector('.a');
      return {
        id: d.id,
        topic,
        title: d.querySelector('summary').textContent.trim(),
        answer,
        preview: (answer.querySelector('p')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        text: d.textContent.toLowerCase().replace(/\s+/g, ' '),
      };
    });
    return topic;
  });
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function setup() {
  const topics = readQuestions();
  const all = topics.flatMap((t) => t.qs);
  const topicLinks = [...document.querySelectorAll('.topics a')];
  const list = document.querySelector('[data-faq-list]');
  const label = document.querySelector('[data-faq-list-label]');
  const empty = document.querySelector('[data-faq-empty]');
  const card = document.querySelector('[data-faq-answer]');
  const status = document.querySelector('[data-faq-status]');
  const input = document.querySelector('[data-faq-search]');
  const narrow = matchMedia('(max-width: 68.75rem)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let current = all[0];

  input.placeholder = `Search all ${all.length} questions`;

  const qLink = (q, withTopic) => {
    const a = el('a');
    a.href = `#${q.id}`;
    a.setAttribute('aria-current', String(q === current));
    const body = el('span', 'fq-q');
    body.append(el('span', '', q.title), el('span', 'fq-pv', q.preview));
    if (withTopic) body.append(el('span', 'fq-topic', q.topic.name));
    a.append(body);
    const li = el('li');
    li.append(a);
    return li;
  };

  const words = () => input.value.toLowerCase().split(/\s+/).filter(Boolean);

  const renderList = () => {
    const w = words();
    const shown = w.length
      ? all.filter((q) => w.every((x) => q.text.includes(x)))
      : current.topic.qs;
    label.textContent = w.length ? 'Matching questions' : `${current.topic.name} questions`;
    list.setAttribute('aria-label', label.textContent);
    list.replaceChildren(...shown.map((q) => qLink(q, w.length > 0)));
    list.hidden = shown.length === 0;
    empty.hidden = shown.length > 0;
    status.textContent = w.length ? `${shown.length} of ${all.length} questions` : '';
    for (const a of topicLinks) {
      const topic = topics.find((t) => `#${t.id}` === a.hash);
      const count = w.length ? shown.filter((q) => q.topic === topic).length : topic.qs.length;
      a.querySelector('.count').textContent = count;
      a.setAttribute('aria-current', String(!w.length && topic === current.topic));
    }
  };

  const renderAnswer = () => {
    const head = el('div', 'answer-head');
    const title = el('h2', '', current.title);
    title.tabIndex = -1;
    head.append(el('p', '', current.topic.name), title);
    const body = el('div', 'answer-body');
    body.append(...[...current.answer.children].map((n) => n.cloneNode(true)));
    const others = current.topic.qs.filter((q) => q !== current);
    if (others.length) {
      const also = el('div', 'answer-also');
      also.append(el('span', '', `Also in ${current.topic.name}`));
      for (const q of others) {
        const a = el('a', '', q.title);
        a.href = `#${q.id}`;
        also.append(a);
      }
      body.append(also);
    }
    card.replaceChildren(head, body);
  };

  // The list and the card are drawn again on every pick: focus goes back to the picked question,
  // or to the answer's heading when the link was in the old card.
  const show = (q, { scroll = false, focus = '' } = {}) => {
    current = q;
    renderList();
    renderAnswer();
    if (focus === 'list')
      list.querySelector('[aria-current="true"]')?.focus({ preventScroll: true });
    if (focus === 'answer') card.querySelector('h2').focus({ preventScroll: true });
    // One column: the answer is under the list, so bring it into view.
    if (scroll && narrow.matches) {
      card.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
    }
  };

  const fromHash = (hash) => {
    let id = hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // A malformed hash names no question.
    }
    return all.find((q) => q.id === id) ?? topics.find((t) => t.id === id)?.qs[0];
  };

  // Every in-page link (topics, questions, "Also in") picks without scrolling the page.
  document.querySelector('.fq').addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]');
    const q = a && fromHash(a.hash);
    if (!q) return;
    e.preventDefault();
    const where = a.closest('.topics') ? 'topics' : a.closest('.fq-qs') ? 'list' : 'answer';
    if (where === 'topics') input.value = '';
    history.replaceState(null, '', a.hash);
    show(q, { scroll: where !== 'topics', focus: where === 'topics' ? '' : where });
  });

  input.addEventListener('input', renderList);
  addEventListener('hashchange', () => {
    const q = fromHash(location.hash);
    if (q) show(q);
  });
  show(fromHash(location.hash) ?? current);
}

if (faq) setup();
