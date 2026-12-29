/**
 * Microphone input for spectrum analysis.
 *
 * Privacy and safety rules enforced here:
 *  - getUserMedia is only called from start(), which the UI calls only after
 *    an explicit click on "Start microphone".
 *  - The microphone is connected to the analysis bus ONLY. It is never routed
 *    to the speakers, so there is no playback or feedback.
 *  - Audio is never recorded, stored or sent anywhere.
 *  - stop() stops every track, which releases the device and turns off the
 *    browser's recording indicator. It is also called if the device is
 *    unplugged and when the page is hidden for navigation or closed.
 */

import { describeMicError, micSupport } from '../core/micErrors.js';

export class MicInput {
  /** @param {import('./engine.js').AudioEngine} engine */
  constructor(engine, onChange = () => {}) {
    this.engine = engine;
    this.onChange = onChange;
    this.state = 'idle'; // idle | requesting | active | error
    this.error = null;
    this.stream = null;
    this.source = null;
    this.label = '';
  }

  static support() {
    return micSupport({
      isSecureContext: window.isSecureContext,
      mediaDevices: navigator.mediaDevices,
    });
  }

  #set(state, error = null) {
    this.state = state;
    this.error = error;
    this.onChange(state, error);
  }

  async start() {
    if (this.state === 'requesting' || this.state === 'active') return;
    const support = MicInput.support();
    if (!support.ok) {
      this.#set('error', { code: 'unsupported', title: 'Microphone unavailable', message: support.reason });
      return;
    }
    this.#set('requesting');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        // Raw signal for honest analysis: processing would alter the spectrum.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false,
      });
    } catch (err) {
      this.#set('error', describeMicError(err));
      return;
    }
    // The user may have pressed Stop while the permission prompt was open.
    if (this.state !== 'requesting') {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    try {
      const ctx = await this.engine.ensure();
      this.stream = stream;
      const track = stream.getAudioTracks()[0];
      this.label = track ? track.label : '';
      if (track) track.addEventListener('ended', () => this.#deviceLost(stream));
      this.source = ctx.createMediaStreamSource(stream);
      this.source.connect(this.engine.analysisBus); // analysis only, never audible
      this.#set('active');
    } catch (err) {
      stream.getTracks().forEach((t) => t.stop());
      this.#set('error', describeMicError(err));
    }
  }

  #deviceLost(stream) {
    if (this.stream !== stream) return;
    this.#release();
    this.#set('error', {
      code: 'lost',
      title: 'Microphone disconnected',
      message: 'The audio input stopped (it may have been unplugged or revoked). Press Start microphone to try again.',
    });
  }

  #release() {
    if (this.source) { try { this.source.disconnect(); } catch { /* ignore */ } }
    this.source = null;
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.label = '';
  }

  /** One-click stop: releases the device. Safe to call at any time. */
  stop() {
    const wasBusy = this.state === 'requesting' || this.state === 'active';
    this.#release();
    if (wasBusy || this.state === 'error') this.#set('idle');
  }

  get active() {
    return this.state === 'active';
  }
}
