import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Re-encodes a video to a web-friendly H.264/AAC MP4 — resolution capped at
 * 1920px wide, and the moov atom moved to the front of the file (faststart)
 * so playback can begin before the whole file has downloaded. Phone-camera
 * footage (often 4K, 80-100+ Mbps, sometimes HEVC in a .mov container) is
 * the case this exists for: it's routinely 5-10x smaller afterwards, which
 * is the difference between a testimonial video starting instantly and it
 * spinning for a minute on a visitor's mobile connection.
 *
 * Returns null if ffmpeg isn't installed or the encode fails for any reason
 * — the caller falls back to storing the original file untouched. This is
 * an optimization, never a requirement for an upload to succeed.
 */
export async function transcodeVideoForWeb(inputBuffer: Buffer): Promise<Buffer | null> {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "ojaskaraa-video-"));
  const inputPath = path.join(tmpDir, "input");
  const outputPath = path.join(tmpDir, "output.mp4");

  try {
    await writeFile(inputPath, inputBuffer);

    const ok = await new Promise<boolean>((resolve) => {
      let proc: ReturnType<typeof spawn>;
      try {
        proc = spawn("ffmpeg", [
          "-y",
          "-i", inputPath,
          "-c:v", "libx264",
          "-preset", "veryfast",
          "-crf", "26",
          "-vf", "scale='min(1920,iw)':-2",
          "-pix_fmt", "yuv420p",
          "-c:a", "aac",
          "-b:a", "128k",
          "-movflags", "+faststart",
          outputPath,
        ]);
      } catch {
        resolve(false);
        return;
      }
      proc.on("error", () => resolve(false));
      proc.on("close", (code) => resolve(code === 0));
    });

    if (!ok) return null;
    return await readFile(outputPath);
  } catch {
    return null;
  } finally {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
