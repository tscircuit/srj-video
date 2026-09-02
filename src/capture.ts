import { createHash } from "node:crypto";
import type { GraphicsObject } from "graphics-debug";
import type {
  CaptureErrorMode,
  CaptureResult,
  CapturedFrame,
  SolverLike,
  VisualizationView,
} from "./types";

export const captureSolverFrames = async ({
  solver,
  view = "visualize",
  every = 10,
  stageHoldMs = 500,
  maxFrames = 2_000,
  maxIterations = 1_000_000,
  captureErrors = "hold",
}: {
  solver: SolverLike;
  view?: VisualizationView;
  every?: number;
  stageHoldMs?: number;
  maxFrames?: number;
  maxIterations?: number;
  captureErrors?: CaptureErrorMode;
}): Promise<CaptureResult> => {
  const frames: CapturedFrame[] = [];
  let visualizationErrors = 0;
  let failure: Error | null = null;
  let observedStage = getStageName(solver);
  let previousHash: string | null = null;

  const capture = async (stageChanged: boolean): Promise<void> => {
    let graphics: GraphicsObject;
    try {
      graphics = await getGraphics(solver, view);
    } catch (error) {
      visualizationErrors++;
      if (captureErrors === "fail" || frames.length === 0) throw error;
      const previousFrame = frames[frames.length - 1];
      if (!previousFrame) throw error;
      graphics = previousFrame.graphics;
    }

    const clonedGraphics = structuredClone(graphics);
    const hash = hashGraphics(clonedGraphics);
    if (hash === previousHash) {
      if (stageChanged) {
        const previousFrame = frames[frames.length - 1];
        if (previousFrame) {
          previousFrame.holdMs = Math.max(previousFrame.holdMs, stageHoldMs);
        }
      }
      return;
    }

    frames.push({
      graphics: clonedGraphics,
      stage: observedStage,
      holdMs: stageChanged ? stageHoldMs : 0,
    });
    previousHash = hash;
  };

  await capture(true);

  while (!solver.solved && !solver.failed) {
    if (solver.iterations >= maxIterations) {
      failure = new Error(
        `Reached --max-iterations ${maxIterations} before Pipeline completed.`,
      );
      break;
    }

    try {
      await solver.step();
    } catch (error) {
      failure = toError(error);
    }

    const nextStage = getStageName(solver);
    const stageChanged = nextStage !== observedStage;
    observedStage = nextStage;
    const shouldCapture =
      stageChanged ||
      solver.iterations % every === 0 ||
      solver.solved ||
      solver.failed ||
      failure !== null;

    if (shouldCapture) await capture(stageChanged);
    if (frames.length >= maxFrames && !solver.solved && !solver.failed) {
      failure = new Error(
        `Reached --max-frames ${maxFrames} before Pipeline completed. Increase --every or --max-frames.`,
      );
    }
    if (failure) break;
  }

  if (!failure && solver.failed) {
    failure = new Error(getSolverError(solver) ?? "Pipeline reported failure");
  }

  return {
    frames,
    iterations: solver.iterations,
    visualizationErrors,
    failure,
  };
};

const getGraphics = async (
  solver: SolverLike,
  view: VisualizationView,
): Promise<GraphicsObject> => {
  if (view === "preview") {
    if (!solver.preview)
      throw new Error("Selected Pipeline does not provide preview().");
    return solver.preview();
  }
  return solver.visualize();
};

const getStageName = (solver: SolverLike): string => {
  const stageName =
    solver.getCurrentStageName?.() ?? solver.getCurrentPhase?.();
  if (stageName) return stageName;

  const stageIndex =
    solver.currentPipelineStageIndex ?? solver.currentPipelineStepIndex;
  const activeName =
    solver.activeSubSolver?.getSolverName?.() ??
    solver.activeSubSolver?.constructor.name;
  return (
    [stageIndex === undefined ? null : `stage-${stageIndex}`, activeName]
      .filter(Boolean)
      .join(":") || "pipeline"
  );
};

const hashGraphics = (graphics: GraphicsObject): string =>
  createHash("sha1").update(JSON.stringify(graphics)).digest("hex");

const getSolverError = (solver: SolverLike): string | null => {
  if (solver.error == null) return null;
  return solver.error instanceof Error
    ? solver.error.message
    : String(solver.error);
};

const toError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(String(error));
