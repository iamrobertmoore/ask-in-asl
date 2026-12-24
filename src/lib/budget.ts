// Keeps the judging-week demo inside the Sign-Speak credit. Glance batch is $0.125 a minute.
import type { Store } from "./store";

export const USD_PER_SECOND = 0.125 / 60;
/** Seconds of signing the whole demo may translate per UTC day (an hour is about $7.50). */
export const DAILY_SECONDS = Number(process.env.DAILY_TRANSLATION_SECONDS ?? 3600);
/** Translations and signings one visitor may start per UTC day: about 20 questions, each read and signed back. */
export const VISITOR_DAILY_TRANSLATIONS = Number(process.env.VISITOR_DAILY_TRANSLATIONS ?? 40);

interface Day {
  seconds: number;
  visitors: Record<string, number>;
}

const dayPath = (now: Date) => `budget/${now.toISOString().slice(0, 10)}.json`;

export type BudgetCheck = { ok: true } | { ok: false; reason: "demo-allowance" | "visitor-allowance" };

/** Reserve room for one clip before it is sent for translation. */
export async function reserve(s: Store, visitorId: string, seconds: number, now = new Date()): Promise<BudgetCheck> {
  const path = dayPath(now);
  const day = (await s.getJSON<Day>(path)) ?? { seconds: 0, visitors: {} };
  if (day.seconds + seconds > DAILY_SECONDS) return { ok: false, reason: "demo-allowance" };
  if ((day.visitors[visitorId] ?? 0) >= VISITOR_DAILY_TRANSLATIONS) return { ok: false, reason: "visitor-allowance" };
  day.seconds += seconds;
  day.visitors[visitorId] = (day.visitors[visitorId] ?? 0) + 1;
  await s.putJSON(path, day);
  return { ok: true };
}

/** The avatar costs $0.40 a minute of video against Glance's $0.125, so its seconds count 3.2 times. */
export const SIGNING_COST_FACTOR = 0.4 / 0.125;

/** About how long the avatar takes to sign some English: roughly 0.35 s a word, never under 3 s. */
export function signedSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(3, Math.ceil(words * 0.35));
}

/** Reserve room to sign some English back, counted against the same daily allowance as translations. */
export function reserveSigning(s: Store, visitorId: string, text: string, now = new Date()): Promise<BudgetCheck> {
  return reserve(s, visitorId, Math.ceil(signedSeconds(text) * SIGNING_COST_FACTOR), now);
}

export function budgetMessage(reason: "demo-allowance" | "visitor-allowance"): string {
  return reason === "demo-allowance"
    ? "This demo has used today's translation allowance. It resets at midnight UTC."
    : "You have reached today's limit of translations on this demo. It resets at midnight UTC.";
}
