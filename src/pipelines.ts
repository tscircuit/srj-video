import {
  AutoroutingPipeline1_OriginalUnravel,
  AutoroutingPipelineSolver2_PortPointPathing,
  AutoroutingPipelineSolver3_HgPortPointPathing,
  AutoroutingPipelineSolver4_TinyHypergraph,
  AutoroutingPipelineSolver5_HdCache,
  AutoroutingPipelineSolver6_PolyHypergraph,
  AutoroutingPipelineSolver7_MultiGraph,
  AutoroutingPipelineSolver8,
  AutoroutingPipelineSolver9_PreloadedTraceGraph,
  AutoroutingPipelineSolver10_BgaFanout,
  type SimpleRouteJson,
} from "@tscircuit/capacity-autorouter";
import type { PipelineNumber, SolverLike } from "./types";

type PipelineConstructor = new (
  srj: SimpleRouteJson,
  options?: { cacheProvider?: null },
) => SolverLike;

export const PIPELINE_DESCRIPTIONS: Record<PipelineNumber, string> = {
  1: "Original unravel",
  2: "Port-point pathing",
  3: "Hypergraph port-point pathing",
  4: "Tiny-hypergraph",
  5: "High-density cache",
  6: "Polygon hypergraph",
  7: "Multi-graph",
  8: "Pipeline 8",
  9: "Preloaded-trace graph",
  10: "BGA fanout",
};

const PIPELINE_CONSTRUCTORS: Record<PipelineNumber, PipelineConstructor> = {
  1: AutoroutingPipeline1_OriginalUnravel,
  2: AutoroutingPipelineSolver2_PortPointPathing,
  3: AutoroutingPipelineSolver3_HgPortPointPathing,
  4: AutoroutingPipelineSolver4_TinyHypergraph,
  5: AutoroutingPipelineSolver5_HdCache,
  6: AutoroutingPipelineSolver6_PolyHypergraph,
  7: AutoroutingPipelineSolver7_MultiGraph,
  8: AutoroutingPipelineSolver8,
  9: AutoroutingPipelineSolver9_PreloadedTraceGraph,
  10: AutoroutingPipelineSolver10_BgaFanout as unknown as PipelineConstructor,
};

export const createPipelineSolver = ({
  pipeline,
  srj,
}: {
  pipeline: PipelineNumber;
  srj: SimpleRouteJson;
}): SolverLike => {
  const Pipeline = PIPELINE_CONSTRUCTORS[pipeline];
  return new Pipeline(structuredClone(srj), { cacheProvider: null });
};

export const parsePipelineNumber = (value: string): PipelineNumber => {
  const pipeline = Number(value);
  if (!Number.isInteger(pipeline) || pipeline < 1 || pipeline > 10) {
    throw new Error(
      `Pipeline must be an integer from 1 through 10, received "${value}".`,
    );
  }
  return pipeline as PipelineNumber;
};
