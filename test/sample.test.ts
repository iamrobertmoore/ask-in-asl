import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isSampleClip, SAVED_SAMPLE } from "../src/lib/sample";

describe("the sample clip's saved reading", () => {
  it("knows the sample clip the demo shop serves", () => {
    expect(isSampleClip(new Uint8Array(readFileSync("public/demo/sample-address-signer.mp4")))).toBe(true);
  });

  it("is not used for any other clip", () => {
    expect(isSampleClip(new Uint8Array([1, 2, 3]))).toBe(false);
    expect(isSampleClip(new Uint8Array())).toBe(false);
  });

  it("keeps the question and the mistake, and says when it was read", () => {
    expect(SAVED_SAMPLE.english).toMatch(/wrong address/);
    expect(SAVED_SAMPLE.english).toMatch(/\?$/);
    expect(SAVED_SAMPLE.readOn).toBe("29 December 2026");
  });
});
