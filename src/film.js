// Makes an MP4 of the whole loop. Every frame is drawn in turn rather than recorded live, so a slow computer
// takes longer but the film is just as smooth. The browser's own encoder does the work; nothing is uploaded.
import { Muxer, ArrayBufferTarget } from '../vendor/mp4-muxer/mp4-muxer.js';

export const canFilm = () => typeof VideoEncoder === 'function' && typeof VideoFrame === 'function';
export const fileName = (title, ext) => `${title.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'claymaid'}.${ext}`;

async function settings(width, height, fps) {
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
    const config = { codec, width, height, framerate: fps, bitrate: 6e6 };
    if ((await VideoEncoder.isConfigSupported(config).catch(() => null))?.supported) return config;
  }
  return null;
}

// draw(ctx, seconds) paints one frame. Resolves to a Blob, or to null when signal is aborted.
export async function film({ width, height, fps, seconds, draw, progress, signal }) {
  const config = await settings(width, height, fps);
  if (!config) throw new Error('This browser cannot write MP4 video.');
  const target = new ArrayBufferTarget(), muxer = new Muxer({ target, fastStart: 'in-memory', video: { codec: 'avc', width, height, frameRate: fps } });
  let broken = null;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { broken = e; } });
  encoder.configure(config);
  const canvas = new OffscreenCanvas(width, height), ctx = canvas.getContext('2d', { alpha: false }), count = Math.round(seconds * fps);
  try {
    for (let i = 0; i < count; i++) {
      if (signal.aborted) return null;
      if (broken) throw broken;
      draw(ctx, i / fps);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 }); frame.close();
      progress((i + 1) / count);
      // Let the page breathe, and let the encoder catch up.
      do await new Promise((next) => setTimeout(next)); while (encoder.encodeQueueSize > 4 && !broken && !signal.aborted);
    }
    await encoder.flush();
    if (broken) throw broken;
    muxer.finalize();
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally { if (encoder.state !== 'closed') encoder.close(); }
}
