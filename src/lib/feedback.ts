// What Sign-Speak is told about its reading, once the signer has vouched for the English.

export interface Segment {
  id: string;
  text: string;
}

export interface FeedbackItem {
  segment_id: string;
  rating: "good" | "bad";
  correction?: string;
}

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * One rating for each part of the reading. A part the signer sent word for word is good. A part they changed is bad,
 * and when it is the only one changed, what they wrote in its place goes with it as the correction.
 * Nothing is sent when the signer said they weren't sure: they haven't vouched for any of it.
 */
export function feedbackFor(segments: Segment[] | undefined, english: string, checked: boolean): FeedbackItem[] {
  const parts = (segments ?? []).map((s) => ({ id: s.id, text: tidy(s.text) })).filter((s) => s.text);
  if (!checked || !parts.length) return [];
  const sent = tidy(english);
  const kept = parts.map((p) => sent.includes(p.text));
  let correction = "";
  if (kept.filter((k) => !k).length === 1) {
    correction = tidy(parts.reduce((rest, p, i) => (kept[i] ? rest.replace(p.text, " ") : rest), sent));
  }
  return parts.map((p, i) =>
    kept[i] ? { segment_id: p.id, rating: "good" } : { segment_id: p.id, rating: "bad", ...(correction ? { correction } : {}) },
  );
}
