import { describe, expect, it } from "vitest";
import { hasEdits, wordDiff } from "../src/lib/diff";

describe("wordDiff", () => {
  it("marks the real test case: 'live in' corrected to 'ship to'", () => {
    const d = wordDiff("Do you live in New York?", "Do you ship to New York?");
    expect(d).toEqual([
      { kind: "same", text: "Do you" },
      { kind: "removed", text: "live in" },
      { kind: "added", text: "ship to" },
      { kind: "same", text: "New York?" },
    ]);
  });

  it("treats case and punctuation as the same word", () => {
    const d = wordDiff("hello how are you", "Hello, how are you?");
    expect(hasEdits(d)).toBe(false);
  });

  it("handles an empty machine reading and a full rewrite", () => {
    expect(wordDiff("", "Where is my order")).toEqual([{ kind: "added", text: "Where is my order" }]);
    expect(wordDiff("a b", "")).toEqual([{ kind: "removed", text: "a b" }]);
  });
});
