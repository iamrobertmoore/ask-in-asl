import { describe, expect, it } from "vitest";
import { feedbackFor } from "@/lib/feedback";

const parts = [
  { id: "seg_a", text: "When I sent in my form, I wrote the wrong address." },
  { id: "seg_b", text: "Can I change the address before it's sent?" },
];
const read = parts.map((p) => p.text).join(" ");

describe("feedback to Sign-Speak", () => {
  it("rates every part good when the signer sends the English as it was read", () => {
    expect(feedbackFor(parts, read, true)).toEqual([
      { segment_id: "seg_a", rating: "good" },
      { segment_id: "seg_b", rating: "good" },
    ]);
  });

  it("sends the signer's words as the correction for the one part they changed", () => {
    expect(feedbackFor(parts, read.replace("form", "order"), true)).toEqual([
      { segment_id: "seg_a", rating: "bad", correction: "When I sent in my order, I wrote the wrong address." },
      { segment_id: "seg_b", rating: "good" },
    ]);
  });

  it("gives the whole message as the correction when the reading came as one part", () => {
    const one = [{ id: "seg_a", text: "I'm allergic to wool, like that blue coat." }];
    expect(feedbackFor(one, "Does the blue coat have wool in it?", true)).toEqual([
      { segment_id: "seg_a", rating: "bad", correction: "Does the blue coat have wool in it?" },
    ]);
  });

  it("does not guess which words belong where when several parts changed", () => {
    expect(feedbackFor(parts, "I gave the wrong address. Please change it.", true)).toEqual([
      { segment_id: "seg_a", rating: "bad" },
      { segment_id: "seg_b", rating: "bad" },
    ]);
  });

  it("ignores line breaks and extra spaces", () => {
    expect(feedbackFor(parts, `  ${parts[0].text}\n\n${parts[1].text} `, true).map((r) => r.rating)).toEqual(["good", "good"]);
  });

  it("says nothing when the signer wasn't sure of the English", () => {
    expect(feedbackFor(parts, read, false)).toEqual([]);
  });

  it("says nothing for a reading with no parts", () => {
    expect(feedbackFor(undefined, read, true)).toEqual([]);
    expect(feedbackFor([{ id: "seg_a", text: " " }], read, true)).toEqual([]);
  });
});
