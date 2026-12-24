"use client";
// Name a place, get a working button: the line to paste, a link to try, and the private inbox.
import { useId, useState } from "react";
import { IconCheck, IconInbox, IconLink, MarkHands } from "@/components/icons";
import { Button, ButtonLink, inputDesk } from "@/components/ui";

const PLACES = [
  { kind: "shop", label: "A shop" },
  { kind: "health", label: "A clinic or pharmacy" },
  { kind: "housing", label: "A landlord or housing office" },
  { kind: "school", label: "A school or college" },
  { kind: "other", label: "Somewhere else" },
] as const;

interface Made {
  id: string;
  name: string;
  key: string;
  origin: string;
}

export function MakeButton() {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<string>("shop");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const nameId = useId();
  const kindId = useId();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/shops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, kind }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => ({}))) as Partial<Made> & { error?: string };
    setBusy(false);
    if (!res?.ok || !body.id || !body.key) return setError(body?.error ?? "The button could not be made. Please try again.");
    setMade({ id: body.id, name: body.name ?? name, key: body.key, origin: window.location.origin });
  };

  if (made) return <Ready made={made} onAnother={() => { setMade(null); setName(""); }} />;

  return (
    <form onSubmit={submit} className="mt-8 grid max-w-xl gap-5 rounded-[1.5rem] bg-sheet p-6 shadow-sheet">
      <div>
        <label htmlFor={nameId} className="block font-bold">Name</label>
        <p id={`${nameId}-hint`} className="text-[0.95rem] text-ink-soft">Customers see this before they sign.</p>
        <input
          id={nameId}
          aria-describedby={`${nameId}-hint`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={48}
          required
          autoComplete="organization"
          className={`${inputDesk} mt-2`}
        />
      </div>
      <div>
        <label htmlFor={kindId} className="block font-bold">What kind of place is it?</label>
        <p id={`${kindId}-hint`} className="text-[0.95rem] text-ink-soft">Sign-Speak is told, so it expects the right kind of question.</p>
        <select id={kindId} aria-describedby={`${kindId}-hint`} value={kind} onChange={(e) => setKind(e.target.value)} className={`${inputDesk} mt-2`}>
          {PLACES.map((p) => (
            <option key={p.kind} value={p.kind}>{p.label}</option>
          ))}
        </select>
      </div>
      {error && <p role="alert" className="font-bold text-alert">{error}</p>}
      <Button type="submit" variant="desk" disabled={busy || name.trim().length < 2} className="justify-self-start">
        {busy ? "Making it…" : "Make my button"}
      </Button>
      <p className="text-[0.95rem] text-ink-soft">
        This is a hackathon demo: buttons and messages last 30 days, and everyone shares one daily translation allowance.
        Please don&apos;t use it for real customers yet.
      </p>
    </form>
  );
}

function Ready({ made, onAnother }: { made: Made; onAnother: () => void }) {
  const snippet = `<script src="${made.origin}/button.js" data-button="${made.id}" async></script>`;
  const inboxLink = `${made.origin}/inbox/${made.id}#key=${made.key}`;
  return (
    <div className="mt-8 grid animate-settle gap-5 md:grid-cols-2">
      <section className="rounded-[1.5rem] bg-sheet p-6 shadow-sheet md:col-span-2" aria-labelledby="paste">
        <h2 id="paste" className="text-[1.375rem] font-extrabold">Paste this line where the button should go</h2>
        <pre className="mt-4 rounded-xl bg-room px-4 py-4 text-[0.95rem] leading-relaxed whitespace-pre-wrap text-paper [overflow-wrap:anywhere]"><code>{snippet}</code></pre>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Copy text={snippet} label="Copy the line" />
          <span className="text-[0.95rem] text-ink-soft">Works in any page or site builder that takes custom HTML.</span>
        </div>
      </section>
      <section className="rounded-[1.5rem] bg-sheet p-6 shadow-sheet" aria-labelledby="try-it">
        <h2 id="try-it" className="text-[1.25rem] font-extrabold">Try it as a customer</h2>
        <p className="mt-2 text-ink-soft">This is the button your visitors get for {made.name}.</p>
        <a
          href={`/ask?shop=${made.id}`}
          target="_blank"
          rel="noopener"
          className="mt-5 inline-flex min-h-14 items-center gap-2.5 rounded-full bg-amber px-6 text-[1.125rem] font-extrabold text-room hover:bg-amber-lit"
        >
          <MarkHands size={28} /> Ask in ASL <span className="sr-only">(opens in a new tab)</span>
        </a>
      </section>
      <section className="rounded-[1.5rem] bg-sheet p-6 shadow-sheet" aria-labelledby="your-inbox">
        <h2 id="your-inbox" className="text-[1.25rem] font-extrabold">Read the questions</h2>
        <p className="mt-2 text-ink-soft">Anyone with this link can read them, so keep it private. It isn&apos;t shown again.</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <ButtonLink href={`/inbox/${made.id}`} variant="desk"><IconInbox /> Open your inbox</ButtonLink>
          <Copy text={inboxLink} label="Copy its link" />
        </div>
      </section>
      <button type="button" onClick={onAnother} className="min-h-11 justify-self-start font-bold text-ink underline">
        Make another
      </button>
    </div>
  );
}

function Copy({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "yes" | "no">("idle");
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(text).then(() => setState("yes"), () => setState("no"))}
      className="inline-flex min-h-11 items-center gap-2 font-bold text-ink underline"
    >
      {state === "yes" ? <IconCheck size={20} /> : <IconLink size={20} />}
      <span aria-live="polite">{state === "yes" ? "Copied" : state === "no" ? "Select and copy it by hand" : label}</span>
    </button>
  );
}
