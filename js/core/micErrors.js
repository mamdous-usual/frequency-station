/**
 * Turn microphone failures into clear, actionable messages.
 * Pure functions: the environment is passed in so they can be tested.
 */

/** Can this page request a microphone at all? */
export function micSupport(env) {
  if (!env.isSecureContext) {
    return {
      ok: false,
      reason: 'Microphone access needs a secure page (https:// or localhost). Open this app from a secure address.',
    };
  }
  if (!env.mediaDevices || typeof env.mediaDevices.getUserMedia !== 'function') {
    return { ok: false, reason: 'This browser does not support microphone capture.' };
  }
  return { ok: true, reason: '' };
}

export function describeMicError(err) {
  const name = err && err.name ? err.name : 'Error';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return {
        code: 'denied',
        title: 'Microphone blocked',
        message: 'Permission was denied. Allow microphone access in your browser’s site settings (usually the icon beside the address bar), then try again.',
      };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        code: 'no-device',
        title: 'No microphone found',
        message: 'No audio input device was found. Connect a microphone and try again, or use the built-in test tone instead.',
      };
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        code: 'busy',
        title: 'Microphone unavailable',
        message: 'The microphone is in use by another app or blocked by the system. Close other apps that use it and try again.',
      };
    case 'OverconstrainedError':
      return {
        code: 'constraints',
        title: 'Microphone settings not supported',
        message: 'The selected microphone cannot satisfy the requested audio settings.',
      };
    case 'SecurityError':
      return {
        code: 'insecure',
        title: 'Blocked by security policy',
        message: 'The browser blocked microphone access for this page. Make sure it is served over https:// or from localhost and is not embedded in a restricted frame.',
      };
    case 'AbortError':
      return {
        code: 'aborted',
        title: 'Microphone request interrupted',
        message: 'The request was interrupted before it finished. Please try again.',
      };
    default:
      return {
        code: 'unknown',
        title: 'Could not start the microphone',
        message: `Something went wrong (${name}). Please try again.`,
      };
  }
}
