import { type GraphicsObject, type Viewbox, getBounds } from "graphics-debug";
import type { CameraMode } from "./types";

export const getVideoViewbox = (
  frames: GraphicsObject[],
  camera: CameraMode = "stable",
): Viewbox => {
  const nonEmptyBounds: Viewbox[] = [];
  for (const frame of frames) {
    let hasGeometry =
      (frame.points?.length ?? 0) > 0 ||
      (frame.rects?.length ?? 0) > 0 ||
      (frame.circles?.length ?? 0) > 0 ||
      (frame.arrows?.length ?? 0) > 0 ||
      (frame.texts?.length ?? 0) > 0;

    if (!hasGeometry && frame.lines) {
      for (const line of frame.lines) {
        if (line.points.length > 0) {
          hasGeometry = true;
          break;
        }
      }
    }
    if (!hasGeometry && frame.polygons) {
      for (const polygon of frame.polygons) {
        if (polygon.points.length > 0) {
          hasGeometry = true;
          break;
        }
      }
    }

    if (hasGeometry) {
      nonEmptyBounds.push(getBounds(frame));
    }
  }

  if (nonEmptyBounds.length === 0) {
    return { minX: -1, maxX: 1, minY: -1, maxY: 1 };
  }

  let bounds = nonEmptyBounds;
  if (camera === "stable" && nonEmptyBounds.length >= 3) {
    const widths: number[] = [];
    const heights: number[] = [];
    for (const bound of nonEmptyBounds) {
      widths.push(bound.maxX - bound.minX);
      heights.push(bound.maxY - bound.minY);
    }
    widths.sort((a, b) => a - b);
    heights.sort((a, b) => a - b);
    const medianWidth = widths[Math.floor(widths.length / 2)] ?? 0;
    const medianHeight = heights[Math.floor(heights.length / 2)] ?? 0;
    const filtered: Viewbox[] = [];
    for (const bound of nonEmptyBounds) {
      if (
        bound.maxX - bound.minX <= medianWidth * 4 &&
        bound.maxY - bound.minY <= medianHeight * 4
      ) {
        filtered.push(bound);
      }
    }
    if (filtered.length > 0) {
      bounds = filtered;
    }
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const bound of bounds) {
    if (bound.minX < minX) minX = bound.minX;
    if (bound.maxX > maxX) maxX = bound.maxX;
    if (bound.minY < minY) minY = bound.minY;
    if (bound.maxY > maxY) maxY = bound.maxY;
  }

  if (minX === maxX) {
    minX -= 0.5;
    maxX += 0.5;
  }
  if (minY === maxY) {
    minY -= 0.5;
    maxY += 0.5;
  }

  return { minX, maxX, minY, maxY };
};
