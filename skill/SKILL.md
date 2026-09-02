---
name: srj-video
description: Render tscircuit SimpleRouteJson (SRJ) autorouter runs as videos. Use when asked to visualize, inspect, or compare routing Pipeline behavior from an SRJ JSON file.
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

The final frame is the selected Pipeline's clean output visualization. Do not
combine intermediate visualizations into the final frame.

## Useful commands

```bash
srj-video --list-pipelines
srj-video input.srj.json --pipeline 7 --output routing-pipeline7.mp4
srj-video input.srj.json --pipeline 9 --speed 0.25 --stage-hold 1000
srj-video --help
```

If rendering fails, report whether the cause is invalid SRJ, an unsupported
Pipeline, a solver failure, or missing FFmpeg. A solver failure can still leave
a partial diagnostic video.
