/** Band selector, band facts, landmark frequencies and simulated-station presets. */

import { GROUPS, BANDS, bandsInGroup, modulationLabel } from '../core/bands.js';
import { stationsForBand } from '../core/stations.js';
import { formatFrequency } from '../core/units.js';
import { el, $ } from '../utils/dom.js';

export const fmt = (band, hz) => formatFrequency(hz, { unit: band.unit, decimals: band.decimals, minDecimals: band.minDecimals });

export function createBandPanel({ onBand, onTune }) {
  const groupTabs = $('#group-tabs');
  const chips = $('#band-chips');
  let band = null;
  let group = null;

  function renderGroups() {
    groupTabs.replaceChildren(...GROUPS.map((g) => el('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(g.id === group), onclick: () => {
        group = g.id;
        const first = bandsInGroup(g.id)[0];
        if (!band || band.group !== g.id) onBand(first.id);
      },
    }, g.label)));
  }

  function renderChips() {
    chips.replaceChildren(...bandsInGroup(group).map((b) => el('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(b.id === band.id), title: b.name, onclick: () => onBand(b.id),
    }, b.short)));
  }

  function renderInfo() {
    $('#band-name').textContent = band.name;
    $('#band-range').textContent = `${fmt(band, band.minHz)} – ${fmt(band, band.maxHz)} · ${modulationLabel(band.modulation)} · ${fmt(band, band.stepHz)} steps`;
    $('#band-summary').textContent = band.summary;
    $('#band-uses').replaceChildren(...band.uses.map((u) => el('li', {}, u)));
    $('#band-region').textContent = band.region;
    $('#band-prop').textContent = band.propagation;

    const lm = $('#landmarks');
    $('#landmarks-wrap').hidden = band.landmarks.length === 0;
    lm.replaceChildren(...band.landmarks.map((l) => presetButton(l.label, fmt(band, l.hz), l.note, l.hz)));

    $('#stations').replaceChildren(...stationsForBand(band.id).map((s) => presetButton(s.name, fmt(band, s.hz), s.desc, s.hz, s.id)));
  }

  function presetButton(name, freqText, note, hz, stationId) {
    return el('li', {}, el('button', {
      type: 'button', class: 'preset-btn', dataset: { hz: String(hz), station: stationId || '' }, onclick: () => onTune(hz, { jump: false }),
    },
    el('span', { class: 'preset-top' }, el('span', { class: 'preset-name' }, name), el('span', { class: 'preset-freq' }, freqText)),
    el('span', { class: 'preset-note' }, note)));
  }

  return {
    setBand(b) {
      band = b;
      group = b.group;
      renderGroups();
      renderChips();
      renderInfo();
    },
    /** Highlight the preset that matches the tuned frequency exactly. */
    setFrequency(hz) {
      for (const btn of document.querySelectorAll('.preset-btn')) {
        if (Number(btn.dataset.hz) === hz) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
      }
    },
  };
}

export { BANDS };
