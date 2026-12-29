import { EXPERIMENTS } from '../core/experiments.js';
import { el, $ } from '../utils/dom.js';

export function createExperiments({ onLoad }) {
  const list = $('#exp-list');
  const items = new Map();

  for (const exp of EXPERIMENTS) {
    const details = el('details', { class: 'exp', dataset: { active: 'false' } },
      el('summary', {}, el('span', { class: 'exp-title' }, exp.title), el('span', { class: 'exp-kind' }, exp.kind)),
      el('div', { class: 'exp-body' },
        el('p', {}, exp.goal),
        el('ol', {}, exp.steps.map((s) => el('li', {}, s))),
        el('p', { class: 'exp-expect' }, el('strong', {}, 'What you should see: '), exp.expect),
        el('button', { type: 'button', class: 'btn btn-small btn-primary', onclick: () => onLoad(exp) }, 'Load experiment')));
    items.set(exp.id, details);
    list.append(el('li', {}, details));
  }

  return {
    setActive(id) {
      for (const [k, d] of items) d.dataset.active = String(k === id);
    },
    open(id) { const d = items.get(id); if (d) d.open = true; },
  };
}
