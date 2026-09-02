import type { GraphicsObject } from "graphics-debug";

export type PipelineNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type VideoFormat = "mp4" | "webm";
export type CameraMode = "stable" | "all";
export type CaptureErrorMode = "fail" | "hold";
export type VisualizationView = "visualize" | "preview";

export type SolverLike = {
  solved: boolean;
  failed: boolean;
  iterations: number;
  error?: unknown;
  activeSubSolver?: SolverLike | null;
  currentPipelineStageIndex?: number;
  currentPipelineStepIndex?: number;
  step: () => void | Promise<void>;
  visualize: () => GraphicsObject | Promise<GraphicsObject>;
  preview?: () => GraphicsObject | Promise<GraphicsObject>;
  visualizeFinalOutput?: () => GraphicsObject | Promise<GraphicsObject>;
  finalVisualize?: () => GraphicsObject | null | Promise<GraphicsObject | null>;
  getCurrentStageName?: () => string;
  getCurrentPhase?: () => string;
  getSolverName?: () => string;
};

export type CapturedFrame = {
  graphics: GraphicsObject;
  stage: string;
  holdMs: number;
};

export type CaptureResult = {
  frames: CapturedFrame[];
  iterations: number;
  visualizationErrors: number;
  failure: Error | null;
};
