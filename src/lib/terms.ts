// Sign-Speak asks that everyone who uses its API through an app agrees to these two documents first.
export const USER_AGREEMENT = "https://www.sign-speak.com/legal/customer";
export const PRIVACY_POLICY = "https://www.sign-speak.com/legal/privacy";

/** Change this when the documents change, and everyone is asked again. */
const KEY = "ask-in-asl-agreed-2024-04";

export function hasAgreed(): boolean {
  try {
    return localStorage.getItem(KEY) === "yes";
  } catch {
    return false; // storage is blocked, so ask each time
  }
}

export function rememberAgreed() {
  try {
    localStorage.setItem(KEY, "yes");
  } catch {}
}
