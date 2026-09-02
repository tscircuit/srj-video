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
