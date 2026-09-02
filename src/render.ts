import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  type GraphicsObject,
  type Viewbox,
  getBounds,
  getPngBufferFromGraphicsObject,
} from "graphics-debug";
import type { CameraMode, CapturedFrame, VideoFormat } from "./types";

export const renderVideo = async ({
  frames,
  outputPath,
  format,
  fps = 30,
  speed = 0.5,
  width = 1280,
  height = 720,
  finalHoldSeconds = 2,
  camera = "stable",
  ffmpegPath = process.env.SRJ_VIDEO_FFMPEG_PATH ?? "ffmpeg",
}: {
  frames: CapturedFrame[];
  outputPath: string;
  format: VideoFormat;
  fps?: number;
  speed?: number;
  width?: number;
  height?: number;
  finalHoldSeconds?: number;
  camera?: CameraMode;
  ffmpegPath?: string;
}): Promise<{ outputPath: string; encodedFrames: number }> => {
  if (frames.length === 0)
    throw new Error("Cannot render a video with no frames.");

  const absoluteOutputPath = resolve(outputPath);
  await mkdir(dirname(absoluteOutputPath), { recursive: true });
  const framesDirectory = await mkdtemp(join(tmpdir(), "srj-video-"));
  const playbackFps = fps * speed;

  try {
    const expandedFrames = expandHeldFrames(frames, playbackFps);
    const viewbox = getVideoViewbox(
      expandedFrames.map((frame) => frame.graphics),
      camera,
    );
    await renderPngFrames({
      frames: expandedFrames,
      framesDirectory,
      viewbox,
      width,
      height,
    });
    await encodePngFrames({
      framesDirectory,
      outputPath: absoluteOutputPath,
      format,
      playbackFps,
      finalHoldSeconds,
      ffmpegPath,
    });
    return {
      outputPath: absoluteOutputPath,
      encodedFrames: expandedFrames.length,
    };
  } finally {
    await rm(framesDirectory, { recursive: true, force: true });
  }
};

export const expandHeldFrames = (
  frames: CapturedFrame[],
  playbackFps: number,
): CapturedFrame[] => {
  const expanded: CapturedFrame[] = [];
  for (const frame of frames) {
    expanded.push(frame);
    const extraCopies = Math.max(
      0,
      Math.ceil((frame.holdMs / 1_000) * playbackFps) - 1,
    );
    for (let copyIndex = 0; copyIndex < extraCopies; copyIndex++) {
      expanded.push(frame);
    }
  }
  return expanded;
};

export const getVideoViewbox = (
  frames: GraphicsObject[],
  camera: CameraMode = "stable",
): Viewbox => {
  const allBounds = frames.map((frame) => getBounds(frame));
  const bounds =
    camera === "stable" ? withoutExtremeBounds(allBounds) : allBounds;
  const viewbox = {
    minX: Math.min(...bounds.map((bound) => bound.minX)),
    maxX: Math.max(...bounds.map((bound) => bound.maxX)),
    minY: Math.min(...bounds.map((bound) => bound.minY)),
    maxY: Math.max(...bounds.map((bound) => bound.maxY)),
  };

  if (viewbox.minX === viewbox.maxX) {
    viewbox.minX -= 0.5;
    viewbox.maxX += 0.5;
  }
  if (viewbox.minY === viewbox.maxY) {
    viewbox.minY -= 0.5;
    viewbox.maxY += 0.5;
  }
  return viewbox;
};

const withoutExtremeBounds = (bounds: Viewbox[]): Viewbox[] => {
  if (bounds.length < 3) return bounds;
  const widths = bounds
    .map((bound) => bound.maxX - bound.minX)
    .sort((a, b) => a - b);
  const heights = bounds
    .map((bound) => bound.maxY - bound.minY)
    .sort((a, b) => a - b);
  const medianWidth = widths[Math.floor(widths.length / 2)] ?? 0;
  const medianHeight = heights[Math.floor(heights.length / 2)] ?? 0;
  const filtered = bounds.filter(
    (bound) =>
      bound.maxX - bound.minX <= medianWidth * 4 &&
      bound.maxY - bound.minY <= medianHeight * 4,
  );
  return filtered.length > 0 ? filtered : bounds;
};

const renderPngFrames = async ({
  frames,
  framesDirectory,
  viewbox,
  width,
  height,
}: {
  frames: CapturedFrame[];
  framesDirectory: string;
  viewbox: Viewbox;
  width: number;
  height: number;
}): Promise<void> => {
  let nextFrameIndex = 0;
  const workers = Array.from(
    { length: Math.min(4, frames.length) },
    async () => {
      while (nextFrameIndex < frames.length) {
        const frameIndex = nextFrameIndex++;
        const png = await getPngBufferFromGraphicsObject(
          frames[frameIndex]?.graphics,
          {
            backgroundColor: "white",
            pngWidth: width,
            pngHeight: height,
            viewbox,
            padding: 40,
          },
        );
        await writeFile(
          join(
            framesDirectory,
            `frame-${frameIndex.toString().padStart(6, "0")}.png`,
          ),
          png,
        );
      }
    },
  );
  await Promise.all(workers);
};

const encodePngFrames = async ({
  framesDirectory,
  outputPath,
  format,
  playbackFps,
  finalHoldSeconds,
  ffmpegPath,
}: {
  framesDirectory: string;
  outputPath: string;
  format: VideoFormat;
  playbackFps: number;
  finalHoldSeconds: number;
  ffmpegPath: string;
}): Promise<void> => {
  const codecArgs =
    format === "mp4"
      ? ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
      : [
          "-c:v",
          "libvpx-vp9",
          "-crf",
          "30",
          "-b:v",
          "0",
          "-pix_fmt",
          "yuv420p",
        ];
  const args = [
    "-y",
    "-loglevel",
    "error",
    "-framerate",
    `${playbackFps}`,
    "-i",
    join(framesDirectory, "frame-%06d.png"),
    "-vf",
    `tpad=stop_mode=clone:stop_duration=${finalHoldSeconds}`,
    ...codecArgs,
    outputPath,
  ];

  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(ffmpegPath, args, {
      stdio: ["ignore", "ignore", "pipe"],
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      reject(
        new Error(
          error.message.includes("ENOENT")
            ? "FFmpeg was not found. Install ffmpeg or set SRJ_VIDEO_FFMPEG_PATH."
            : `Could not start FFmpeg: ${error.message}`,
        ),
      );
    });
    child.on("close", (code) => {
      if (code === 0) return resolvePromise();
      reject(
        new Error(
          `FFmpeg exited with code ${code}.${stderr.trim() ? ` ${stderr.trim()}` : ""}`,
        ),
      );
    });
  });
};
