// The demo shop's sample clip, and a reading of it saved from the live app. Shown, with its date, only when a live reading can't be had.
import { createHash } from "node:crypto";

export const SAVED_SAMPLE = {
  sha256: "4e664cbd6f3f0cfe481f183dec62096ea1094b457ad578dc24aaa5055cf1312e",
  english: "When I sent in my form, I wrote the wrong address. Can I change the address before it gets sent?",
  readOn: "29 December 2026",
};

export function isSampleClip(bytes: Uint8Array): boolean {
  return createHash("sha256").update(bytes).digest("hex") === SAVED_SAMPLE.sha256;
}
