"use client";
// The inbox of a button someone made. The private link's key sits after the #: hand it over once, then drop it from the address bar.
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ButtonLink, Wordmark } from "@/components/ui";
import { Inbox } from "../inbox";

export function MadeInbox() {
  const { shop } = useParams<{ shop: string }>();
  const [state, setState] = useState<"opening" | "open" | string>("opening");

  useEffect(() => {
    const key = new URLSearchParams(window.location.hash.slice(1)).get("key");
    const go = key
      ? fetch("/api/shops/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: shop, key }) })
      : fetch(`/api/inbox?shop=${encodeURIComponent(shop)}`, { cache: "no-store" });
    go.then(async (r) => {
      if (key) history.replaceState(null, "", window.location.pathname);
      setState(r.ok ? "open" : (((await r.json().catch(() => ({}))) as { error?: string }).error ?? "This inbox could not be opened."));
    }).catch(() => setState("This inbox could not be opened. Please try again."));
  }, [shop]);

  if (state === "open") return <Inbox shopId={shop} />;
  return (
    <div className="on-desk min-h-dvh bg-desk text-ink">
      <header className="bg-room px-5 py-4 text-paper"><Wordmark /></header>
      <main className="mx-auto max-w-xl px-5 pt-12">
        {state === "opening" ? (
          <p role="status" className="text-ink-soft">Opening your inbox…</p>
        ) : (
          <>
            <h1 className="text-[1.75rem] font-extrabold">This inbox did not open.</h1>
            <p role="alert" className="mt-2 text-[1.0625rem] text-ink-soft">{state}</p>
            <ButtonLink href="/add" variant="desk" className="mt-6">Make a new button</ButtonLink>
          </>
        )}
      </main>
    </div>
  );
}
