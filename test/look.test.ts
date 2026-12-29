import { describe, expect, it } from "vitest";
import { asQuestion, lastSentence, look } from "@/lib/look";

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

describe("asQuestion", () => {
  it("asks the last sentence and leaves the rest alone", () => {
    expect(asQuestion("I'm allergic to penicillin. This medicine is safe for me.")).toBe("I'm allergic to penicillin. Is this medicine safe for me?");
    expect(asQuestion("That's the 5.30 bus.")).toBe("Is that the 5.30 bus?");
    expect(asQuestion("I can change the address before it's sent.")).toBe("Can I change the address before it's sent?");
    expect(asQuestion("The blue jacket is lined with wool")).toBe("Is the blue jacket lined with wool?");
  });

  it("only adds a question mark when the word order is not plain", () => {
    expect(asQuestion("I'm allergic to wool, that blue jacket.")).toBe("I'm allergic to wool, that blue jacket?");
    expect(asQuestion("Someone bullied my son on the bus.")).toBe("Someone bullied my son on the bus?");
    expect(asQuestion("This medicine is not safe for me.")).toBe("This medicine is not safe for me?");
    expect(asQuestion("Is it open?")).toBe("Is it open?");
    expect(asQuestion("")).toBe("");
  });
});

describe("lastSentence", () => {
  it("shows only the sentence that changed", () => {
    expect(lastSentence("I'm allergic to penicillin. Is this medicine safe for me?")).toBe("Is this medicine safe for me?");
    expect(lastSentence("Is the 5.30 bus late?")).toBe("Is the 5.30 bus late?");
    expect(lastSentence("")).toBe("");
  });
});
