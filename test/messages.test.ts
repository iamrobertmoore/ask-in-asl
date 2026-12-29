import { describe, expect, it } from "vitest";
import { memoryStore } from "@/lib/store";
import { wasChecked } from "@/lib/checked";
import {
  addReply, createMessage, deleteMessage, DraftInput, draftPath, listInbox, messagePath, sameEnglish, SendInput, toPublic, type Draft,
} from "@/lib/messages";

const draft = (over: Partial<Draft> = {}): Draft => ({
  id: "drf_1", inboxId: "inb_1", shopId: "demo", clipPath: "clips/drf_1.webm", fileId: "file_1",
  translationId: "slrtx_1", machineEnglish: "Hi, do you live in New York?", createdAt: "2026-12-19T10:00:00.000Z", ...over,
});

async function setup() {
  const s = memoryStore();
  s.files.set("clips/drf_1.webm", { bytes: new Blob(["v"]), contentType: "video/webm" });
  await s.putJSON(draftPath("drf_1"), draft());
  return s;
}

describe("messages", () => {
  it("records that the signer corrected the English", async () => {
    const s = await setup();
    const { message } = await createMessage(s, draft(), {
      draftId: "drf_1", english: "Hi, do you ship to New York?", shareClip: false, customerEmail: "a@example.com",
    });
    expect(message.edited).toBe(true);
    expect(message.machineEnglish).toBe("Hi, do you live in New York?");
  });

  it("treats spacing and case changes as approval, not an edit", () => {
    expect(sameEnglish("Hi, do you  live in New York?", "hi, do you live in new york? ")).toBe(true);
  });

  it("deletes the clip at once when the signer sends text only", async () => {
    const s = await setup();
    const { message } = await createMessage(s, draft(), {
      draftId: "drf_1", english: "Hi", shareClip: false, customerEmail: "a@example.com",
    });
    expect(message.clipPath).toBeNull();
    expect(s.files.has("clips/drf_1.webm")).toBe(false);
    expect(await s.getJSON(draftPath("drf_1"))).toBeNull();
  });

  it("keeps the clip only when the signer chooses to share it", async () => {
    const s = await setup();
    const { message } = await createMessage(s, draft(), {
      draftId: "drf_1", english: "Hi", shareClip: true, customerEmail: "a@example.com",
    });
    expect(message.clipPath).toBe("clips/drf_1.webm");
    expect(s.files.has("clips/drf_1.webm")).toBe(true);
  });

  it("lists a visitor's own inbox, newest first, without the delete token", async () => {
    const s = await setup();
    await createMessage(s, draft(), { draftId: "drf_1", english: "First", shareClip: false, customerEmail: "a@example.com" }, new Date("2026-12-19T10:00:00Z"));
    await s.putJSON(draftPath("drf_2"), draft({ id: "drf_2" }));
    await createMessage(s, draft({ id: "drf_2" }), { draftId: "drf_2", english: "Second", shareClip: false, customerEmail: "a@example.com" }, new Date("2026-12-19T11:00:00Z"));
    await s.putJSON(draftPath("drf_3"), draft({ id: "drf_3", inboxId: "someone_else" }));
    await createMessage(s, draft({ id: "drf_3", inboxId: "someone_else" }), { draftId: "drf_3", english: "Not yours", shareClip: false, customerEmail: "b@example.com" });
    const inbox = await listInbox(s, "inb_1");
    expect(inbox.map((m) => m.english)).toEqual(["Second", "First"]);
    expect(JSON.stringify(inbox)).not.toContain("deleteTokenHash");
    expect(JSON.stringify(inbox)).not.toContain("inb_1");
  });

  it("deletes only with the signer's token, and takes the clip with it", async () => {
    const s = await setup();
    const { message, deleteToken } = await createMessage(s, draft(), {
      draftId: "drf_1", english: "Hi", shareClip: true, customerEmail: "a@example.com",
    });
    expect(await deleteMessage(s, message.id, "wrong")).toBe("forbidden");
    expect(await deleteMessage(s, message.id, deleteToken)).toBe("deleted");
    expect(await s.getJSON(messagePath(message.id))).toBeNull();
    expect(s.files.has("clips/drf_1.webm")).toBe(false);
    expect(await listInbox(s, "inb_1")).toEqual([]);
  });

  it("stores the shop's reply", async () => {
    const s = await setup();
    const { message } = await createMessage(s, draft(), { draftId: "drf_1", english: "Hi", shareClip: false, customerEmail: "a@example.com" });
    const m = await addReply(s, message.id, "Yes, we ship to all 50 states.");
    expect(toPublic(m!).reply?.text).toBe("Yes, we ship to all 50 states.");
  });

  it("sends without an email address and keeps none", async () => {
    const s = await setup();
    const input = SendInput.parse({ draftId: "drf_1", english: "Hi", shareClip: false, customerEmail: null });
    const { message } = await createMessage(s, draft(), input);
    expect(message.customer).toEqual({ name: null, email: null });
  });

  it("records when the signer wasn't sure of the English, and passes that to the shop", async () => {
    const s = await setup();
    const input = SendInput.parse({ draftId: "drf_1", english: "Hi, do you live in New York?", shareClip: true, checked: false, customerEmail: null });
    const { message } = await createMessage(s, draft(), input);
    expect(message.checked).toBe(false);
    expect((await listInbox(s, "inb_1"))[0].checked).toBe(false);
  });

  it("treats a message as checked unless the signer said otherwise", async () => {
    const s = await setup();
    const { message } = await createMessage(s, draft(), SendInput.parse({ draftId: "drf_1", english: "Hi", shareClip: false }));
    expect(wasChecked(message)).toBe(true);
    expect(wasChecked({})).toBe(true);
  });

  it("validates the send form in plain words", () => {
    const r = SendInput.safeParse({ draftId: "drf_1", english: " ", shareClip: false, customerEmail: "nope" });
    expect(r.success).toBe(false);
    const msgs = r.success ? [] : r.error.issues.map((i) => i.message);
    expect(msgs).toContain("The message is empty.");
    expect(msgs).toContain("Please check the email address.");
  });
});

describe("agreeing to Sign-Speak's terms", () => {
  const clip = { clipPath: "clips/drf_1234567890abcdef.webm", shopId: "demo" };

  it("refuses a clip when the customer has not agreed", () => {
    expect(DraftInput.safeParse(clip).success).toBe(false);
    expect(DraftInput.safeParse({ ...clip, agreed: false }).success).toBe(false);
  });

  it("is the only thing missing from that request", () => {
    const paths = DraftInput.safeParse(clip).error?.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(["agreed"]);
  });
});
