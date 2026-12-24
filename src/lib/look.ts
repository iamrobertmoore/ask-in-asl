// What to look at first in the English before approving it. One wrong day, number or "not" changes a message, and a
// question can come back as a statement. These rules only point at words that carry meaning; they never judge or edit.

export interface Look {
  /** Words worth a second look, as they appear in the English, in order. */
  words: string[];
  /** True when nothing in the English is asked. Fine for "The heat is off", not for "Is this safe for me?". */
  statement: boolean;
}

const DAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tomorrow|tonight|yesterday";
const MONTH = "january|february|march|april|may|june|july|august|september|october|november|december";
const NUMBER = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand";
const WORDS = new RegExp(
  [
    `\\b(?:${MONTH})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`, // July 5th
    "[$£€]?\\d+(?:[.,:]\\d+)*(?:st|nd|rd|th|%)?(?:\\s?[ap]\\.?m\\b\\.?)?", // 3:00, $12.50, 102
    `\\b(?:${DAY})\\b`,
    `\\b(?:${NUMBER})\\b`,
    "\\b(?:not|no|never|none|without|cannot)\\b|\\b\\w+n['’]t\\b", // not, no, don't
  ].join("|"),
  "gi",
);

export function look(english: string): Look {
  const text = english.trim();
  const seen = new Set<string>();
  const words = (text.match(WORDS) ?? []).filter((w) => {
    const k = w.toLowerCase();
    return !seen.has(k) && !!seen.add(k);
  });
  return { words: words.slice(0, 6), statement: text.length > 0 && !text.includes("?") };
}
