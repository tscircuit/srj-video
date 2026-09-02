import { expect, test } from "bun:test";
import { expandHeldFrames, getVideoViewbox } from "../src/render";

test("expands a 500ms stage hold at 0.5x playback", () => {
  const frame = {
    graphics: { points: [{ x: 0, y: 0 }] },
    stage: "routing",
    holdMs: 500,
  };

  expect(expandHeldFrames([frame], 30 * 0.5)).toHaveLength(8);
});

test("stable camera ignores a single extreme intermediate bound", () => {
  const frames = [
    { rects: [{ center: { x: 0, y: 0 }, width: 20, height: 16 }] },
    { rects: [{ center: { x: 0, y: 0 }, width: 20, height: 16 }] },
    { rects: [{ center: { x: 0, y: 128 }, width: 20, height: 272 }] },
  ];

  expect(getVideoViewbox(frames)).toEqual({
    minX: -10,
    maxX: 10,
    minY: -8,
    maxY: 8,
  });
});
