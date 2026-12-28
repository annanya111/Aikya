export interface BrowserCapabilities {
  hasWebRTC: boolean;
  hasGetUserMedia: boolean;
  hasGetDisplayMedia: boolean;
  hasSetSinkId: boolean;
  isLikelyMobile: boolean;
}

export function detectBrowserCapabilities(): BrowserCapabilities {
  const hasMediaDevices = typeof navigator !== 'undefined' && 'mediaDevices' in navigator;
  const hasGetUserMedia =
    hasMediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function';
  const hasGetDisplayMedia =
    hasMediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function';
  const hasWebRTC = typeof window !== 'undefined' && typeof window.RTCPeerConnection === 'function';
  const hasSetSinkId =
    typeof HTMLMediaElement !== 'undefined' &&
    'setSinkId' in HTMLMediaElement.prototype;
  const isLikelyMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  return {
    hasWebRTC,
    hasGetUserMedia,
    hasGetDisplayMedia,
    hasSetSinkId,
    isLikelyMobile,
  };
}
