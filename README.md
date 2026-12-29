# Frequency Station

**Frequency Station** is an interactive, browser-based radio simulation and spectrum analyzer. Experience the feel of tuning a vintage radio, explore fictional stations, and visualize sound in real time—all from your web browser.

> **Note:** This is a software simulation. It does not receive real radio broadcasts. All stations and audio are generated within your browser.

---

## Live Demo

Try Frequency Station instantly:  
[Live Demo](#)  
<!-- Replace # with your Vercel link after deployment -->

---

## What is Frequency Station?

Frequency Station recreates the experience of using a classic radio receiver, complete with a slide-rule dial, tuning knob, and a live spectrum analyzer. It’s designed for education, exploration, and fun—no hardware required.

- **Tune across 12 educational bands** (AM, FM, shortwave, aviation, marine, amateur, CB, weather, and more)
- **Discover 40 fictional stations** with unique sounds and signals
- **Visualize audio** with a real-time spectrum and waterfall display
- **Experiment with test tones and your microphone** to see live audio analysis
- **Learn about radio concepts** through guided experiments and interactive illustrations

---

## Features

- **Vintage radio interface:** Drag the glass, turn the knob, use mouse, touch, or keyboard for tuning.
- **12 educational bands:** Includes regional notes and landmark frequencies.
- **Go-to-frequency box:** Enter frequencies directly (e.g., `95.7 MHz`, `1010 kHz`).
- **Simulated receiver:** Realistic audio blending, signal strength, and fading effects.
- **Live spectrum analyzer:** Log/linear axes, dB scale, peak detection, waterfall, and PNG snapshots.
- **Analyzer mode:** Visualize test tones or your microphone input.
- **Guided experiments:** Learn about AM/FM, modulation, and more.
- **Shareable links:** Copy your tuning or share with friends.
- **Dark theme:** Designed for a classic radio look and feel.

---

## Audio & Privacy

- The microphone is only activated when you choose and allow it.
- Microphone input is used for analysis only—never played back, recorded, or uploaded.
- Clear indicators show when the microphone is live.
- All audio starts from user interaction (no autoplay surprises).
- Safe defaults: capped volume, limiter, and smooth transitions.

---

## Project Structure

```
index.html
css/                  # Stylesheets
js/main.js            # Main logic and wiring
js/core/              # Core logic (units, bands, stations, signal, etc.)
js/audio/             # Audio engine and sources
js/ui/                # UI components (dial, meter, spectrum, etc.)
js/utils/             # Utilities (DOM, canvas, storage)
tests/                # Core logic tests
```

---

## Limitations

- This is not a real radio or a full propagation/demodulation simulator.
- All stations and signals are fictional and for educational purposes only.
- Band information is general and not regulatory advice.
- Spectrum range depends on your device’s audio hardware.
- Requires a modern browser with Web Audio API support.

---

## Who is this for?

- **Educators and students** exploring radio and audio concepts
- **Hobbyists** interested in radio, audio, or spectrum analysis
- **Anyone** curious about how radios work or how sound looks

---

## License

This project is released under the MIT License. See the LICENSE file for details.
