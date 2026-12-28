/**
 * Best-effort Opus stereo preference helper for shared multimedia audio (screen share).
 * Never forces stereo on speech-only mic tracks; safe no-op if browser SDP format differs.
 */
export function preferStereoOpusSdp(
  sdp: string,
  options: { screenAudioMid?: string | null; maxAverageBitrate?: number; enableStereo: boolean },
): string {
  if (!options.enableStereo) return sdp;
  const maxAvg = options.maxAverageBitrate ?? 128_000;
  const sections = sdp.split(/\r?\n(?=m=)/);

  const updated = sections.map((section) => {
    if (!section.startsWith('m=audio ')) return section;
    // If a specific mid is provided, target only the shared multimedia audio section
    if (options.screenAudioMid) {
      const midMatch = section.match(/^a=mid:([^\r\n]+)/m);
      if (midMatch?.[1] !== options.screenAudioMid) return section;
    }

    const opusMatch = section.match(/^a=rtpmap:(\d+)\s+opus\/48000\/2/im);
    const payloadType = opusMatch?.[1];
    if (!payloadType) return section;

    const fmtpRegex = new RegExp(`^a=fmtp:${payloadType}\\s+([^\\r\\n]+)`, 'm');
    const existingFmtp = section.match(fmtpRegex);

    if (existingFmtp?.[1]) {
      const params = existingFmtp[1]
        .split(';')
        .map((p) => p.trim())
        .filter((p) => p.length > 0 && !p.startsWith('stereo=') && !p.startsWith('sprop-stereo=') && !p.startsWith('maxaveragebitrate='));
      params.push('stereo=1', 'sprop-stereo=1', `maxaveragebitrate=${maxAvg}`);
      return section.replace(fmtpRegex, `a=fmtp:${payloadType} ${params.join(';')}`);
    }

    return `${section}\r\na=fmtp:${payloadType} minptime=10;useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=${maxAvg}`;
  });

  return updated.join('\r\n');
}
