"use client";
// An inbox: the demo shop's, where each visitor plays the shop, or the private one of a button someone made.
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Caption, EditNote } from "@/components/caption";
import { IconArrowLeft, IconInbox, IconSend } from "@/components/icons";
import { TermsLinks } from "@/components/terms-links";
import { Button, ButtonLink, Wordmark, inputDesk } from "@/components/ui";
import { wasChecked } from "@/lib/checked";
import type { PublicMessage } from "@/lib/messages";

const when = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

const onHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function Inbox({ shopId }: { shopId?: string }) {
  const [name, setName] = useState(shopId ? "Your" : "Demo");
  const [messages, setMessages] = useState<PublicMessage[] | null>(null);
  // On a wide screen the newest message opens by itself. Fixed at first load, so a new arrival never replaces a half-written reply.
  const [firstId, setFirstId] = useState<string | null>(null);
  const openId = useSyncExternalStore(onHash, () => window.location.hash.slice(1) || null, () => null);

  useEffect(() => {
    const load = () =>
      fetch(shopId ? `/api/inbox?shop=${encodeURIComponent(shopId)}` : "/api/inbox", { cache: "no-store" })
        .then((r) => r.json())
        .then((b: { messages?: PublicMessage[]; shopName?: string }) => {
          // The demo inbox takes the name of the place last written to.
          const from = b.shopName ?? b.messages?.[0]?.shopName;
          if (from) setName(from);
          setMessages(b.messages ?? []);
          setFirstId((id) => id ?? b.messages?.[0]?.id ?? null);
        })
        .catch(() => setMessages((m) => m ?? []));
    load();
    const i = setInterval(load, 10000);
    return () => clearInterval(i);
  }, [shopId]);

  const open = (id: string | null) => {
    history.pushState(null, "", id ? `#${id}` : window.location.pathname);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };

  const current = messages?.find((m) => m.id === openId) ?? null;
  const shown = current ?? messages?.find((m) => m.id === firstId) ?? null;
  const replace = (m: PublicMessage) => setMessages((all) => all?.map((x) => (x.id === m.id ? m : x)) ?? null);

  return (
    <div className="on-desk flex min-h-dvh flex-col bg-desk text-ink">
      <header className="bg-room text-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4">
          <div className="flex items-center gap-4">
            <Wordmark />
            <span className="h-6 w-0.5 rounded-full bg-wall-lit" aria-hidden="true" />
            <span className="text-[1.0625rem] font-bold">{name} inbox</span>
          </div>
          <p className="text-[0.95rem] text-paper-dim">{shopId ? "Private: opened with your inbox link." : "Demo: you are playing the staff. Only you see this inbox."}</p>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-0 md:grid-cols-[22rem_1fr]">
        <nav
          aria-label="Messages"
          className={`border-rule md:border-r ${current ? "hidden md:block" : "block"}`}
        >
          <h1 className="px-5 pt-6 pb-3 text-[1.5rem] font-extrabold">Messages</h1>
          {messages === null && <p className="px-5 text-ink-soft" role="status">Loading…</p>}
          {messages?.length === 0 && <Empty shopId={shopId} />}
          <ul>
            {messages?.map((m) => {
              const on = m.id === openId;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => open(m.id)}
                    aria-current={on ? "true" : undefined}
                    className={`block w-full border-t border-rule px-5 py-4 text-left transition-colors ${on ? "bg-sheet" : m.id === shown?.id ? "hover:bg-sheet/60 md:bg-sheet" : "hover:bg-sheet/60"}`}
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[1.0625rem] font-bold">{m.customer.name ?? m.customer.email ?? "A customer"}</span>
                      <time dateTime={m.createdAt} className="shrink-0 text-[0.875rem] text-ink-soft">
                        {when(m.createdAt)}
                      </time>
                    </span>
                    <span className="mt-1 line-clamp-2 text-[1rem] text-ink-soft">{m.english}</span>
                    <span className="mt-2 flex flex-wrap gap-2 text-[0.8125rem] font-bold">
                      <Tag>Signed in ASL</Tag>
                      {!wasChecked(m) ? <Tag warn>English not checked</Tag> : m.edited && <Tag amber>Corrected by signer</Tag>}
                      {m.reply ? <Tag>Replied</Tag> : <Tag strong>Needs reply</Tag>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <section className={`${current ? "block" : "hidden md:block"} px-5 py-6 md:px-10`}>
          {shown ? (
            <Detail key={shown.id} m={shown} onBack={() => open(null)} onReplied={replace} />
          ) : messages && messages.length > 0 ? (
            <p className="mt-16 text-center text-[1.0625rem] text-ink-soft">Choose a message to read and reply.</p>
          ) : (
            <div className="mx-auto mt-10 max-w-md text-[1.0625rem] leading-relaxed text-ink-soft">
              <h2 className="text-[1.25rem] font-extrabold text-ink">How a signed question arrives</h2>
              <p className="mt-3">
                The customer signs, and you get the English. Each message says if they checked it, corrected it or
                weren&apos;t sure. You get their video only if they chose to share it.
              </p>
              <p className="mt-3">Reply in writing. The customer reads it on their own page, or watches it in ASL.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** The shop's words back to the customer, who gets them in writing and in ASL. */
const confirmation = (english: string) => `I want to be sure I understood you. Did you mean: “${english}”`;

function Tag({ children, amber, strong, warn }: { children: React.ReactNode; amber?: boolean; strong?: boolean; warn?: boolean }) {
  const look = warn ? "bg-alert text-paper" : amber ? "bg-amber/25 text-ink" : strong ? "bg-ink text-paper" : "bg-rule/70 text-ink";
  return <span className={`rounded-full px-2.5 py-0.5 ${look}`}>{children}</span>;
}

function Empty({ shopId }: { shopId?: string }) {
  return (
    <div className="mx-5 mt-2 rounded-[1.25rem] border-2 border-dashed border-rule px-5 py-8 text-center">
      <IconInbox size={32} className="mx-auto text-ink-soft" />
      <p className="mt-3 text-[1.125rem] font-bold">No messages yet.</p>
      <p className="mt-1 text-[1rem] text-ink-soft">{shopId ? "Questions show here a few seconds after they are sent." : "Ask a question as a customer first."}</p>
      <ButtonLink href={shopId ? `/ask?shop=${shopId}` : "/shop"} variant="desk" className="mt-5">
        {shopId ? "Try your button" : "Go to the shop"}
      </ButtonLink>
    </div>
  );
}

function Detail({ m, onBack, onReplied }: { m: PublicMessage; onBack: () => void; onReplied: (m: PublicMessage) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMachine, setShowMachine] = useState(true);

  const reply = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/messages/${m.id}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError((body as { error?: string }).error ?? "The reply did not send. Please try again.");
    onReplied(body as PublicMessage);
    setText("");
  };

  return (
    <article className="mx-auto max-w-2xl">
      <button type="button" onClick={onBack} className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-ink-soft hover:text-ink md:hidden">
        <IconArrowLeft size={20} /> All messages
      </button>

      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[1.375rem] font-extrabold">
          {m.customer.name ?? "A customer"}{" "}
          {m.customer.email && <span className="text-[1rem] font-normal text-ink-soft">{m.customer.email}</span>}
        </h2>
        <time dateTime={m.createdAt} className="text-[0.95rem] text-ink-soft">
          {when(m.createdAt)}
        </time>
      </header>

      {!wasChecked(m) && (
        <div className="mt-4 rounded-[1.25rem] border-2 border-alert px-5 py-4">
          <h3 className="text-[1.125rem] font-extrabold text-alert">The customer isn&apos;t sure this English is right.</h3>
          <p className="mt-1 text-[1rem] leading-relaxed">
            A computer read their signing, so it may be wrong. Before you act on it, ask them if you understood
            {m.clipPath ? ", or show their video to an ASL interpreter." : "."}
          </p>
        </div>
      )}

      <div className="mt-4 rounded-[1.25rem] bg-sheet p-5 shadow-sheet">
        {showMachine ? (
          <Caption machine={m.machineEnglish} english={m.english} tone="desk" size="md" />
        ) : (
          <p className="text-[1.25rem] leading-[1.45] font-bold text-pretty">{m.english}</p>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
          <EditNote edited={m.edited} checked={wasChecked(m)} tone="desk" />
          {m.edited && (
            <button
              type="button"
              onClick={() => setShowMachine((v) => !v)}
              aria-pressed={showMachine}
              className="min-h-10 rounded-full px-3 text-[0.95rem] font-bold text-ink underline decoration-amber decoration-[3px] underline-offset-4 hover:bg-amber/15"
            >
              {showMachine ? "Hide what changed" : "See what changed"}
            </button>
          )}
        </div>
      </div>

      {m.clipPath ? (
        <figure className="mt-5">
          <video
            src={`/api/messages/${m.id}/clip`}
            controls
            playsInline
            preload="metadata"
            className="aspect-video w-full rounded-[1.25rem] bg-room-deep object-contain"
          />
          <figcaption className="mt-2 text-[0.95rem] text-ink-soft">The customer chose to share their signed video. The link lasts 30 days.</figcaption>
        </figure>
      ) : (
        <p className="mt-4 text-[0.95rem] text-ink-soft">Text only. The customer kept their video.</p>
      )}

      <section className="mt-8" aria-labelledby="your-reply">
        <h3 id="your-reply" className="text-[1.125rem] font-extrabold">
          {m.reply ? "Your reply" : "Reply"}
        </h3>
        {m.reply ? (
          <div className="mt-3 animate-settle">
            <p className="rounded-[1.25rem] bg-room px-5 py-4 text-[1.0625rem] leading-[1.5] whitespace-pre-line text-paper">{m.reply.text}</p>
            <p className="mt-2 text-[0.95rem] text-ink-soft">
              {m.delivery.toCustomer === "sent"
                ? `Emailed to ${m.customer.email}.`
                : m.delivery.toCustomer === "failed"
                  ? "The email did not go out. The customer still sees your reply on their message page."
                  : m.reply.signed
                    ? "Your reply is on the customer's message page, in writing and in ASL if they want it."
                    : "Your reply is on the customer's message page."}
            </p>
            <ButtonLink href={`/m/${m.id}`} variant="desk" className="mt-4">
              See it as the customer
            </ButtonLink>
          </div>
        ) : (
          <form onSubmit={reply} className="mt-3">
            {!wasChecked(m) && !text && (
              <Button type="button" variant="deskGhost" className="mb-3" onClick={() => setText(confirmation(m.english))}>
                Ask if this is right
              </Button>
            )}
            <label htmlFor="reply-text" className="sr-only">
              Your reply
            </label>
            <textarea
              id="reply-text"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={4000}
              placeholder="Write your answer in plain English."
              className={inputDesk}
            />
            {error && (
              <p role="alert" className="mt-2 font-bold text-alert">
                {error}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[0.9rem] text-ink-soft">Goes to {m.customer.email ?? "the customer's message page"}.</p>
              <Button type="submit" variant="desk" disabled={busy || !text.trim()}>
                {busy ? "Sending…" : <>Send reply <IconSend size={20} /></>}
              </Button>
            </div>
            <p className="mt-3 text-[0.9rem] text-ink-soft">
              Sign-Speak turns your reply into ASL. If you send it, you accept <TermsLinks />.
            </p>
          </form>
        )}
      </section>

      <p className="mt-10 text-[0.9rem] text-ink-soft">
        If you run your own copy, a webhook can also send these to other tools, such as Slack.{" "}
        <Link href="/" className="font-bold text-ink underline">
          How it works
        </Link>
      </p>
    </article>
  );
}
