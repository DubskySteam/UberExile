// "Would it do that?": pick the two halves of the sentence, or a field of the table. The answers
// are the texts in the table; without scripts the table shows them all.
const [when, what] = ['when', 'what'].map((id) => document.getElementById(id));
const table = document.querySelector('.answers');
const [answer, reason] = document.getElementById('verdict').children;
const rows = [...table.tBodies[0].rows];
const columns = [...table.tHead.rows[0].cells].slice(1);
const fields = rows.map((row) => [...row.querySelectorAll('button')]);

function show(y, x) {
  when.value = y;
  what.value = x;
  for (const select of [when, what]) {
    document.querySelector(`[data-slot="${select.id}"]`).textContent =
      select.selectedOptions[0].text;
  }
  rows.forEach((row, i) => {
    row.cells[0].toggleAttribute('data-on', i === y);
  });
  columns.forEach((cell, i) => {
    cell.toggleAttribute('data-on', i === x);
  });
  fields.flat().forEach((field) => {
    field.setAttribute('aria-pressed', String(field === fields[y][x]));
  });
  const { yes } = fields[y][x].dataset;
  const [, short, long] = fields[y][x].textContent.trim().match(/^(Yes\.|No\.)\s+(.*)$/s);
  answer.dataset.yes = yes;
  answer.textContent = short;
  reason.textContent = long;
}

for (const select of [when, what]) {
  select.addEventListener('change', () => show(Number(when.value), Number(what.value)));
}
fields.forEach((row, y) => {
  row.forEach((field, x) => {
    field.addEventListener('click', () => show(y, x));
  });
});
// A browser may bring back an earlier pick after a reload.
show(Number(when.value), Number(what.value));
