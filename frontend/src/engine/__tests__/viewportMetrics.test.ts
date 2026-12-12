import { describe, expect, it } from "vitest";
import {
  getDensityBarMetrics,
  getDensityTileMetrics,
} from "../../lib/viewportMetrics";

describe("Viewport density metrics", () => {
  it("keeps numeric labels upright and horizontal for 36 items at default and moderate zoom", () => {
    const normal = getDensityBarMetrics(36, 1, { dataType: "integer" });
    expect(normal.verticalLabels).toBe(false);
    expect(normal.slotPx).toBe(26);
    expect(normal.trackStyle.width).toBe("100%");

    const moderateOut = getDensityBarMetrics(36, 0.6, { dataType: "integer" });
    expect(moderateOut.verticalLabels).toBe(false);
    expect(moderateOut.slotPx).toBe(16);
    expect(moderateOut.trackStyle.width).toBe("100%");
  });

  it("switches to centered vertical labels only for ultra-dense numeric slots or long string arrays", () => {
    const ultraDense = getDensityBarMetrics(47, 0.48, { dataType: "integer" });
    expect(ultraDense.slotPx).toBeLessThan(15);
    expect(ultraDense.verticalLabels).toBe(true);

    const manyStrings = getDensityBarMetrics(15, 1, { dataType: "string" });
    expect(manyStrings.verticalLabels).toBe(true);

    const fewStrings = getDensityBarMetrics(6, 1.8, { dataType: "string" });
    expect(fewStrings.slotPx).toBe(40);
    expect(fewStrings.verticalLabels).toBe(false);
  });

  it("scales tile dimensions smoothly with zoom while keeping positive gaps", () => {
    const shrunk = getDensityTileMetrics(36, 0.57);
    const expanded = getDensityTileMetrics(10, 1.5);
    expect(shrunk.tilePx).toBe(24);
    expect(shrunk.tileGapPx).toBeGreaterThanOrEqual(2);
    expect(expanded.tilePx).toBe(81);
  });
});
