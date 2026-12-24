import { describe, expect, it } from "vitest";
import { look } from "@/lib/look";

// The English here is what came back in the 24 December read-back test (docs/read-back-test.md).
describe("what to check first", () => {
  it("says when a question has come back as a statement", () => {
    expect(look("I'm allergic to wool, so this blanket is safe for my baby.").statement).toBe(true);
    expect(look("I'm allergic to penicillin. This medicine is safe for me.").statement).toBe(true);
    expect(look("Should I take this pill before eating or after eating?").statement).toBe(false);
  });

  it("points at days, dates, times and numbers", () => {
    expect(look("I need an ASL interpreter for my appointment on July 5th.").words).toEqual(["July 5th"]);
    expect(look("Will there be an interpreter at the parent meeting on Monday?").words).toEqual(["Monday"]);
    expect(look("I have my appointment on Tuesday at 3:00. Can I move it to the morning?").words).toEqual(["Tuesday", "3:00"]);
    expect(look("My order arrived with two items, but I paid for three.").words).toEqual(["two", "three"]);
  });

  it("points at a not", () => {
    expect(look("Please text me before you come; I won't hear you knock.").words).toEqual(["won't"]);
    expect(look("Can I return it if it does not fit?").words).toEqual(["not"]);
  });

  it("does not repeat a word, point at ordinary ones, or call empty text a statement", () => {
    expect(look("Two hats, two scarves?").words).toEqual(["Two"]);
    expect(look("Which form may I sign for the notebook?").words).toEqual([]);
    expect(look("  ")).toEqual({ words: [], statement: false });
  });
});
