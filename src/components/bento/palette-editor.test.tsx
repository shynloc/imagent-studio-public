import { describe, expect, it } from "vitest";
import { mergeOriginalColors } from "./palette-editor";

describe("creative palette editing", () => {
  it("uses the current image without modifying the source or locked colors", () => {
    const custom = ["#112233", "#445566", "#778899"], original = ["#FFFFFF", "#000000"];
    expect(mergeOriginalColors(custom, original, [0, 2])).toEqual(["#112233", "#000000", "#778899"]);
    expect(custom).toEqual(["#112233", "#445566", "#778899"]);
    expect(original).toEqual(["#FFFFFF", "#000000"]);
    expect(mergeOriginalColors(custom, original, [])).toEqual(original);
  });
});
