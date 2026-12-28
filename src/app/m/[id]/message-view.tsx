"use client";
// The signer's own page for one message: what they sent, the shop's reply, and delete.
// The access token lives in the URL fragment, so it never reaches server logs.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Caption, EditNote } from "@/components/caption";
import { IconTrash, MarkHands } from "@/components/icons";
import { SignedFrame, useSigned } from "@/components/signed-video";
import { Button, ButtonLink, TopBar } from "@/components/ui";
import { wasChecked } from "@/lib/checked";
import type { PublicMessage } from "@/lib/messages";

type State =
  | { kind: "loading" }
  | { kind: "ready"; m: PublicMessage }
  | { kind: "problem"; text: string }
  | { kind: "deleted" };

const PREFER_SIGNED = "aia_prefer_signed_replies";

/** The reply in ASL, by Sign-Speak's avatar. Shown only when the customer asks, and remembered on this device. */
function SignedReply({ id, token }: { id: string; token: string }) {
  const remembered = useSyncExternalStore(
    () => () => {},
    () => window.localStorage.getItem(PREFER_SIGNED) === "1",
    () => false,
  );
  const [open, setOpen] = useState<boolean | null>(null);
  const showing = open ?? remembered;
  const signed = useSigned(`/api/messages/${id}/signed-reply${token ? `?t=${encodeURIComponent(token)}` : ""}`, showing);

  const toggle = (next: boolean) => {
    setOpen(next);
    window.localStorage.setItem(PREFER_SIGNED, next ? "1" : "0");
  };

  return (
    <div className="mt-3">
      {showing && <SignedFrame state={signed} label="The reply in ASL" className="mb-2 animate-settle" />}
      <button
        type="button"
        onClick={() => toggle(!showing)}
        className={`inline-flex min-h-11 items-center gap-2 underline underline-offset-4 ${
          showing ? "text-[1rem] text-paper-dim hover:text-paper" : "text-[1.0625rem] font-bold text-paper decoration-paper/50 hover:decoration-paper"
        }`}
      >
        {!showing && <MarkHands size={22} />}
        {showing ? "Hide the signed reply" : "Watch the reply in ASL"}
      </button>
      {showing && (
        <p className="text-[0.95rem] text-paper-dim">Sign-Speak&apos;s avatar signs the written reply.</p>
      )}
    </div>
  );
}

const when = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export function MessageView() {
  const { id } = useParams<{ id: string }>();
  const token = useSyncExternalStore(
    () => () => {},
    () => decodeURIComponent(window.location.hash.slice(1)),
    () => null,
  );
  const [state, setState] = useState<State>({ kind: "loading" });
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (t: string) => {
    const res = await fetch(`/api/messages/${id}${t ? `?t=${encodeURIComponent(t)}` : ""}`, { cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (res.ok) setState({ kind: "ready", m: body as PublicMessage });
    else if (res.status === 403)
      setState({ kind: "problem", text: "Open this page from the link you got when you sent the message." });
    else setState({ kind: "problem", text: (body as { error?: string }).error ?? "This message could not be loaded." });
  }, [id]);

  useEffect(() => {
    if (token === null) return;
    const tick = () => void load(token);
    const first = setTimeout(tick, 0);
    const i = setInterval(tick, 15000);
    return () => {
      clearTimeout(first);
      clearInterval(i);
    };
  }, [load, token]);

  const remove = async () => {
    setBusy(true);
    const res = await fetch(`/api/messages/${id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok || res.status === 404) setState({ kind: "deleted" });
    else {
      setState({ kind: "problem", text: (body as { error?: string }).error ?? "It could not be deleted. Please try again." });
    }
    setBusy(false);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[30rem] flex-col px-5 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <div className="-mx-5">
        <TopBar right={state.kind === "ready" ? state.m.shopName : null} />
      </div>

      {state.kind === "loading" && <p className="mt-10 text-[1.125rem] text-paper-dim" role="status">Loading your message…</p>}

      {state.kind === "problem" && (
        <div className="mt-10" role="alert">
          <h1 className="text-[1.75rem] font-extrabold">This page could not open.</h1>
          <p className="mt-2 text-[1.0625rem] text-paper-dim">{state.text}</p>
        </div>
      )}

      {state.kind === "deleted" && (
        <div className="mt-10 animate-settle">
          <h1 className="text-[1.75rem] font-extrabold">Deleted.</h1>
          <p className="mt-2 text-[1.0625rem] text-paper-dim">
            Your message and video are gone from Ask in ASL. Sign-Speak, which read your signing, may keep its copy
            under its own terms.
          </p>
          <Link href="/" className="mt-6 inline-block font-bold text-amber underline">
            Back to Ask in ASL
          </Link>
        </div>
      )}

      {state.kind === "ready" && (
        <>
          <section className="mt-4" aria-labelledby="yours">
            <h1 id="yours" className="flex items-baseline justify-between gap-3 text-[1rem] text-paper-dim">
              <span>You asked</span>
              <time dateTime={state.m.createdAt}>{when(state.m.createdAt)}</time>
            </h1>
            <div className="mt-2 rounded-[1.25rem] bg-wall px-4 py-4">
              <Caption machine={state.m.machineEnglish} english={state.m.english} size="md" />
              <div className="mt-3">
                <EditNote edited={state.m.edited} checked={wasChecked(state.m)} />
              </div>
            </div>
            {!wasChecked(state.m) && (
              <p className="mt-3 text-[1rem]">You weren&apos;t sure of the English. {state.m.shopName} was told to ask you before they act on it.</p>
            )}
            <p className="mt-3 text-[0.95rem] text-paper-dim">
              {state.m.clipPath ? "Your video went with it. Their link to it lasts 30 days." : "Text only. Your video was not sent."}
            </p>
          </section>

          <section className="mt-8" aria-labelledby="reply">
            <h2 id="reply" className="text-[1rem] text-paper-dim">
              {state.m.reply ? (
                <span className="flex items-baseline justify-between gap-3">
                  <span>{state.m.shopName} replied</span>
                  <time dateTime={state.m.reply.at}>{when(state.m.reply.at)}</time>
                </span>
              ) : (
                "Reply"
              )}
            </h2>
            {state.m.reply ? (
              <>
                <p className="mt-2 animate-settle rounded-[1.25rem] bg-paper px-4 py-4 text-[1.1875rem] leading-[1.45] whitespace-pre-line text-room">
                  {state.m.reply.text}
                </p>
                {state.m.reply.signed && <SignedReply id={id} token={token ?? ""} />}
                <ButtonLink href={`/ask?shop=${state.m.shopId}`} variant="ghost" className="mt-5 w-full">
                  <MarkHands size={22} /> Sign an answer
                </ButtonLink>
              </>
            ) : (
              <p className="mt-2 rounded-[1.25rem] border-2 border-dashed border-wall-lit px-4 py-4 text-[1.0625rem] text-paper-dim">
                {state.m.customer.email ? `No reply yet. It comes to ${state.m.customer.email} and shows here too.` : "No reply yet. It shows here when they answer."}
              </p>
            )}
          </section>

          <section className="mt-auto pt-10" aria-label="Delete">
            {confirming ? (
              <div className="rounded-[1.25rem] bg-room-deep p-4">
                <p className="text-[1.0625rem] font-bold">Delete this message and its video?</p>
                <p className="mt-1 text-[0.95rem] text-paper-dim">This cannot be undone. {state.m.shopName} keeps any copy it already saved.</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Button variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
                    Keep it
                  </Button>
                  <Button variant="danger" onClick={remove} disabled={busy || !token}>
                    {busy ? "Deleting…" : "Delete"}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <Button variant="danger" className="w-full" onClick={() => setConfirming(true)} disabled={!token}>
                  <IconTrash /> Delete this message
                </Button>
                {!token && (
                  <p className="mt-2 text-[0.95rem] text-paper-dim">
                    To delete, open the link you got when you sent the message.
                  </p>
                )}
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
