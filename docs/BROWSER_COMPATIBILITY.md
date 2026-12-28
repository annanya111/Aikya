# Aikya — Browser Compatibility Assessment

**Status:** Phase 0 Planning Matrix (empirical verification pending Phases 1–5)  
**Legend:** `✅ Full / Reliable` · `⚠️ Partial / OS-Dependent` · `❌ Unsupported / Unavailable` · `🧪 Experimental`

| Capability | Chrome (Desktop) | Edge (Desktop) | Firefox (Desktop) | Safari (macOS) | Android Chrome | iOS Safari |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| 1:1 Audio & Video (`getUserMedia` + WebRTC) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Perfect Negotiation | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Browser Tab Screen Share (`getDisplayMedia`) | ✅ | ✅ | ⚠️ (differs) | ⚠️ (limited) | ❌ | ❌ |
| Application Window Share | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Entire Screen Share | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Shared Tab Audio Capture | ✅ | ✅ | ⚠️ (limited/OS) | ❌ | ❌ | ❌ |
| Shared System Audio Capture | ✅ (Win / newer macOS) | ✅ (Win / newer macOS) | ⚠️ (OS-dep.) | ❌ | ❌ | ❌ |
| Speaker Output Selection (`setSinkId`) | ✅ | ✅ | ⚠️ (behind pref/new) | ❌ / Limited | ❌ | ❌ |
| `getStats()` Full Video Freeze Metrics | ✅ | ✅ | ⚠️ (subset) | ⚠️ (subset) | ✅ | ⚠️ (subset) |
| `RTCRtpSender.setParameters()` | ✅ | ✅ | ✅ | ⚠️ (partial) | ✅ | ⚠️ (partial) |
| `MediaStreamTrack.contentHint` | ✅ | ✅ | ✅ | ⚠️ | ✅ | ⚠️ |
| `playoutDelayHint` (Experimental) | 🧪 | 🧪 | ❌ | ❌ | 🧪 | ❌ |
| Web Audio Gain / Ducking | ✅ | ✅ | ✅ | ⚠️ (gesture req.) | ⚠️ (gesture req.) | ⚠️ (gesture req.) |
| Aikya Play Multiplayer Games | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

---

## Development & Graceful Degradation Strategy

1. **Primary Dev/Test Target:** Desktop Chromium (Google Chrome & Microsoft Edge — both verified installed locally on `D:\aikya` workstation).
2. **Feature Detection Over User-Agent Sniffing:** Always check `'getDisplayMedia' in navigator.mediaDevices`, `'setSinkId' in HTMLMediaElement.prototype`, `'playoutDelayHint' in receiver`, and stat-field presence before calling or displaying metrics.
3. **Clear Disabled-Feature UX:** Never render a dead button. On mobile browsers lacking `getDisplayMedia()`, display a calm notice explaining that screen sharing is available on desktop browsers while camera, voice, chat, and `Aikya Play` continue working.
4. **Missing Shared Audio Fallback:** Detect `screenStream.getAudioTracks().length === 0` after capture starts and clearly explain how to enable tab/system audio where supported (or why the current OS/browser does not supply it).
5. **iOS / Autoplay Unlock:** Handle `HTMLMediaElement.play()` promise rejections gracefully and show a one-tap "Enable sound" control if the browser requires an explicit gesture.
