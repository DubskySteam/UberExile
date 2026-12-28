// The comparison page: Race counts the steps by hand one after another. The Trade Manager and the
// map search beside them are the ones from the home page.
import { price } from './price.js';

// Here the ring is already priced, so its buyer pays the cheapest listing.
price.set({ mine: 28 });

const STEP_MS = 620;
const still = matchMedia('(prefers-reduced-motion: reduce)');
let timer = 0;
let finish = () => {};

for (const job of document.querySelectorAll('[data-race]')) {
  const steps = [...job.querySelectorAll('.steps li')];
  const button = job.querySelector('.race');
  const show = (done, racing) => {
    job.querySelector('[data-count]').textContent = done;
    job.querySelector('[data-done]').textContent = racing ? ', done' : '';
    button.textContent = racing ? 'Racing' : 'Race';
    steps.forEach((step, i) => {
      step.classList.toggle('is-ahead', i >= done);
    });
  };
  button.addEventListener('click', () => {
    clearInterval(timer);
    // A race in another job ends where it was going.
    finish();
    finish = () => show(steps.length, false);
    if (still.matches) return finish();
    let done = 0;
    show(done, true);
    timer = setInterval(() => {
      done += 1;
      show(done, done < steps.length);
      if (done === steps.length) clearInterval(timer);
    }, STEP_MS);
  });
}
