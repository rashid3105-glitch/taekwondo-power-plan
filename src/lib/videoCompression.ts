/**
 * Client-side match video compression (WebCodecs via mediabunny).
 * Large recordings are re-encoded to ≤720p, 30 fps, ~2 Mbps H.264 MP4 before upload.
 * Falls back to the original file when the device cannot compress it.
 */
export const COMPRESS_THRESHOLD = 25 * 1024 * 1024;
export const TARGET_HEIGHT = 720;
export const TARGET_FPS = 30;
export const TARGET_VIDEO_BITRATE = 2_000_000;
export const TARGET_AUDIO_BITRATE = 96_000;

export function shouldCompress(size: number): boolean {
  return size > COMPRESS_THRESHOLD;
}

export async function compressMatchVideo(file: File, onProgress?: (p: number) => void): Promise<File> {
  if (!shouldCompress(file.size) || typeof VideoEncoder === "undefined") return file;
  try {
    const mb = await import("mediabunny");
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    const target = new mb.BufferTarget();
    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const conversion = await mb.Conversion.init({
      input, output,
      video: { height: TARGET_HEIGHT, fit: "contain", frameRate: TARGET_FPS, codec: "avc", bitrate: TARGET_VIDEO_BITRATE },
      audio: { codec: "aac", bitrate: TARGET_AUDIO_BITRATE },
      showWarnings: false,
    });
    if (!conversion.isValid) return file;
    conversion.onProgress = (p) => onProgress?.(Math.round(p * 100));
    await conversion.execute();
    const buf = target.buffer;
    if (!buf || buf.byteLength >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".mp4";
    return new File([buf], name, { type: "video/mp4", lastModified: Date.now() });
  } catch (e) {
    console.warn("Video compression failed, using original", e);
    return file;
  }
}

export function formatMB(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024 / 1024))} MB`;
}
