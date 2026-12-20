import { expect, test } from "bun:test";
import { homedir } from "node:os";
import { join } from "node:path";
import type { SimpleRouteJson } from "@tscircuit/capacity-autorouter";
import { captureSolverFrames, getLastStepGraphicsObject } from "../src/capture";
import { createSolverFromModule } from "../src/custom-autorouter";
import { getDefaultSkillsDirectory } from "../src/skill";
import type { SolverLike } from "../src/types";

const emptySrj: SimpleRouteJson = {
  bounds: { minX: 0, maxX: 10, minY: 0, maxY: 10 },
  connections: [],
  obstacles: [],
  layerCount: 2,
  minTraceWidth: 0.15,
};

test("captureSolverFrames stops at maxIterations even if solver.iterations is not incremented", async () => {
  let stepCalls = 0;
  const stuckSolver: SolverLike = {
    solved: false,
    failed: false,
    iterations: 0,
    step() {
      stepCalls += 1;
      if (stepCalls > 20) {
        this.failed = true;
      }
    },
    visualize() {
      return { lines: [] };
    },
  };

  const result = await captureSolverFrames({
    solver: stuckSolver,
    maxIterations: 5,
  });

  expect(stepCalls).toBe(5);
  expect(result.failure?.message).toContain("--max-iterations 5");
});

test("captureSolverFrames uses final visualization when solver starts already solved", async () => {
  let usedFinal = false;
  const preSolved: SolverLike = {
    solved: true,
    failed: false,
    iterations: 0,
    step() {},
    visualize() {
      return { rects: [{ center: { x: 0, y: 0 }, width: 1, height: 1 }] };
    },
    visualizeFinalOutput() {
      usedFinal = true;
      return { circles: [{ center: { x: 2, y: 2 }, radius: 1 }] };
    },
  };

  const result = await captureSolverFrames({ solver: preSolved });
  expect(usedFinal).toBe(true);
  expect(result.frames[0]?.graphics.circles?.length).toBe(1);
});

test("getLastStepGraphicsObject ignores NaN steps instead of dropping all primitives", () => {
  const graphics = {
    points: [
      { x: 0, y: 0, step: Number.NaN },
      { x: 1, y: 1, step: 1 },
      { x: 2, y: 2, step: 2 },
    ] as Array<{ x: number; y: number; step?: number }>,
  };

  const filtered = getLastStepGraphicsObject(graphics);
  expect(filtered.points).toEqual([{ x: 2, y: 2, step: 2 }]);
});

test("createSolverFromModule rejects Object.prototype property names as missing exports", async () => {
  await expect(
    createSolverFromModule({}, emptySrj, "custom.ts", "toString"),
  ).rejects.toThrow('Custom autorouter export "toString" was not found');
});

test("getDefaultSkillsDirectory falls back to ~/.codex/skills when CODEX_HOME is whitespace", () => {
  const original = process.env.CODEX_HOME;
  try {
    process.env.CODEX_HOME = "   ";
    expect(getDefaultSkillsDirectory()).toBe(
      join(homedir(), ".codex", "skills"),
    );
  } finally {
    if (original === undefined) {
      Reflect.deleteProperty(process.env, "CODEX_HOME");
    } else {
      process.env.CODEX_HOME = original;
    }
  }
});
