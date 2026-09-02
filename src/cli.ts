#!/usr/bin/env bun
import { readFile } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import type { SimpleRouteJson } from "@tscircuit/capacity-autorouter";
import { Command } from "commander";
import { captureSolverFrames } from "./capture";
import {
  PIPELINE_DESCRIPTIONS,
  createPipelineSolver,
  parsePipelineNumber,
} from "./pipelines";
import { renderVideo } from "./render";
import { installSkill, skillMarkdown } from "./skill";
import type {
  CameraMode,
  CaptureErrorMode,
  PipelineNumber,
  VideoFormat,
  VisualizationView,
} from "./types";

type CliOptions = {
  pipeline: string;
  output?: string;
  format?: string;
  view: string;
  captureErrors: string;
  every: string;
  speed: string;
  stageHold: string;
  fps: string;
  maxFrames: string;
  maxIterations: string;
  width: string;
  height: string;
  finalHold: string;
  camera: string;
  listPipelines?: boolean;
};

const program = new Command();
program
  .name("srj-video")
  .description(
    "Render a selectable tscircuit autorouter Pipeline from SRJ JSON",
  )
  .argument("[input]", "Path to a SimpleRouteJson .json file")
  .option("-p, --pipeline <number>", "Autorouter Pipeline 1-10", "9")
  .option("-o, --output <path>", "Output .mp4 or .webm path")
  .option("--format <format>", "Video format: mp4 or webm")
  .option(
    "--view <view>",
    "Visualization method: visualize or preview",
    "visualize",
  )
  .option(
    "--capture-errors <mode>",
    "Visualization error policy: fail or hold",
    "hold",
  )
  .option("--every <iterations>", "Capture every N solver iterations", "10")
  .option("--speed <multiplier>", "Playback speed multiplier", "0.5")
  .option(
    "--stage-hold <milliseconds>",
    "Minimum hold for meaningful Pipeline stage changes",
    "500",
  )
  .option("--fps <number>", "Base frames per second", "30")
  .option("--max-frames <number>", "Maximum unique captured frames", "2000")
  .option("--max-iterations <number>", "Maximum solver iterations", "1000000")
  .option("--width <pixels>", "Video width", "1280")
  .option("--height <pixels>", "Video height", "720")
  .option("--final-hold <seconds>", "Final frame hold", "2")
  .option("--camera <mode>", "Camera bounds: stable or all", "stable")
  .option("--list-pipelines", "List selectable Pipelines")
  .action(async (input: string | undefined, options: CliOptions) => {
    if (options.listPipelines) {
      printPipelines();
      return;
    }
    if (!input) throw new Error("An SRJ JSON input path is required.");

    const pipeline = parsePipelineNumber(options.pipeline);
    const every = parsePositiveInteger(options.every, "--every");
    const speed = parsePositiveNumber(options.speed, "--speed");
    const stageHoldMs = parseNonNegativeNumber(
      options.stageHold,
      "--stage-hold",
    );
    const fps = parsePositiveNumber(options.fps, "--fps");
    const maxFrames = parsePositiveInteger(options.maxFrames, "--max-frames");
    const maxIterations = parsePositiveInteger(
      options.maxIterations,
      "--max-iterations",
    );
    const width = parseEvenPositiveInteger(options.width, "--width");
    const height = parseEvenPositiveInteger(options.height, "--height");
    const finalHoldSeconds = parseNonNegativeNumber(
      options.finalHold,
      "--final-hold",
    );
    const view = parseView(options.view);
    const captureErrors = parseCaptureErrors(options.captureErrors);
    const camera = parseCamera(options.camera);
    const format = resolveFormat(options);
    const outputPath =
      options.output ?? `${getInputName(input)}-pipeline${pipeline}.${format}`;
    const srj = await loadSrj(input);

    console.log(
      `Running Pipeline ${pipeline} (${PIPELINE_DESCRIPTIONS[pipeline]}) at ${speed}x...`,
    );
    const solver = createPipelineSolver({ pipeline, srj });
    const captured = await captureSolverFrames({
      solver,
      view,
      every,
      stageHoldMs,
      maxFrames,
      maxIterations,
      captureErrors,
    });
    const rendered = await renderVideo({
      frames: captured.frames,
      outputPath,
      format,
      fps,
      speed,
      width,
      height,
      finalHoldSeconds,
      camera,
    });

    console.log(
      `Created ${rendered.outputPath} from ${captured.frames.length} unique visual frames (${rendered.encodedFrames} timed frames, ${captured.iterations} solver iterations).`,
    );
    if (captured.visualizationErrors > 0) {
      console.warn(
        `Held the previous valid frame across ${captured.visualizationErrors} visualization error(s).`,
      );
    }
    if (captured.failure) {
      console.error(`Pipeline failed: ${captured.failure.message}`);
      process.exitCode = 1;
    }
  });

program
  .command("skill")
  .description("Print or install the bundled Codex skill for srj-video")
  .option("--install", "Install the skill into Codex")
  .option(
    "--directory <path>",
    "Skills directory (default: $CODEX_HOME/skills or ~/.codex/skills)",
  )
  .option("--force", "Replace a different existing srj-video skill")
  .action(
    async (options: {
      install?: boolean;
      directory?: string;
      force?: boolean;
    }) => {
      if (!options.install) {
        process.stdout.write(skillMarkdown);
        return;
      }

      const result = await installSkill({
        skillsDirectory: options.directory,
        force: options.force,
      });
      console.log(
        result.status === "installed"
          ? `Installed srj-video skill at ${result.path}`
          : `srj-video skill is already installed at ${result.path}`,
      );
    },
  );

const loadSrj = async (inputPath: string): Promise<SimpleRouteJson> => {
  const absolutePath = resolve(inputPath);
  let value: unknown;
  try {
    value = JSON.parse(await readFile(absolutePath, "utf8"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read SRJ JSON "${absolutePath}": ${message}`);
  }

  if (!isRecord(value)) throw new Error("SRJ root must be a JSON object.");
  if (!isRecord(value.bounds)) throw new Error("SRJ must contain bounds.");
  if (!Array.isArray(value.connections)) {
    throw new Error("SRJ must contain a connections array.");
  }
  if (!Array.isArray(value.obstacles)) {
    throw new Error("SRJ must contain an obstacles array.");
  }
  if (typeof value.layerCount !== "number") {
    throw new Error("SRJ must contain a numeric layerCount.");
  }
  return value as unknown as SimpleRouteJson;
};

const printPipelines = (): void => {
  for (const [pipeline, description] of Object.entries(PIPELINE_DESCRIPTIONS)) {
    console.log(`${pipeline.padStart(2)}  ${description}`);
  }
};

const resolveFormat = (options: CliOptions): VideoFormat => {
  const explicit = options.format?.toLowerCase();
  if (explicit && explicit !== "mp4" && explicit !== "webm") {
    throw new Error(
      `--format must be mp4 or webm, received "${options.format}".`,
    );
  }
  if (explicit) return explicit as VideoFormat;
  return options.output && extname(options.output).toLowerCase() === ".webm"
    ? "webm"
    : "mp4";
};

const parseView = (value: string): VisualizationView => {
  if (value === "visualize" || value === "preview") return value;
  throw new Error(`--view must be visualize or preview, received "${value}".`);
};

const parseCaptureErrors = (value: string): CaptureErrorMode => {
  if (value === "fail" || value === "hold") return value;
  throw new Error(
    `--capture-errors must be fail or hold, received "${value}".`,
  );
};

const parseCamera = (value: string): CameraMode => {
  if (value === "stable" || value === "all") return value;
  throw new Error(`--camera must be stable or all, received "${value}".`);
};

const parsePositiveInteger = (value: string, option: string): number => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(
      `${option} must be a positive integer, received "${value}".`,
    );
  }
  return parsed;
};

const parseEvenPositiveInteger = (value: string, option: string): number => {
  const parsed = parsePositiveInteger(value, option);
  if (parsed % 2 !== 0) throw new Error(`${option} must be an even number.`);
  return parsed;
};

const parsePositiveNumber = (value: string, option: string): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(
      `${option} must be a positive number, received "${value}".`,
    );
  }
  return parsed;
};

const parseNonNegativeNumber = (value: string, option: string): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${option} must be non-negative, received "${value}".`);
  }
  return parsed;
};

const getInputName = (inputPath: string): string =>
  basename(inputPath)
    .replace(/\.srj\.json$/i, "")
    .replace(/\.json$/i, "");

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

try {
  await program.parseAsync();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
