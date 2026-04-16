export function decodeBase64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export async function decodeToAudioBuffer(
  ctx: AudioContext,
  b64: string,
): Promise<AudioBuffer> {
  const buf = decodeBase64ToArrayBuffer(b64);
  return ctx.decodeAudioData(buf.slice(0));
}

export function computePeaks(buffer: AudioBuffer, bars: number): number[] {
  const channel = buffer.getChannelData(0);
  const len = channel.length;
  const chunk = Math.floor(len / bars) || 1;
  const out: number[] = [];
  for (let i = 0; i < bars; i++) {
    const start = i * chunk;
    const end = Math.min(start + chunk, len);
    let max = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(channel[j] ?? 0);
      if (v > max) max = v;
    }
    out.push(max);
  }
  const m = Math.max(...out, 1e-6);
  return out.map((v) => v / m);
}
