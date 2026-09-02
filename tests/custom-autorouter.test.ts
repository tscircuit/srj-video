import { expect, test } from "bun:test";
import type { SimpleRouteJson } from "@tscircuit/capacity-autorouter";
import {
  createSolverFromModule,
  loadCustomAutorouter,
} from "../src/custom-autorouter";

const srj = {
  layerCount: 2,
  bounds: { minX: 0, minY: 0, maxX: 10, maxY: 10 },
  obstacles: [],
  connections: [],
} as unknown as SimpleRouteJson;

test("loads a default-exported solver class from a TypeScript file", async () => {
  const solver = await loadCustomAutorouter({
    modulePath: `${import.meta.dir}/fixtures/custom-autorouter.ts`,
    srj,
  });

  expect(solver.solved).toBe(false);
  await solver.step();
  expect(solver.solved).toBe(true);
});

test("accepts an async createSolver factory", async () => {
  const solver = await createSolverFromModule(
    {
      async createSolver() {
        return {
          solved: true,
          failed: false,
          iterations: 0,
          step() {},
          visualize() {
            return {};
          },
        };
      },
    },
    srj,
  );

  expect(solver.solved).toBe(true);
});

test("automatically uses a single named solver class export", async () => {
  class NamedSolver {
    solved = true;
    failed = false;
    iterations = 0;
    step() {}
    visualize() {
      return {};
    }
  }

  const solver = await createSolverFromModule({ NamedSolver }, srj);
  expect(solver).toBeInstanceOf(NamedSolver);
});

test("selects a named export when a module has multiple callables", async () => {
  const createFirst = () => ({ broken: true });
  const createSecond = () => ({
    solved: true,
    failed: false,
    iterations: 0,
    step() {},
    visualize() {
      return {};
    },
  });

  const solver = await createSolverFromModule(
    { createFirst, createSecond },
    srj,
    "custom autorouter",
    "createSecond",
  );
  expect(solver.solved).toBe(true);
});

test("rejects exports that do not implement the solver contract", async () => {
  expect(
    createSolverFromModule({ default: (() => ({})) as never }, srj),
  ).rejects.toThrow("compatible solver");
});
