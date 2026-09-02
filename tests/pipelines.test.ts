import { expect, test } from "bun:test";
import { parsePipelineNumber } from "../src/pipelines";

test("accepts every selectable Pipeline number", () => {
  expect(
    Array.from({ length: 10 }, (_, index) =>
      parsePipelineNumber(`${index + 1}`),
    ),
  ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test("rejects unavailable Pipeline numbers", () => {
  expect(() => parsePipelineNumber("0")).toThrow("1 through 10");
  expect(() => parsePipelineNumber("11")).toThrow("1 through 10");
  expect(() => parsePipelineNumber("nine")).toThrow("1 through 10");
});
