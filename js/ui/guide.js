/** Compact radio-frequency learning guide, with a live unit converter. */

import { el, $ } from '../utils/dom.js';
import { parseFrequency, formatFrequency, formatWavelength, wavelengthMeters, periodSeconds } from '../core/units.js';

function section(title, ...body) {
  return el('details', { class: 'g' }, el('summary', {}, title), el('div', { class: 'g-body' }, ...body));
}

function table(cls, head, rows) {
  return el('table', { class: cls },
    el('thead', {}, el('tr', {}, head.map((h) => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c) => el('td', {}, c))))));
}

function converter() {
  const input = el('input', { type: 'text', id: 'conv-input', value: '98.3', 'aria-label': 'Frequency value', autocomplete: 'off', inputmode: 'decimal' });
  const unit = el('select', { id: 'conv-unit', 'aria-label': 'Unit' },
    ['Hz', 'kHz', 'MHz', 'GHz'].map((u) => el('option', { value: u, selected: u === 'MHz' }, u)));
  const out = el('p', { class: 'converter-out', 'aria-live': 'polite' });
  const run = () => {
    const hz = parseFrequency(input.value, unit.value);
    if (hz === null) { out.textContent = 'Enter a positive number, such as 98.3 or 1010 kHz.'; return; }
    out.textContent = [
      `${hz.toLocaleString('en-US')} Hz`,
      formatFrequency(hz, { unit: 'kHz', decimals: 3, minDecimals: 0 }),
      formatFrequency(hz, { unit: 'MHz', decimals: 6, minDecimals: 0 }),
      `Wavelength ${formatWavelength(wavelengthMeters(hz))}`,
      `Period ${(periodSeconds(hz) * 1e6).toPrecision(4)} µs`,
    ].join('  ·  ');
  };
  input.addEventListener('input', run);
  unit.addEventListener('change', run);
  run();
  return el('div', {}, el('div', { class: 'converter' }, input, unit), out);
}

export function buildGuide() {
  const root = $('#guide');
  root.append(
    section('Hertz, kilohertz and megahertz',
      el('p', {}, 'Frequency counts how many times something repeats each second. One repeat per second is one hertz (Hz).'),
      table('units-table', ['Unit', 'Meaning', 'Example'], [
        ['Hz', '1 cycle per second', 'Concert A is 440 Hz'],
        ['kHz', '1,000 Hz', 'AM radio: 1010 kHz'],
        ['MHz', '1,000,000 Hz', 'FM radio: 95.7 MHz'],
        ['GHz', '1,000,000,000 Hz', 'Wi-Fi: 2.4 or 5 GHz'],
      ]),
      el('p', {}, 'Try the converter:'),
      converter(),
      el('p', {}, 'Frequency and period are opposites; frequency and wavelength are linked by the speed of light:'),
      el('div', { class: 'formula' }, 'T = 1 / f      λ = c / f      c ≈ 299,792,458 m/s'),
      el('p', {}, 'T is the period in seconds, f the frequency in hertz, λ the wavelength in metres. Higher frequency means shorter wavelength.')),

    section('Audio frequencies versus radio frequencies',
      el('p', {}, 'Sound you can hear is roughly 20 Hz to 20 kHz. Radio waves are thousands to billions of times faster, so they are not sound at all. A radio station uses a fast radio-frequency carrier and varies it in step with the audio. The receiver tunes to the carrier and recovers the audio.'),
      el('p', {}, 'This app shows both worlds. The RF band view is about carrier frequencies (kHz and MHz). The audio spectrum is about the sound itself (Hz).')),

    section('Amplitude and frequency modulation',
      el('p', {}, el('strong', {}, 'AM'), ' changes the height (amplitude) of the carrier to follow the audio:'),
      el('div', { class: 'formula' }, 's(t) = (1 + m·cos 2πfₘt) · cos 2πf꜀t'),
      el('p', {}, 'm is the modulation depth (above 1, the signal is overmodulated and distorts), fₘ the audio frequency and f꜀ the carrier frequency. An AM signal needs about 2 × the highest audio frequency of bandwidth.'),
      el('p', {}, el('strong', {}, 'FM'), ' keeps the height constant and moves the carrier frequency up and down by up to Δf (the deviation):'),
      el('div', { class: 'formula' }, 's(t) = cos(2πf꜀t + β·sin 2πfₘt),   β = Δf / fₘ'),
      el('p', {}, 'Carson’s rule estimates FM bandwidth as 2·(Δf + fₘ). Broadcast FM uses Δf = 75 kHz and audio up to 15 kHz, so about 180 kHz, which is why FM stations sit on 200 kHz (or 100 kHz) spacing. FM is less sensitive to many kinds of noise, which is one reason it suits music.')),

    section('Why different bands behave differently',
      el('p', {}, 'Wavelength decides antenna size and how a signal travels.'),
      table('compare', ['Range', 'Typical behaviour'], [
        ['LF / MF (longwave, medium wave)', 'Ground waves follow the Earth’s surface; at night the ionosphere can bounce medium-wave signals much farther.'],
        ['HF (shortwave)', 'Refracted by the ionosphere for worldwide reach. The best frequency changes with time of day, season and solar activity.'],
        ['VHF (FM, aviation, marine, 2 m, weather)', 'Mostly line-of-sight. Range is set by the horizon, terrain and antenna height.'],
      ]),
      el('p', {}, 'Band plans differ between countries; the notes beside each band mention the main regional differences.')),

    section('Reading the spectrum',
      el('p', {}, 'A spectrum shows how much energy a signal has at each frequency. The analyzer uses an FFT (fast Fourier transform) to split recent audio into frequency bins.'),
      el('div', { class: 'formula' }, 'bin width = sample rate / FFT size      Nyquist limit = sample rate / 2'),
      el('p', {}, 'With a 48,000 Hz sample rate and a 4096-point FFT, each bin is about 11.7 Hz wide, and nothing above 24,000 Hz can be shown. The vertical axis is in decibels (dB): every −20 dB is a tenfold drop in amplitude. A logarithmic frequency axis gives each octave (a doubling) equal width, which matches how we hear pitch.'),
      el('p', {}, 'A pure tone appears as a single peak. Musical sounds show a fundamental plus harmonics at whole-number multiples. Noise spreads across many frequencies. The waterfall adds time: each new row is the latest spectrum, with louder frequencies brighter.')),

    section('What is simulated and what is live?',
      table('compare', ['Item', 'What it is'], [
        ['Stations, names and frequencies', 'Simulated. Fictional, invented for teaching.'],
        ['Station sound in Receiver mode', 'Generated. Synthesised tones and noise made in your browser.'],
        ['Signal strength and the RF band view', 'Simulated. Computed from a simple model, not measured.'],
        ['Test tone in Analyzer mode', 'Generated. A real signal created by Web Audio.'],
        ['Audio spectrum and waterfall', 'Analysed live from whatever audio is active: the simulated receiver, the test tone or your microphone.'],
        ['Microphone', 'Live, only after you press Start and allow it. Never recorded, played back or uploaded.'],
        ['Real radio broadcasts', 'Not received. This needs a physical receiver or software-defined radio hardware.'],
      ])),

    section('Glossary',
      table('compare', ['Term', 'Meaning'], [
        ['Carrier', 'A steady radio-frequency wave that is varied to carry information.'],
        ['Modulation', 'Varying a carrier (its height, frequency or phase) to carry a signal.'],
        ['Band', 'A range of frequencies set aside for a type of use.'],
        ['Channel', 'A slice of a band used by one transmission.'],
        ['Bandwidth', 'The width of frequency range a signal occupies.'],
        ['S-meter', 'A receiver meter showing relative signal strength. S9 is a strong signal; “+20” means 20 dB over S9. Here the units are simulated.'],
        ['Harmonic', 'A component at a whole-number multiple of a fundamental frequency.'],
        ['Heterodyne', 'The beat tone produced when two nearby frequencies mix.'],
      ])),
  );
}
