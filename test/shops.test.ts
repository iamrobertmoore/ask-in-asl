import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createMessage, listInbox, toPublic, type Draft } from "@/lib/messages";
import { createShop, getShop, KINDS, opensShop, SHOP_DAYS, SHOP_ID, ShopInput, shopPath, VISITOR_DAILY_SHOPS } from "@/lib/shops";
import { memoryStore } from "@/lib/store";

const now = new Date("2026-12-24T10:00:00Z");
const make = async (s = memoryStore()) => {
  const r = await createShop(s, "inb_visitor", { name: "Elm Street Pharmacy", kind: "health" }, now);
  if (!r.ok) throw new Error("not made");
  return { s, ...r };
};

describe("buttons for other sites", () => {
  it("makes a button with its own inbox, and stores only a hash of the key", async () => {
    const { s, shop, key } = await make();
    expect(shop.id).toMatch(SHOP_ID);
    expect(shop.inboxId).not.toBe("inb_visitor");
    expect(JSON.stringify(await s.getJSON(shopPath(shop.id)))).not.toContain(key);
  });

  it("opens the inbox only with the right key", async () => {
    const { shop, key } = await make();
    expect(opensShop(shop, key)).toBe(true);
    expect(opensShop(shop, `${key.slice(0, -1)}!`)).toBe(false);
    expect(opensShop(shop, null)).toBe(false);
  });

  it("sends a question to the button's inbox, not the customer's, and names the place", async () => {
    const { s, shop } = await make();
    const draft: Draft = {
      id: "drf_1", inboxId: "inb_customer", shopId: shop.id, clipPath: "clips/drf_1.webm", fileId: null,
      translationId: null, machineEnglish: "Is my prescription ready?", createdAt: now.toISOString(),
    };
    const { message } = await createMessage(s, draft, { draftId: "drf_1", english: "Is my prescription ready?", shareClip: false }, now, {
      inboxId: shop.inboxId, shopName: shop.name,
    });
    expect((await listInbox(s, shop.inboxId)).map((m) => m.id)).toEqual([message.id]);
    expect(await listInbox(s, "inb_customer")).toEqual([]);
    expect(toPublic(message).shopName).toBe("Elm Street Pharmacy");
    expect(toPublic(message)).not.toHaveProperty("inboxId");
  });

  it("expires with the messages, and refuses ids that are not buttons", async () => {
    const { s, shop } = await make();
    expect(await getShop(s, shop.id, now.getTime() + 1000)).not.toBeNull();
    expect(await getShop(s, shop.id, now.getTime() + (SHOP_DAYS + 1) * 864e5)).toBeNull();
    expect(await getShop(s, "../budget/2026-12-24")).toBeNull();
  });

  it("limits how many one visitor can make in a day", async () => {
    const s = memoryStore();
    const input = { name: "Shop", kind: "shop" } as const;
    for (let i = 0; i < VISITOR_DAILY_SHOPS; i++) expect((await createShop(s, "inb_a", input, now)).ok).toBe(true);
    expect((await createShop(s, "inb_a", input, now)).ok).toBe(false);
    expect((await createShop(s, "inb_b", input, now)).ok).toBe(true);
  });

  it("takes plain names only", () => {
    expect(ShopInput.safeParse({ name: "Café Nº 5 & Sons", kind: "other" }).success).toBe(true);
    for (const name of ["", "x", "<b>hi</b>", "see https://example.com", "a".repeat(49)]) {
      expect(ShopInput.safeParse({ name, kind: "shop" }).success).toBe(false);
    }
    expect(ShopInput.safeParse({ name: "Shop", kind: "casino" }).success).toBe(false);
    expect(Object.values(KINDS).every((k) => k.hint.length > 20)).toBe(true);
  });

  it("the pasted script accepts the ids the app makes", async () => {
    const { shop } = await make();
    const js = readFileSync("public/button.js", "utf8");
    const pattern = new RegExp(js.match(/\/(\^\(demo[^/]+)\//)![1]);
    expect(pattern.test(shop.id)).toBe(true);
    expect(pattern.test('demo" onclick="')).toBe(false);
  });
});
