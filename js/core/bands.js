/**
 * Educational band definitions.
 *
 * These describe real frequency allocations at a general level, with
 * regional caveats. They are teaching notes, not regulatory advice:
 * allocations, channel spacing and licensing differ between countries.
 *
 * All frequencies are integers in Hz.
 */

export const GROUPS = [
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'shortwave', label: 'Shortwave' },
  { id: 'airsea', label: 'Air & sea' },
  { id: 'other', label: 'Other' },
];

const SHORTWAVE_USES = [
  'International and regional AM broadcasting',
  'Long-distance listening ("DXing") as a hobby',
  'Standard time-signal stations exist on nearby frequencies (for example WWV near 5, 10 and 15 MHz)',
];

const SHORTWAVE_PROPAGATION =
  'Signals can be refracted back to Earth by the ionosphere, so they can travel thousands of kilometres. ' +
  'The best band changes with time of day, season and the solar cycle: lower bands such as 49 m usually ' +
  'work best at night, higher bands such as 19 m in daylight.';

export const BANDS = [
  {
    id: 'lw', group: 'broadcast', name: 'Longwave', short: 'LW',
    minHz: 153_000, maxHz: 279_000, stepHz: 9_000, channelHz: 9_000,
    modulation: 'AM', unit: 'kHz', decimals: 1, minDecimals: 0, audioBandwidthHz: 4_500,
    summary: 'Very long waves (roughly 1–2 km) that follow the curve of the Earth well, so one powerful AM transmitter can cover a whole country.',
    uses: ['AM broadcasting in parts of Europe, Africa and Asia', 'Some countries have closed their longwave services'],
    region: 'Longwave broadcasting is allocated mainly in ITU Region 1 (Europe, Africa, Middle East, northern Asia). In the Americas this part of the spectrum is used mostly for other services, such as aeronautical beacons.',
    propagation: 'Mostly ground-wave: the signal hugs the surface. Needs very large transmitting antennas.',
    landmarks: [],
  },
  {
    id: 'mw', group: 'broadcast', name: 'Medium wave (AM)', short: 'MW',
    minHz: 530_000, maxHz: 1_700_000, stepHz: 10_000, channelHz: 10_000,
    modulation: 'AM', unit: 'kHz', decimals: 1, minDecimals: 0, audioBandwidthHz: 4_500,
    summary: 'The classic AM broadcast band: talk, news, sport and music.',
    uses: ['Local and regional AM radio', 'News, talk and sports', 'Emergency information in many countries'],
    region: 'Channels are 10 kHz apart in the Americas (about 530–1700 kHz) and 9 kHz apart in most other regions (531–1602 kHz). This tuner uses the 10 kHz spacing.',
    propagation: 'By day, ground-wave covers tens to a few hundred kilometres. After dark the ionosphere can reflect signals much farther, so distant stations appear at night.',
    landmarks: [],
  },
  {
    id: 'fm', group: 'broadcast', name: 'FM broadcast', short: 'FM',
    minHz: 87_500_000, maxHz: 108_000_000, stepHz: 100_000, channelHz: 200_000,
    modulation: 'FM', unit: 'MHz', decimals: 2, minDecimals: 1, audioBandwidthHz: 15_000,
    summary: 'Wideband FM broadcasting. Audio is carried as small changes in the carrier frequency, which gives low noise and wide audio bandwidth for music.',
    uses: ['Music and local radio', 'News and talk', 'Station names and text via RDS/RBDS data'],
    region: '87.5–108 MHz with 100 kHz spacing in most of the world; 88–108 MHz with 200 kHz spacing (odd tenths in the US) in the Americas; roughly 76–95 MHz in Japan.',
    propagation: 'Line-of-sight: range is typically tens of kilometres, limited by the horizon and terrain.',
    landmarks: [],
  },
  {
    id: 'sw49', group: 'shortwave', name: 'Shortwave 49 m', short: '49 m',
    minHz: 5_900_000, maxHz: 6_200_000, stepHz: 5_000, channelHz: 5_000,
    modulation: 'AM', unit: 'MHz', decimals: 4, minDecimals: 3, audioBandwidthHz: 4_500,
    summary: 'A busy lower shortwave broadcast band, strongest after dark.',
    uses: SHORTWAVE_USES,
    region: 'The 5.900–6.200 MHz allocation is widely used for broadcasting. Exact use and schedules vary by country and season.',
    propagation: SHORTWAVE_PROPAGATION,
    landmarks: [],
  },
  {
    id: 'sw31', group: 'shortwave', name: 'Shortwave 31 m', short: '31 m',
    minHz: 9_400_000, maxHz: 9_900_000, stepHz: 5_000, channelHz: 5_000,
    modulation: 'AM', unit: 'MHz', decimals: 4, minDecimals: 3, audioBandwidthHz: 4_500,
    summary: 'One of the most popular international broadcast bands, useful both day and night.',
    uses: SHORTWAVE_USES,
    region: 'The 9.400–9.900 MHz allocation is widely used for broadcasting. Exact use and schedules vary by country and season.',
    propagation: SHORTWAVE_PROPAGATION,
    landmarks: [],
  },
  {
    id: 'sw25', group: 'shortwave', name: 'Shortwave 25 m', short: '25 m',
    minHz: 11_600_000, maxHz: 12_100_000, stepHz: 5_000, channelHz: 5_000,
    modulation: 'AM', unit: 'MHz', decimals: 4, minDecimals: 3, audioBandwidthHz: 4_500,
    summary: 'A mid-shortwave band that tends to favour daytime and evening paths.',
    uses: SHORTWAVE_USES,
    region: 'The 11.600–12.100 MHz allocation is widely used for broadcasting. Exact use and schedules vary by country and season.',
    propagation: SHORTWAVE_PROPAGATION,
    landmarks: [],
  },
  {
    id: 'sw19', group: 'shortwave', name: 'Shortwave 19 m', short: '19 m',
    minHz: 15_100_000, maxHz: 15_800_000, stepHz: 5_000, channelHz: 5_000,
    modulation: 'AM', unit: 'MHz', decimals: 4, minDecimals: 3, audioBandwidthHz: 4_500,
    summary: 'A higher shortwave band that is strongest in daylight, especially when the sun is active.',
    uses: SHORTWAVE_USES,
    region: 'The 15.100–15.800 MHz allocation is widely used for broadcasting. Exact use and schedules vary by country and season.',
    propagation: SHORTWAVE_PROPAGATION,
    landmarks: [],
  },
  {
    id: 'air', group: 'airsea', name: 'Aviation VHF', short: 'AIR',
    minHz: 108_000_000, maxHz: 137_000_000, stepHz: 25_000, channelHz: 25_000,
    modulation: 'AM', unit: 'MHz', decimals: 4, minDecimals: 3, audioBandwidthHz: 3_000,
    summary: '108–117.975 MHz carries navigation aids (VOR and ILS localizers, which identify themselves in Morse code); 118–137 MHz carries AM voice between pilots and controllers.',
    uses: ['Air traffic control voice', 'VOR and ILS navigation beacons', 'Airport weather broadcasts (ATIS)'],
    region: 'Channel spacing is 25 kHz, and 8.33 kHz in many European airspaces. 121.500 MHz is the international aeronautical emergency frequency. Rules about listening and transmitting differ by country.',
    propagation: 'Line-of-sight, but aircraft fly high, so range to an aircraft at altitude can be 300 km or more.',
    landmarks: [
      { hz: 108_000_000, label: 'Start of navigation segment', note: 'ILS localizers use 108.10–111.95 MHz (odd tenths).' },
      { hz: 118_000_000, label: 'Start of voice segment', note: 'Voice communications run from 118 to 137 MHz.' },
      { hz: 121_500_000, label: '121.500 MHz emergency', note: 'International aeronautical emergency frequency.' },
    ],
  },
  {
    id: 'marine', group: 'airsea', name: 'Marine VHF', short: 'MAR',
    minHz: 156_000_000, maxHz: 162_025_000, stepHz: 25_000, channelHz: 25_000,
    modulation: 'NFM', unit: 'MHz', decimals: 4, minDecimals: 3, audioBandwidthHz: 3_000,
    summary: 'Ship-to-ship, ship-to-shore and distress traffic using narrowband FM.',
    uses: ['Distress, safety and calling', 'Harbour and bridge-to-bridge traffic', 'Digital selective calling and AIS position reports'],
    region: 'Channel 16 (156.800 MHz) is the international distress, safety and calling channel. Channel plans differ slightly between countries.',
    propagation: 'Line-of-sight; typically tens of kilometres between a ship and a shore antenna.',
    landmarks: [
      { hz: 156_800_000, label: 'Channel 16', note: 'International distress, safety and calling channel.' },
    ],
  },
  {
    id: 'ham2m', group: 'other', name: 'Amateur 2 m', short: '2 m',
    minHz: 144_000_000, maxHz: 148_000_000, stepHz: 5_000, channelHz: 20_000,
    modulation: 'NFM', unit: 'MHz', decimals: 4, minDecimals: 3, audioBandwidthHz: 3_000,
    summary: 'A popular amateur-radio VHF band for local FM voice, repeaters and digital modes.',
    uses: ['Local FM voice conversations', 'Repeaters that extend range', 'Digital modes and satellite contacts'],
    region: '144–146 MHz in ITU Region 1; 144–148 MHz in Regions 2 and 3. Transmitting requires an amateur licence, and band plans differ by country.',
    propagation: 'Mostly line-of-sight, extended by repeaters, with occasional long-distance openings.',
    landmarks: [
      { hz: 145_500_000, label: '145.500 MHz', note: 'FM calling frequency in IARU Region 1.' },
      { hz: 146_520_000, label: '146.520 MHz', note: 'National FM simplex calling frequency in the US.' },
    ],
  },
  {
    id: 'cb', group: 'other', name: 'Citizens band (CB)', short: 'CB',
    minHz: 26_965_000, maxHz: 27_405_000, stepHz: 5_000, channelHz: 10_000,
    modulation: 'AM', unit: 'MHz', decimals: 4, minDecimals: 3, audioBandwidthHz: 3_000,
    summary: '40 short-range channels near 27 MHz used by travellers, truckers and hobbyists.',
    uses: ['Short-range voice between vehicles', 'Hobby communication'],
    region: 'In the US, channel 9 (27.065 MHz) is designated for emergency and traveller assistance. Rules for power, modulation and licensing differ by country, and channel frequencies are not evenly spaced.',
    propagation: 'Usually a few kilometres, but occasionally much farther when the ionosphere supports it.',
    landmarks: [
      { hz: 27_065_000, label: 'Channel 9 (US)', note: 'Emergency and traveller assistance in the US.' },
    ],
  },
  {
    id: 'wx', group: 'other', name: 'Weather radio', short: 'WX',
    minHz: 162_350_000, maxHz: 162_600_000, stepHz: 25_000, channelHz: 25_000,
    modulation: 'NFM', unit: 'MHz', decimals: 4, minDecimals: 3, audioBandwidthHz: 3_000,
    summary: 'Continuous weather forecasts and alerts on seven narrowband FM channels (US and Canada).',
    uses: ['Forecasts and severe-weather alerts', 'Automated voice broadcasts'],
    region: 'NOAA Weather Radio in the US and Weatheradio Canada use 162.400, 162.425, 162.450, 162.475, 162.500, 162.525 and 162.550 MHz. Other countries use different arrangements.',
    propagation: 'Line-of-sight from local transmitters, typically 60 km or so.',
    landmarks: [
      { hz: 162_400_000, label: '162.400 MHz', note: 'First of seven weather channels.' },
      { hz: 162_550_000, label: '162.550 MHz', note: 'Last of seven weather channels.' },
    ],
  },
];

const BY_ID = new Map(BANDS.map((b) => [b.id, b]));

export function getBand(id) {
  return BY_ID.get(id);
}

export function bandsInGroup(groupId) {
  return BANDS.filter((b) => b.group === groupId);
}

/** First band whose range contains `hz`, or undefined. */
export function bandForFrequency(hz) {
  return BANDS.find((b) => hz >= b.minHz && hz <= b.maxHz);
}

export const DEFAULT_BAND_ID = 'mw';

/** Human-readable modulation name. */
export function modulationLabel(mod) {
  return { AM: 'AM (amplitude modulation)', FM: 'Wideband FM', NFM: 'Narrowband FM' }[mod] ?? mod;
}
