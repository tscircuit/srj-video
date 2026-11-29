import { expect, test } from "bun:test";
import { getVideoViewbox } from "../src/render";

test("getVideoViewbox ignores empty intermediate frames on off-origin boards and majority-empty frame sequences", () => {
  expect(
    getVideoViewbox([
      { rects: [], points: [], lines: [] },
      { rects: [{ center: { x: 55, y: 55 }, width: 10, height: 10 }] },
      { rects: [{ center: { x: 55, y: 55 }, width: 10, height: 10 }] },
    ]),
  ).toEqual({ minX: 50, maxX: 60, minY: 50, maxY: 60 });

  expect(
    getVideoViewbox([
      {},
      {},
      { rects: [{ center: { x: 0, y: 0 }, width: 20, height: 16 }] },
    ]),
  ).toEqual({ minX: -10, maxX: 10, minY: -8, maxY: 8 });

  expect(getVideoViewbox([{}, { lines: [{ points: [] }] }])).toEqual({
    minX: -1,
    maxX: 1,
    minY: -1,
    maxY: 1,
  });
});
