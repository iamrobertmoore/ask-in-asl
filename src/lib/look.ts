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

const SUBJECT = "(?:this|that|these|those|it|there|i|you|we|they|he|she|(?:the|my|your|our|their|his|her|a|an)(?: [\\w-]+){1,3}|(?:this|that|these|those)(?: [\\w-]+){1,2})";
const ASKING = new RegExp(`^(${SUBJECT}) (is|are|was|were|can|could|will|would|should)\\b(?! (?:not|never)\\b)([^,;]*)$`, "i");
const SHORT: [RegExp, string][] = [
  [/^(you|we|they)['’]re\b/i, "$1 are"],
  [/^(it|that|there|he|she)['’]s\b/i, "$1 is"],
  [/^(i|you|we|they|he|she|it)['’]ll\b/i, "$1 will"],
];

/**
 * The same English with its last sentence asked instead of stated: "This medicine is safe for me." becomes "Is this
 * medicine safe for me?". Word order changes only for a plain subject and verb. Anything else keeps its words and gets
 * a question mark, so this can never add or drop a word that carries meaning. The signer sees the result before it is used.
 */
export function asQuestion(english: string): string {
  const text = english.trim();
  const at = Math.max(...[...text.matchAll(/[.!]\s+(?=\S)/g)].map((m) => m.index + m[0].length), 0);
  const before = text.slice(0, at);
  let last = text.slice(at).replace(/[.!\s]+$/, "");
  if (!last || last.includes("?")) return text;
  const plain = SHORT.reduce((s, [from, to]) => s.replace(from, to), last);
  const m = plain.match(ASKING);
  if (m) {
    const [, subject, verb, rest] = m;
    const lower = /^i\b/i.test(subject) ? subject : subject[0].toLowerCase() + subject.slice(1);
    last = verb[0].toUpperCase() + verb.slice(1).toLowerCase() + " " + lower + rest;
  }
  return `${before}${last}?`;
}

/** The part a signer needs to read when only the last sentence changed. */
export function lastSentence(english: string): string {
  const text = english.trim();
  return text.slice(Math.max(...[...text.matchAll(/[.!?]\s+(?=\S)/g)].map((m) => m.index + m[0].length), 0));
}
