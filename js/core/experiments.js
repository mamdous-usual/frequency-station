/**
 * Guided experiments. Each has a `setup` that the app applies when the user
 * presses "Load experiment". Experiments never start the microphone for the
 * user: they only select it, and the user must press Start.
 */

export const EXPERIMENTS = [
  {
    id: 'low-high',
    title: 'A low tone and a high tone',
    kind: 'Test tone',
    goal: 'See how pitch maps to position on the spectrum.',
    setup: { mode: 'analyzer', source: 'tone', tone: { wave: 'sine', freqA: 200, secondTone: false, level: 0.5, monitor: true } },
    steps: [
      'Press Start tone and find the single peak. It should sit at 200 Hz.',
      'Drag Frequency A up to 4000 Hz and watch the peak move right.',
      'Switch the axis between Log and Linear. Log spacing gives each octave the same width.',
    ],
    expect: 'A pure sine wave is one spike. Higher pitch means a higher frequency, so the spike moves right.',
  },
  {
    id: 'sine-square',
    title: 'Sine versus square: harmonics',
    kind: 'Test tone',
    goal: 'See why different waveforms sound different.',
    setup: { mode: 'analyzer', source: 'tone', tone: { wave: 'square', freqA: 440, secondTone: false, level: 0.4, monitor: true } },
    steps: [
      'Start the tone. Peaks appear at 440 Hz and at 1320, 2200, 3080 Hz and so on.',
      'Change Waveform to Sine: only the 440 Hz peak remains.',
      'Try Sawtooth: now every multiple of 440 Hz appears (880, 1320, …).',
    ],
    expect: 'A square wave contains odd harmonics (1×, 3×, 5× …). A sawtooth contains all harmonics. A sine has just one.',
  },
  {
    id: 'two-tones',
    title: 'Two tones, two peaks',
    kind: 'Test tone',
    goal: 'See that the spectrum separates frequencies that are mixed together.',
    setup: { mode: 'analyzer', source: 'tone', tone: { wave: 'sine', freqA: 440, secondTone: true, freqB: 660, level: 0.4, monitor: true } },
    steps: [
      'Start the tone: you should see peaks at 440 Hz and 660 Hz (a 3:2 ratio, a musical fifth).',
      'Move Frequency B close to Frequency A and listen for a slow wobble called a beat.',
      'Turn off Second tone to remove the second peak.',
    ],
    expect: 'The spectrum shows each frequency separately, even though your ears hear one blended sound.',
  },
  {
    id: 'white-noise',
    title: 'White noise is flat',
    kind: 'Test tone',
    goal: 'Compare a tone with noise that has energy at every frequency.',
    setup: { mode: 'analyzer', source: 'tone', tone: { wave: 'noise', freqA: 440, secondTone: false, level: 0.3, monitor: true } },
    steps: [
      'Start the tone with Noise selected. The spectrum is a broad, fairly flat band.',
      'Watch the waterfall: a uniform texture, with no steady line.',
      'Switch to Sine and compare: one bright line instead.',
    ],
    expect: 'Noise spreads energy over all frequencies. This is what the “static” between simulated stations resembles.',
  },
  {
    id: 'voice',
    title: 'Your voice has harmonics',
    kind: 'Microphone',
    goal: 'Look at a real sound in real time. Requires microphone permission.',
    setup: { mode: 'analyzer', source: 'mic' },
    steps: [
      'Press Start microphone and allow access when the browser asks.',
      'Hum a steady “aaah”. Look for evenly spaced peaks: your pitch and its harmonics.',
      'Whistle: you should see a much cleaner single peak.',
      'Press Stop microphone when finished.',
    ],
    expect: 'Voices are rich in harmonics; a whistle is close to a pure tone. Nothing is recorded or sent anywhere.',
  },
  {
    id: 'am-fm-bandwidth',
    title: 'AM versus FM audio bandwidth',
    kind: 'Simulated receiver',
    goal: 'Hear and see why FM sounds fuller than AM.',
    setup: { mode: 'receiver', bandId: 'mw', hz: 590_000 },
    steps: [
      'You are tuned to Moth AM (590 kHz), a bright sawtooth tune. Press Power on audio, then check the audio spectrum: energy stops near 4.5 kHz.',
      'Switch to the FM band and tune to Lantern FM (88.5 MHz), which plays the same tune.',
      'Compare the audio spectrum: it now extends much higher, up to about 15 kHz.',
    ],
    expect: 'This simulation limits AM audio to about 4.5 kHz and FM to about 15 kHz, which mirrors how broadcast channels are used in practice.',
  },
  {
    id: 'static',
    title: 'Static between stations',
    kind: 'Simulated receiver',
    goal: 'Explore signal strength, noise and FM “quieting”.',
    setup: { mode: 'receiver', bandId: 'fm', hz: 90_000_000 },
    steps: [
      'You are tuned between FM stations. Press Power on audio: the meter is low and hiss dominates.',
      'Slowly tune toward 91.3 MHz and watch the meter rise as the hiss drops away.',
      'Repeat on medium wave (MW) and compare: AM fades into noise gradually, while FM quiets abruptly once the signal is strong enough.',
    ],
    expect: 'Stronger signals mean a better signal-to-noise ratio. FM has a threshold, below which noise is heavy and above which it is much quieter.',
  },
];

export function getExperiment(id) {
  return EXPERIMENTS.find((e) => e.id === id);
}
