import { stat } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type { SimpleRouteJson } from "@tscircuit/capacity-autorouter";
import type { SolverLike } from "./types";

type SolverFactory = (srj: SimpleRouteJson) => SolverLike | Promise<SolverLike>;

type SolverConstructor = new (
  srj: SimpleRouteJson,
  options?: { cacheProvider?: null },
) => SolverLike;

export type CustomAutorouterModule = {
  [exportName: string]: unknown;
  createSolver?: SolverFactory;
  default?: SolverFactory | SolverConstructor;
};

export const loadCustomAutorouter = async ({
  modulePath,
  srj,
  exportName,
}: {
  modulePath: string;
  srj: SimpleRouteJson;
  exportName?: string;
}): Promise<SolverLike> => {
  try {
    const moduleStat = await stat(modulePath);
    if (!moduleStat.isFile()) {
      throw new Error("path is not a file");
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not load custom autorouter "${modulePath}": ${message}`,
    );
  }

  let autorouterModule: CustomAutorouterModule;
  try {
    autorouterModule = (await import(
      pathToFileURL(modulePath).href
    )) as CustomAutorouterModule;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not import custom autorouter "${modulePath}": ${message}`,
    );
  }

  return createSolverFromModule(autorouterModule, srj, modulePath, exportName);
};

export const createSolverFromModule = async (
  autorouterModule: CustomAutorouterModule,
  srj: SimpleRouteJson,
  modulePath = "custom autorouter",
  exportName?: string,
): Promise<SolverLike> => {
  const clonedSrj = structuredClone(srj);
  const selectedExport = selectSolverExport(autorouterModule, exportName);
  const solver: unknown = isClass(selectedExport)
    ? new (selectedExport as SolverConstructor)(clonedSrj, {
        cacheProvider: null,
      })
    : await (selectedExport as SolverFactory)(clonedSrj);

  assertSolverLike(solver, modulePath);
  return solver;
};

const selectSolverExport = (
  autorouterModule: CustomAutorouterModule,
  exportName?: string,
): SolverFactory | SolverConstructor => {
  if (exportName) {
    const selected = Object.prototype.hasOwnProperty.call(
      autorouterModule,
      exportName,
    )
      ? autorouterModule[exportName]
      : undefined;
    if (typeof selected !== "function") {
      throw new Error(
        `Custom autorouter export "${exportName}" was not found or is not a function/class.`,
      );
    }
    return selected as SolverFactory | SolverConstructor;
  }

  if (typeof autorouterModule.createSolver === "function") {
    return autorouterModule.createSolver;
  }
  if (typeof autorouterModule.default === "function") {
    return autorouterModule.default;
  }

  const callableExports = Object.entries(autorouterModule).filter(
    ([, value]) => typeof value === "function",
  );
  if (callableExports.length === 1) {
    return callableExports[0]?.[1] as SolverFactory | SolverConstructor;
  }

  const available = callableExports.map(([name]) => name).join(", ");
  throw new Error(
    available
      ? `Custom autorouter has multiple callable exports (${available}). Select one with --autorouter-export.`
      : "Custom autorouter must export createSolver(srj), a default factory/class, or one callable solver export.",
  );
};

const assertSolverLike: (
  solver: unknown,
  modulePath: string,
) => asserts solver is SolverLike = (solver, modulePath) => {
  if (
    typeof solver !== "object" ||
    solver === null ||
    typeof (solver as SolverLike).solved !== "boolean" ||
    typeof (solver as SolverLike).failed !== "boolean" ||
    typeof (solver as SolverLike).iterations !== "number" ||
    typeof (solver as SolverLike).step !== "function" ||
    typeof (solver as SolverLike).visualize !== "function"
  ) {
    throw new Error(
      `Custom autorouter "${modulePath}" did not return a compatible solver. It needs solved, failed, iterations, step(), and visualize().`,
    );
  }
};

const isClass = (value: unknown): boolean =>
  typeof value === "function" &&
  /^class(?:\s|\{)/.test(Function.prototype.toString.call(value));
