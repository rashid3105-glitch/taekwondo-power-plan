import { describe, it, expect } from "vitest";
import { shouldCompress, COMPRESS_THRESHOLD } from "./videoCompression";
describe("match video compression rule", () => {
  it("leaves videos of 25 MB or less untouched", () => expect(shouldCompress(25 * 1024 * 1024)).toBe(false));
  it("compresses videos above 25 MB", () => expect(shouldCompress(COMPRESS_THRESHOLD + 1)).toBe(true));
});
