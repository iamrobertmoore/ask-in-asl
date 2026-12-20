// Word-level difference between the machine's English and what the signer approved.
// Shared by the signer's review, their message page and the shop's inbox, so everyone sees the same marks.

export type Piece = { kind: "same" | "added" | "removed"; text: string };

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);
const key = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");

/** Longest-common-subsequence diff over words. Punctuation and case changes alone count as the same word. */
export function wordDiff(machine: string, approved: string): Piece[] {
  const a = words(machine);
  const b = words(approved);
  const n = a.length;
  const m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = key(a[i]) === key(b[j]) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out: Piece[] = [];
  const push = (kind: Piece["kind"], text: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += ` ${text}`;
    else out.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (key(a[i]) === key(b[j])) {
      push("same", b[j]);
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      push("removed", a[i++]);
    } else {
      push("added", b[j++]);
    }
  }
  while (i < n) push("removed", a[i++]);
  while (j < m) push("added", b[j++]);
  // Show a replacement as "old new", removed first, so it reads in order.
  for (let k = 0; k + 1 < out.length; k++) {
    if (out[k].kind === "added" && out[k + 1].kind === "removed") [out[k], out[k + 1]] = [out[k + 1], out[k]];
  }
  return out;
}

export const hasEdits = (pieces: Piece[]) => pieces.some((p) => p.kind !== "same");
