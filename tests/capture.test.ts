import { expect, test } from "bun:test";
import { captureSolverFrames } from "../src/capture";

test("deduplicates visuals and marks stage changes for a 500ms hold", async () => {
  const solver = {
    solved: false,
    failed: false,
    iterations: 0,
    currentPipelineStageIndex: 0,
    step() {
      this.iterations++;
      if (this.iterations === 2) this.currentPipelineStageIndex = 1;
      if (this.iterations === 4) this.solved = true;
    },
    visualize() {
      return {
        points: [
          {
            x: this.currentPipelineStageIndex,
            y: 0,
          },
        ],
      };
    },
  };

  const captured = await captureSolverFrames({
    solver,
    every: 1,
    stageHoldMs: 500,
  });

  expect(captured.frames).toHaveLength(2);
  expect(captured.frames.map((frame) => frame.graphics.points?.[0]?.x)).toEqual(
    [0, 1],
  );
  expect(captured.frames.map((frame) => frame.holdMs)).toEqual([500, 500]);
});

test("uses the clean final output instead of the aggregate Pipeline visualization", async () => {
  const solver = {
    solved: false,
    failed: false,
    iterations: 0,
    step() {
      this.iterations++;
      this.solved = true;
    },
    visualize() {
      return {
        lines: [{ points: [{ x: 0, y: 0 }], label: "all-debug-stages" }],
      };
    },
    visualizeFinalOutput() {
      return {
        lines: [{ points: [{ x: 1, y: 1 }], label: "final-output" }],
      };
    },
  };

  const captured = await captureSolverFrames({ solver, every: 1 });

  expect(captured.frames.at(-1)?.graphics.lines?.[0]?.label).toBe(
    "final-output",
  );
});
