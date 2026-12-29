/**
 * Simulated stations.
 *
 * Every station here is FICTIONAL. Names, frequencies and programme material
 * are invented for teaching; frequencies are placed on each band's channel
 * raster so they can be tuned exactly. "Programmes" are synthetic tone
 * patterns (see programs.js), not recordings of real broadcasts.
 */

const TUNES = {
  arp:    { notes: [60, 64, 67, 72, 67, 64], step: 0.30 },
  lilt:   { notes: [57, null, 60, 64, null, 69, 64, 60], step: 0.26 },
  rise:   { notes: [62, 65, 69, 74, 69, 65, 62, null], step: 0.28 },
  bell:   { notes: [67, 71, 74, 79, null, 74, 71, null], step: 0.32 },
  drone:  { notes: [48, 55, 52, 55], step: 0.55 },
  skip:   { notes: [65, 69, 72, 69, 65, 60, 65, null], step: 0.24 },
};

const melody = (tune, wave = 'triangle') => ({ type: 'melody', wave, ...TUNES[tune] });
const blips = (pitch = 74) => ({ type: 'melody', wave: 'sine', notes: [pitch, null, pitch, null, null, null, null, null], step: 0.18 });
const chime = () => ({ type: 'melody', wave: 'sine', notes: [76, 72, 67, 60, null, null], step: 0.42 });
const morse = (text) => ({ type: 'morse', wave: 'sine', text, freq: 1020, unit: 0.11 });
const pips = () => ({ type: 'pips', wave: 'sine', freq: 1000, interval: 1, dur: 0.1 });

let order = 0;
function st(bandId, id, name, hz, power, program, desc, extra = {}) {
  return { id, bandId, name, hz, power, program, desc, order: order++, fading: 0, fadePeriod: 9, fadePhase: 0, ...extra };
}

export const STATIONS = [
  // Longwave
  st('lw', 'lw-fjord', 'Fjord Longwave', 171_000, 0.9, melody('drone', 'sine'), 'Slow, low sine-wave drone.'),
  st('lw', 'lw-north', 'Northern Light', 225_000, 0.8, melody('lilt', 'triangle'), 'Gentle triangle-wave tune.'),
  st('lw', 'lw-coast', 'Coastal Beacon', 261_000, 0.7, morse('LWC'), 'Morse identifier "LWC" on a steady tone.'),

  // Medium wave (the AM/FM comparison pair: same tune and sawtooth timbre)
  st('mw', 'mw-moth', 'Moth AM', 590_000, 0.9, melody('arp', 'sawtooth'),
    'Bright sawtooth arpeggio, rich in harmonics. Compare with Lantern FM.'),
  st('mw', 'mw-harbour', 'Harbour Talk', 810_000, 0.85, melody('lilt', 'triangle'), 'Mellow triangle-wave tune.'),
  st('mw', 'mw-kettle', 'Kettle Radio', 1010_000, 0.95, melody('rise', 'triangle'), 'Rising and falling arpeggio.'),
  st('mw', 'mw-orbit', 'Orbit 1330', 1_330_000, 0.8, melody('bell', 'sine'), 'Bell-like sine tones.'),
  st('mw', 'mw-pennant', 'Pennant 1600', 1_600_000, 0.6, melody('skip', 'triangle'), 'A distant, weaker station.'),

  // FM broadcast
  st('fm', 'fm-lantern', 'Lantern FM', 88_500_000, 0.9, melody('arp', 'sawtooth'),
    'The same sawtooth arpeggio as Moth AM, for comparing audio bandwidth.'),
  st('fm', 'fm-velvet', 'Velvet 91.3', 91_300_000, 0.85, melody('lilt', 'sine'), 'Smooth sine-wave tune.'),
  st('fm', 'fm-skyline', 'Skyline 95.7', 95_700_000, 0.9, melody('rise', 'triangle'), 'Rising triangle-wave arpeggio.'),
  st('fm', 'fm-coral', 'Coral 101.1', 101_100_000, 0.8, melody('bell', 'triangle'), 'Bell-like tones.'),
  st('fm', 'fm-nimbus', 'Nimbus 104.9', 104_900_000, 0.7, melody('skip', 'sine'), 'Playful skipping tune.'),

  // Shortwave (slow fading is typical of ionospheric paths)
  st('sw49', 'sw49-nightjar', 'Nightjar SW', 5_975_000, 0.8, melody('drone', 'triangle'), 'Low drone that fades in and out.', { fading: 0.25, fadePeriod: 8 }),
  st('sw49', 'sw49-pips', 'Pip Station', 6_100_000, 0.9, pips(), 'One 1 kHz pip per second, like a time signal.', { fading: 0.2, fadePeriod: 11, fadePhase: 1.3 }),
  st('sw49', 'sw49-meridian', 'Meridian SW', 6_150_000, 0.6, melody('lilt', 'triangle'), 'Weaker station with deep fading.', { fading: 0.3, fadePeriod: 7, fadePhase: 2.1 }),
  st('sw31', 'sw31-aurora', 'Aurora World', 9_575_000, 0.85, melody('arp', 'triangle'), 'Arpeggio with slow fading.', { fading: 0.2, fadePeriod: 10 }),
  st('sw31', 'sw31-drift', 'Drift Radio', 9_700_000, 0.7, melody('rise', 'sine'), 'Gentle rising tones.', { fading: 0.3, fadePeriod: 6, fadePhase: 0.7 }),
  st('sw31', 'sw31-vesper', 'Vesper SW', 9_830_000, 0.8, morse('VSP'), 'Morse identifier "VSP".', { fading: 0.25, fadePeriod: 9, fadePhase: 2.4 }),
  st('sw25', 'sw25-polar', 'Polar Service', 11_715_000, 0.8, melody('bell', 'sine'), 'Bell tones.', { fading: 0.2, fadePeriod: 12 }),
  st('sw25', 'sw25-sunrise', 'Sunrise 11.9', 11_900_000, 0.9, melody('skip', 'triangle'), 'Skipping tune.', { fading: 0.25, fadePeriod: 8, fadePhase: 1 }),
  st('sw25', 'sw25-relay', 'Relay Station', 12_020_000, 0.65, pips(), 'Time-signal style pips.', { fading: 0.3, fadePeriod: 7 }),
  st('sw19', 'sw19-zenith', 'Zenith World', 15_250_000, 0.85, melody('lilt', 'sine'), 'Smooth tune.', { fading: 0.2, fadePeriod: 9 }),
  st('sw19', 'sw19-equator', 'Equator Radio', 15_440_000, 0.9, melody('arp', 'triangle'), 'Arpeggio.', { fading: 0.2, fadePeriod: 13, fadePhase: 0.5 }),
  st('sw19', 'sw19-meteor', 'Meteor SW', 15_675_000, 0.7, morse('MTR'), 'Morse identifier "MTR".', { fading: 0.3, fadePeriod: 6 }),

  // Aviation
  st('air', 'air-ils', 'Sim ILS localizer', 109_100_000, 0.9, morse('IQZ'), 'Navigation beacon identifying itself in Morse ("IQZ", invented).'),
  st('air', 'air-vor', 'Sim VOR', 112_300_000, 0.85, morse('FQZ'), 'VOR-style beacon with a Morse identifier ("FQZ", invented).'),
  st('air', 'air-tower', 'Sim Tower', 118_700_000, 0.8, blips(72), 'Synthetic radio-check blips standing in for voice.'),
  st('air', 'air-approach', 'Sim Approach', 124_350_000, 0.75, blips(79), 'Higher-pitched synthetic blips.'),

  // Marine
  st('marine', 'mar-call', 'Sim Calling Channel', 156_800_000, 0.9, blips(74), 'Stand-in for traffic on channel 16.'),
  st('marine', 'mar-port', 'Sim Port Ops', 157_450_000, 0.8, melody('lilt', 'sine'), 'Short tune.'),
  st('marine', 'mar-ais', 'Sim Harbour Link', 160_650_000, 0.7, blips(81), 'High-pitched blips.'),

  // Amateur 2 m
  st('ham2m', 'ham-call', 'Sim Calling', 145_500_000, 0.85, morse('CQ'), 'Morse "CQ" on a tone.'),
  st('ham2m', 'ham-rep', 'Sim Repeater', 146_940_000, 0.9, melody('arp', 'sine'), 'Repeater-style arpeggio.'),
  st('ham2m', 'ham-net', 'Sim Net', 147_360_000, 0.7, blips(69), 'Low blips.'),

  // CB
  st('cb', 'cb-9', 'Sim Channel 9', 27_065_000, 0.9, blips(72), 'Stand-in for emergency channel traffic.'),
  st('cb', 'cb-19', 'Sim Highway', 27_185_000, 0.85, melody('skip', 'triangle'), 'Busy skipping tune.'),
  st('cb', 'cb-30', 'Sim Local', 27_305_000, 0.7, blips(77), 'Distant chatter.'),

  // Weather radio
  st('wx', 'wx-alpha', 'Sim Weather Alpha', 162_400_000, 0.9, chime(), 'Repeating chime in place of automated voice.'),
  st('wx', 'wx-bravo', 'Sim Weather Bravo', 162_550_000, 0.75, chime(), 'A second, weaker chime.'),
];

export function stationsForBand(bandId) {
  return STATIONS.filter((s) => s.bandId === bandId);
}

export function getStation(id) {
  return STATIONS.find((s) => s.id === id);
}
