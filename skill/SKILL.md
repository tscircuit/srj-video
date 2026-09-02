---
name: srj-video
description: Render built-in or custom tscircuit autorouter runs as videos from SimpleRouteJson (SRJ). Use when asked to visualize, inspect, or compare routing behavior.
---

# SRJ Video

Use `srj-video` with a SimpleRouteJson file. The input is SRJ JSON, not circuit
TSX or a snapshot SVG.

## Render a video

1. Confirm the SRJ input path and requested Pipeline. Pipeline 9 is the default.
2. Run `srj-video --list-pipelines` if the Pipeline is unclear.
3. Render to an explicit output path:

```bash
srj-video input.srj.json --pipeline 9 --output routing-pipeline9.mp4
```

The defaults are intended for inspection: 0.5x playback, one capture every 10
solver iterations, at least 500 ms for stage transitions, and a 2-second final
hold. Override them only when the user requests different pacing or sampling.

For Pipeline comparisons, render the same SRJ and options once per Pipeline,
using distinct output filenames.

For a custom autorouter module, pass its local JavaScript or TypeScript file:

```bash
srj-video input.srj.json --autorouter ./my-autorouter.ts --output custom.mp4
```

The module must export `createSolver(srj)`, a default factory, or a default
solver class. A single named class/factory is detected automatically; use
`--autorouter-export <name>` when the file exports several functions or classes.
Do not combine `--autorouter` with `--pipeline`.

The final frame is the selected autorouter's clean output visualization. Do not
combine intermediate visualizations into the final frame.

## Useful commands

```bash
srj-video --list-pipelines
srj-video input.srj.json --pipeline 7 --output routing-pipeline7.mp4
srj-video input.srj.json --autorouter ./my-autorouter.ts --output custom.mp4
srj-video input.srj.json --pipeline 9 --speed 0.25 --stage-hold 1000
srj-video --help
```

If rendering fails, report whether the cause is invalid SRJ, an unsupported
Pipeline, a solver failure, or missing FFmpeg. A solver failure can still leave
a partial diagnostic video.
