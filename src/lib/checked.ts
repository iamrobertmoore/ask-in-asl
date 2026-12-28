// Did the signer stand behind the English? Kept apart from lib/messages, which the browser cannot import.

/** Older messages could only be sent by approving the English, so a missing answer means yes. */
export const wasChecked = (m: { checked?: boolean }) => m.checked !== false;
