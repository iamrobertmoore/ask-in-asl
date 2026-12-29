"use client";
// The customer's side: record or upload, wait for the English, check it, choose what goes, send.
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Caption } from "@/components/caption";
import {
  IconAgain,
  IconCheck,
  IconClose,
  IconPlus,
  IconEdit,
  IconLink,
  IconRecord,
  IconSend,
  IconStop,
  IconText,
  IconTextVideo,
  IconUpload,
  MarkHands,
} from "@/components/icons";
import { SignedFrame, useSigned } from "@/components/signed-video";
import { TermsLinks } from "@/components/terms-links";
import { Button, ButtonLink, Field, TopBar, inputRoom } from "@/components/ui";
import {
  clipExtension,
  newDraftId,
  recorderMime,
  sendMessage,
  startTranslation,
  uploadClip,
  waitForEnglish,
  type SentMessage,
} from "@/lib/clip-client";
import { wordDiff, hasEdits } from "@/lib/diff";
import { asQuestion, lastSentence, look } from "@/lib/look";
import { hasAgreed, rememberAgreed } from "@/lib/terms";

/** Same limit the server enforces in lib/messages (which the browser cannot import). */
const MAX_CLIP_SECONDS = 90;

/** For visitors who can't record. Signed by an ASL interpreter and translated live like any other clip. */
const SAMPLE = {
  src: "/demo/sample-address-signer.mp4",
  says: "I put the wrong address on my order, and it ships today. Can you change it before it goes out?", // the exact English the signer was given
} as const;

/** The demo places, and the page each one's recorder closes back to. */
const DEMO_PAGES: Record<string, string> = { demo: "/shop" };

type Step =
  | { name: "intro"; problem?: string }
  | { name: "camera" }
  | { name: "working"; phase: "uploading" | "reading" }
  | { name: "review" }
  /** `checked` is false when the signer said they weren't sure of the English. */
  | { name: "details"; checked: boolean }
  | { name: "sent"; sent: SentMessage; english: string };

export function Recorder({
  shopId,
  shopName,
  useBlob,
  emailOn,
}: {
  shopId: string;
  shopName: string;
  useBlob: boolean;
  /** Whether this deployment can send email. Without it, no address is asked for. */
  emailOn: boolean;
}) {
  const demoPage = DEMO_PAGES[shopId];
  const [step, setStep] = useState<Step>({ name: "intro" });
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [machine, setMachine] = useState("");
  const [english, setEnglish] = useState("");
  const [isSample, setIsSample] = useState(false);
  const [saved, setSaved] = useState(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => () => void (clipUrl && URL.revokeObjectURL(clipUrl)), [clipUrl]);

  const process = useCallback(
    async (file: Blob, type: string, name?: string, sample = false) => {
      setIsSample(sample);
      const ext = clipExtension(type, name);
      if (!ext) {
        setStep({ name: "intro", problem: "That file is not a video this can read. Try MP4, MOV or WebM, or record here." });
        return;
      }
      if (file.size > 200 * 1024 * 1024) {
        setStep({ name: "intro", problem: "That video is too large. Please keep your question under a minute and a half." });
        return;
      }
      abort.current?.abort();
      const ctl = new AbortController();
      abort.current = ctl;
      setClipUrl(URL.createObjectURL(file));
      setStep({ name: "working", phase: "uploading" });
      try {
        const id = newDraftId();
        const path = `clips/${id}.${ext}`;
        await uploadClip(file, path, useBlob, type.split(";")[0] || `video/${ext}`);
        if (ctl.signal.aborted) return;
        setStep({ name: "working", phase: "reading" });
        const { draftId: d } = await startTranslation(path, shopId);
        setDraftId(d);
        const { text, saved: fromSaved } = await waitForEnglish(d, ctl.signal);
        if (ctl.signal.aborted) return;
        setSaved(fromSaved);
        setMachine(text);
        setEnglish(text);
        setStep({ name: "review" });
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setStep({ name: "intro", problem: (e as Error).message });
      }
    },
    [shopId, useBlob],
  );

  const trySample = async () => {
    const res = await fetch(SAMPLE.src).catch(() => null);
    if (!res?.ok) {
      setStep({ name: "intro", problem: "The sample clip did not load. Please try again, or record your own." });
      return;
    }
    await process(await res.blob(), "video/mp4", "sample.mp4", true);
  };

  const restart = () => {
    abort.current?.abort();
    setMachine("");
    setEnglish("");
    setDraftId(null);
    setStep({ name: "camera" });
  };

  const close = (
    <Link href={demoPage ?? "/"} className="grid size-11 shrink-0 place-items-center rounded-full text-paper-dim hover:bg-wall hover:text-paper">
      <IconClose size={22} />
      <span className="sr-only">{demoPage ? `Close and go back to ${shopName}` : "Close"}</span>
    </Link>
  );

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[30rem] flex-col">
      <TopBar
        right={
          <span className="flex min-w-0 items-center justify-end gap-1">
            <span className="truncate">To {shopName}</span>
            {step.name !== "sent" && close}
          </span>
        }
      />
      {step.name === "intro" && (
        <Intro
          shopName={shopName}
          problem={step.problem}
          onRecord={() => setStep({ name: "camera" })}
          onFile={(f) => process(f, f.type, f.name)}
          onSample={trySample}
        />
      )}
      {step.name === "camera" && (
        <Camera
          onDone={(blob, type) => process(blob, type)}
          onCancel={(problem) => setStep({ name: "intro", problem })}
        />
      )}
      {step.name === "working" && clipUrl && <Working clipUrl={clipUrl} phase={step.phase} />}
      {step.name === "review" && clipUrl && (
        <Review
          draftId={draftId}
          clipUrl={clipUrl}
          sampleSays={isSample ? SAMPLE.says : undefined}
          saved={saved}
          machine={machine}
          english={english}
          onChange={setEnglish}
          shopName={shopName}
          onAgain={restart}
          onNext={(checked) => setStep({ name: "details", checked })}
        />
      )}
      {step.name === "details" && draftId && (
        <Details
          checked={step.checked}
          shopName={shopName}
          machine={machine}
          english={english}
          draftId={draftId}
          emailOn={emailOn}
          onBack={() => setStep({ name: "review" })}
          onSent={(sent) => setStep({ name: "sent", sent, english })}
        />
      )}
      {step.name === "sent" && <Sent demo={!!demoPage} shopName={shopName} sent={step.sent} machine={machine} english={step.english} />}
    </main>
  );
}

/* ---------- Intro: what this is, before the camera is asked for ---------- */

function Intro({
  shopName,
  problem,
  onRecord,
  onFile,
  onSample,
}: {
  shopName: string;
  problem?: string;
  onRecord: () => void;
  onFile: (f: File) => void;
  onSample: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState<Way | null>(null);
  const go = (way: Way) => {
    if (way === "record") onRecord();
    else if (way === "upload") fileRef.current?.click();
    else onSample();
  };
  const choose = (way: Way) => (hasAgreed() ? go(way) : setAsking(way));
  const agree = (way: Way) => {
    rememberAgreed();
    setAsking(null);
    go(way);
  };
  const file = (
    <input
      ref={fileRef}
      type="file"
      accept="video/*"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) onFile(f);
      }}
    />
  );
  // The file input stays mounted in both views, or the picked file would be lost.
  return (
    <>
    {file}
    {asking ? (
      <Agree way={asking} onAgree={() => agree(asking)} onBack={() => setAsking(null)} />
    ) : (
    <div className="flex flex-1 flex-col px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
      <Guide />
      <h1 className="mt-6 text-[1.75rem] leading-[1.2] font-extrabold tracking-[-0.015em] text-balance">
        Sign your question to {shopName}.
      </h1>
      <p className="mt-2 text-[1.0625rem] text-paper-dim">
        You see the English before anything is sent. The reply comes to your own page.
      </p>
      {problem && (
        <p role="alert" className="mt-4 rounded-2xl bg-room-deep px-4 py-3 text-[1rem] font-bold text-coral">
          {problem}
        </p>
      )}
      <div className="mt-auto flex flex-col gap-3 pt-6 sm:mt-2">
        <Button onClick={() => choose("record")} className="min-h-16 text-[1.1875rem]">
          <IconRecord /> Record
        </Button>
        <Button variant="ghost" onClick={() => choose("upload")}>
          <IconUpload /> Upload a video
        </Button>
        <button
          type="button"
          onClick={() => choose("sample")}
          className="min-h-11 self-center px-3 text-[1rem] font-bold text-paper underline decoration-paper/50 underline-offset-4 hover:decoration-paper"
        >
          Try it with a sample clip
        </button>
        <details className="group mt-2 rounded-2xl bg-wall/60 px-4 py-3 text-[0.95rem] text-paper-dim">
          <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between font-bold text-paper">
            What happens to my video
            <IconPlus size={20} className="shrink-0 text-amber transition-transform group-open:rotate-45" />
          </summary>
          <ul className="mt-2 space-y-2 pb-1">
            <li>Your camera is used for video only. No sound is recorded.</li>
            <li>
              To read your signing, the video goes to Sign-Speak. Their terms let them keep videos they receive and use
              them to improve their models.
            </li>
            <li>Nothing goes to {shopName} until you tap send. You choose whether the video goes too.</li>
            <li>If you do not send, the video is deleted from Ask in ASL within a day.</li>
          </ul>
        </details>
      </div>
    </div>
    )}
    </>
  );
}

/** Mirrors SAVED_SAMPLE.readOn in lib/sample.ts, which is server-only. */
const SAVED_READ_ON = "29 December 2026";

type Way = "record" | "upload" | "sample";

/** Asked once, before any video leaves the phone. */
function Agree({ way, onAgree, onBack }: { way: Way; onAgree: () => void; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="flex flex-1 flex-col px-5 pt-4 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
      <h1 ref={heading} tabIndex={-1} className="text-[1.75rem] leading-[1.2] font-extrabold tracking-[-0.015em] text-balance outline-none">
        Is this OK with you?
      </h1>
      <ul className="mt-5 divide-y divide-wall-lit rounded-2xl bg-wall px-5 text-[1.0625rem] leading-snug">
        <li className="flex items-start gap-4 py-4">
          <MarkHands size={28} className="mt-0.5 shrink-0 text-amber" />
          <span>Sign-Speak&apos;s AI reads the video and writes the English.</span>
        </li>
        <li className="flex items-start gap-4 py-4">
          <IconTextVideo size={28} className="mt-0.5 shrink-0 text-amber" />
          <span>Sign-Speak can keep the video, and your corrections, to improve its AI.</span>
        </li>
        <li className="flex items-start gap-4 py-4">
          <IconClose size={28} className="mt-0.5 shrink-0 text-coral" />
          <span>Don&apos;t use this in an emergency. Contact 911 directly.</span>
        </li>
      </ul>
      <p className="mt-5 text-[1rem] text-paper-dim">
        If you tap Agree, you accept <span className="text-paper"><TermsLinks /></span>.
      </p>
      <div className="mt-auto flex flex-col gap-3 pt-6 sm:mt-2">
        <Button onClick={onAgree} className="min-h-16 text-[1.1875rem]">
          {way === "record" ? <><IconRecord /> Agree and record</> : way === "upload" ? <><IconUpload /> Agree and choose a video</> : <><IconCheck /> Agree and use the sample</>}
        </Button>
        <Button variant="ghost" onClick={onBack}>Go back</Button>
      </div>
    </div>
  );
}

/** How it works, signed first and drawn under it. */
function Guide() {
  const steps = [
    { icon: <IconRecord size={20} />, word: "Sign" },
    { icon: <IconEdit size={20} />, word: "Check" },
    { icon: <IconSend size={20} />, word: "Send" },
  ];
  return (
    <figure className="overflow-hidden rounded-[1.5rem] bg-wall-lit pb-4 shadow-clip">
      <video
        src="/demo/guide-signer.mp4"
        poster="/demo/guide-signer.jpg"
        autoPlay
        muted
        loop
        playsInline
        controls
        controlsList="nofullscreen nodownload noremoteplayback"
        disablePictureInPicture
        className="h-[34dvh] w-full bg-room-deep object-contain"
        aria-label="How it works, in ASL"
      />
      <ol className="mt-4 flex justify-between gap-2 px-4 sm:px-8" aria-label="How it works">
        {steps.map((s, i) => (
          <li key={s.word} className="flex items-center gap-1.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-room text-amber">{s.icon}</span>
            <span className="text-[1.125rem] font-extrabold">
              <span className="sr-only">Step {i + 1}: </span>
              {s.word}
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="mt-3 text-center text-[0.9rem] text-paper-dim">Signed by an ASL interpreter.</figcaption>
    </figure>
  );
}

/* ---------- Camera: front camera, a visual countdown, a visible clock ---------- */

function Camera({ onDone, onCancel }: { onDone: (b: Blob, type: string) => void; onCancel: (problem?: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [state, setState] = useState<"asking" | "ready" | "counting" | "recording">("asking");
  const [count, setCount] = useState(3);
  const [seconds, setSeconds] = useState(0);
  // The parent's callbacks change every render; keep the camera from restarting when they do.
  const done = useRef(onDone);
  const cancel = useRef(onCancel);
  useEffect(() => {
    done.current = onDone;
    cancel.current = onCancel;
  });

  useEffect(() => {
    let live = true;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((s) => {
        if (!live) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (video.current) video.current.srcObject = s;
        setState("ready");
      })
      .catch((e: unknown) =>
        cancel.current(
          (e as DOMException)?.name === "NotAllowedError"
            ? "The camera was blocked. Allow it in your browser settings, or upload a video instead."
            : "No camera could be opened here. Please upload a video instead.",
        ),
      );
    if (!navigator.mediaDevices) cancel.current("This browser cannot use the camera here. Please upload a video instead.");
    return () => {
      live = false;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stop = useCallback(() => {
    if (rec.current?.state === "recording") rec.current.stop();
  }, []);

  useEffect(() => {
    if (state === "counting") {
      if (count === 0) {
        const s = stream.current;
        if (!s) return;
        const mime = recorderMime();
        const r = new MediaRecorder(s, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 2_500_000 });
        chunks.current = [];
        r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
        r.onstop = () => {
          const type = r.mimeType || mime || "video/webm";
          done.current(new Blob(chunks.current, { type }), type);
        };
        r.start(1000);
        rec.current = r;
        setSeconds(0);
        setState("recording");
        return;
      }
      const t = setTimeout(() => setCount((c) => c - 1), 800);
      return () => clearTimeout(t);
    }
    if (state === "recording") {
      if (seconds >= MAX_CLIP_SECONDS) {
        stop();
        return;
      }
      const t = setTimeout(() => setSeconds((x) => x + 1), 1000);
      return () => clearTimeout(t);
    }
  }, [state, count, seconds, stop]);

  const cancelNow = () => {
    if (rec.current?.state === "recording") {
      rec.current.onstop = null;
      rec.current.stop();
    }
    onCancel();
  };

  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="flex flex-1 flex-col px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
      <div className="relative flex-1 overflow-hidden rounded-[1.5rem] bg-room-deep">
        <video ref={video} autoPlay muted playsInline className="absolute inset-0 size-full -scale-x-100 object-cover" />
        {state === "asking" && (
          <p className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-[1.125rem] font-bold">
            Allow the camera to start.
          </p>
        )}
        {state === "counting" && (
          <span
            key={count}
            aria-live="assertive"
            className="absolute inset-0 grid animate-settle place-items-center text-[7rem] leading-none font-extrabold text-paper drop-shadow-count"
          >
            {count || ""}
          </span>
        )}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
          {state === "recording" ? (
            <span className="num inline-flex items-center gap-2 rounded-full bg-room/80 px-3 py-1.5 text-[1rem] font-bold">
              <span className="size-2.5 animate-pulse rounded-full bg-amber" aria-hidden="true" />
              {clock(seconds)} <span className="font-normal text-paper-dim">of {clock(MAX_CLIP_SECONDS)}</span>
            </span>
          ) : (
            <span className="rounded-full bg-room/80 px-3 py-1.5 text-[0.95rem] text-paper-dim">Face, hands and body in view</span>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 pt-5">
        <Button variant="ghost" className="min-w-24" onClick={cancelNow}>
          Cancel
        </Button>
        {state === "recording" ? (
          <button
            type="button"
            onClick={stop}
            className="grid size-20 place-items-center rounded-full border-4 border-paper bg-amber text-room transition-transform active:scale-95"
          >
            <IconStop size={30} />
            <span className="sr-only">Stop recording</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={state !== "ready"}
            onClick={() => {
              setCount(3);
              setState("counting");
            }}
            className="grid size-20 place-items-center rounded-full border-4 border-paper bg-amber text-room transition-transform active:scale-95 disabled:opacity-50"
          >
            <span className="size-8 rounded-full bg-room" aria-hidden="true" />
            <span className="sr-only">Start recording</span>
          </button>
        )}
        <span className="min-w-24" aria-hidden="true" />
      </div>
    </div>
  );
}

/* ---------- Working: the clip stays in sight while the English is read ---------- */

function Working({ clipUrl, phase }: { clipUrl: string; phase: "uploading" | "reading" }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setT((x) => x + 1), 1000);
    return () => clearInterval(i);
  }, []);
  return (
    <div className="flex flex-1 flex-col px-5">
      <Clip src={clipUrl} breathing />
      <div className="mt-7" role="status" aria-live="polite">
        <p className="text-[1.625rem] leading-tight font-bold">
          {phase === "uploading" ? "Sending your video…" : "Reading your signing…"}
        </p>
        <p className="mt-2 text-[1.0625rem] text-paper-dim">The English appears here.</p>
        <p className="num mt-3 text-[1rem] text-paper-dim">
          Usually about 30 seconds{t > 3 ? `. ${t} seconds so far` : ""}.
        </p>
      </div>
    </div>
  );
}

/** The signer's clip. An upright phone clip is shown whole: cropping it could cut off hands, and hands carry the meaning. */
function Clip({ src, breathing = false, half = false, short = false }: { src: string; breathing?: boolean; half?: boolean; short?: boolean }) {
  const [upright, setUpright] = useState(false);
  const shape = !upright
    ? "aspect-[4/3] max-h-[32dvh] object-contain"
    : half
      ? "aspect-[3/4] max-h-[36dvh] object-contain"
      : short
        ? "h-[28dvh] object-contain"
        : "h-[36dvh] object-contain";
  return (
    <div className={`overflow-hidden rounded-[1.5rem] bg-room-deep shadow-clip ${breathing ? "animate-breathe" : ""}`}>
      <video
        src={src}
        autoPlay
        muted
        loop
        playsInline
        onLoadedMetadata={(e) => setUpright(e.currentTarget.videoHeight >= e.currentTarget.videoWidth)}
        className={`w-full ${shape}`}
        aria-label="Your recording"
      />
    </div>
  );
}

/* ---------- Review: is this what you signed? ---------- */

function Review({
  draftId,
  clipUrl,
  sampleSays,
  saved,
  machine,
  english,
  onChange,
  shopName,
  onAgain,
  onNext,
}: {
  shopName: string;
  draftId: string | null;
  clipUrl: string;
  /** Set when this is the sample clip: what it really says, for visitors who don't know ASL. */
  sampleSays?: string;
  /** True when the English is the sample's saved reading, because a live one couldn't be had. */
  saved?: boolean;
  machine: string;
  english: string;
  onChange: (s: string) => void;
  onAgain: () => void;
  /** True for "Looks right", false for "I'm not sure". */
  onNext: (checked: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const editId = useId();
  const empty = english.trim().length === 0;
  const changed = hasEdits(wordDiff(machine, english));

  // The English signed back by the avatar, beside the signer's own clip. Only when the signer asks: a second person
  // signing on screen pulls the eye away from your own clip.
  const [signing, setSigning] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [signError, setSignError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const signed = useSigned(`/api/drafts/${draftId}/sign`, signing && !!draftId, nonce);
  const stale = signed.status === "ready" && signed.text !== undefined && signed.text !== english.trim();

  const requestSigning = async () => {
    if (!draftId || empty) return;
    setSignError(null);
    setAsking(true);
    const res = await fetch(`/api/drafts/${draftId}/sign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: english }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => ({}))) as { error?: string };
    setAsking(false);
    if (!res?.ok) {
      setSigning(false);
      setSignError(body.error ?? "The signed version could not be made. The English above is still yours to check.");
      return;
    }
    setSigning(true);
    setNonce((n) => n + 1);
  };

  useEffect(() => {
    if (editing) {
      const el = box.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editing]);

  return (
    <div className="flex flex-1 flex-col px-5">
      <div className="sticky top-0 z-10 -mx-5 bg-room px-5 pb-2">
        {signing ? (
          <div className="grid animate-settle grid-cols-2 items-end gap-2">
            <figure>
              <Clip src={clipUrl} half />
              <figcaption className="mt-1.5 text-center text-[0.95rem] font-bold text-paper">{sampleSays ? "Sample" : "You"}</figcaption>
            </figure>
            <SignedFrame state={signed} label="The English" compact />
          </div>
        ) : (
          <Clip src={clipUrl} short />
        )}
      </div>
      <section className="animate-settle pt-4" aria-labelledby="q">
        <h1 id="q" className="text-[1rem] text-paper-dim">
          {machine ? (sampleSays ? "Does this match the sample?" : "Is this what you signed?") : "No English came back. Type it, or sign again."}
        </h1>
        {editing ? (
          <div className="mt-2">
            <label htmlFor={editId} className="sr-only">
              Your message in English
            </label>
            <textarea
              id={editId}
              ref={box}
              value={english}
              onChange={(e) => onChange(e.target.value)}
              rows={4}
              maxLength={2000}
              className={`${inputRoom} text-[1.375rem] leading-snug font-bold`}
            />
          </div>
        ) : (
          <Caption machine={machine} english={english} className="mt-2" />
        )}
        {/* First after the English, so it shows above the buttons on a small phone. */}
        {!editing && machine && <CheckFirst english={english} onChange={onChange} />}
        {!editing && machine && (
          <div className="mt-3">
            {!signing || stale ? (
              <button
                type="button"
                onClick={requestSigning}
                disabled={asking || empty}
                className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-wall px-4 py-2 text-left hover:bg-wall-lit disabled:opacity-55"
              >
                <MarkHands size={28} />
                <span>
                  <span className="block text-[1.0625rem] font-bold">
                    {asking ? "Asking the avatar…" : stale ? "Sign my new words" : "Watch the English in ASL"}
                  </span>
                  <span className="block text-[0.95rem] text-paper-dim">
                    {stale ? "You changed the words since the avatar signed them." : "Sign-Speak’s avatar signs it back to you."}
                  </span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSigning(false)}
                className="inline-flex min-h-11 items-center gap-2 text-[1rem] text-paper-dim underline underline-offset-4 hover:text-paper"
              >
                Hide the signed version
              </button>
            )}
            {signError && (
              <p className="mt-2 text-[0.95rem] text-paper-dim" role="alert">
                {signError}
              </p>
            )}
          </div>
        )}
        {saved && (
          <p className="mt-3 text-[0.95rem] font-bold text-paper">
            This demo couldn’t get a live reading just now, so this is one saved on {SAVED_READ_ON}.
          </p>
        )}
        {sampleSays && machine && (
          <p className="mt-3 text-[0.95rem] text-paper-dim">The signer was asked to sign: “{sampleSays}”</p>
        )}
        {changed && !editing && (
          <p className="mt-3 flex items-center gap-2 text-[0.95rem] text-paper-dim">
            <span className="inline-block h-[3px] w-5 rounded-full bg-amber" aria-hidden="true" />
            <span>
              Your changes. They are marked for {shopName} too.{" "}
              <button type="button" onClick={() => onChange(machine)} className="-my-3 py-3 font-bold text-paper underline underline-offset-4">
                Undo
              </button>
            </span>
          </p>
        )}
      </section>
      <div className="z-10 -mx-5 mt-auto flex flex-col gap-3 bg-room px-5 pt-4 pb-[max(env(safe-area-inset-bottom),1.25rem)] [@media(min-height:640px)]:sticky [@media(min-height:640px)]:bottom-0">
        <div className="grid grid-cols-2 gap-3">
          {editing ? (
            <Button variant="ghost" className="px-3 whitespace-nowrap" onClick={() => setEditing(false)} disabled={empty}>
              <IconCheck /> Done
            </Button>
          ) : (
            <Button variant="ghost" className="px-3 whitespace-nowrap" onClick={() => setEditing(true)}>
              <IconEdit /> Edit
            </Button>
          )}
          <Button variant="ghost" className="px-3 whitespace-nowrap" onClick={onAgain}>
            <IconAgain /> Sign again
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="ghost" onClick={() => onNext(false)} disabled={empty} className="min-h-16 px-3 whitespace-nowrap">
            I&apos;m not sure
          </Button>
          <Button onClick={() => onNext(true)} disabled={empty} className="min-h-16 px-3 whitespace-nowrap">
            Looks right <IconSend />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Points at the words that change a message when they are wrong, and at a question that came back as a statement. */
function CheckFirst({ english, onChange }: { english: string; onChange: (s: string) => void }) {
  const { words, statement } = look(english);
  if (!statement && words.length === 0) return null;
  return (
    <div className="mt-4 flex flex-col gap-3">
      {statement && (
        <button
          type="button"
          onClick={() => onChange(asQuestion(english))}
          className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-amber px-4 py-2 text-left hover:bg-wall"
        >
          <span className="text-[1.75rem] leading-none font-extrabold text-amber" aria-hidden="true">?</span>
          <span>
            <span className="block text-[1.0625rem] font-bold">Was it a question?</span>
            <span className="block text-[0.95rem] text-paper-dim">{lastSentence(asQuestion(english))}</span>
          </span>
        </button>
      )}
      {words.length > 0 && (
        <div className="rounded-2xl bg-wall px-4 py-3">
          <h2 className="text-[0.95rem] text-paper-dim">Check these first</h2>
          <ul className="mt-2 flex flex-wrap gap-2 text-[1.0625rem] font-bold">
            {words.map((w) => (
              <li key={w} className="rounded-full border-2 border-paper-quiet px-3 py-1">{w}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ---------- Details: what goes, and where the reply comes back ---------- */

function Details({
  checked,
  shopName,
  machine,
  english,
  draftId,
  emailOn,
  onBack,
  onSent,
}: {
  checked: boolean;
  shopName: string;
  emailOn: boolean;
  machine: string;
  english: string;
  draftId: string;
  onBack: () => void;
  onSent: (s: SentMessage) => void;
}) {
  // Text only is the private default. A signer who isn't sure chooses for themselves, with the video offered first.
  const [share, setShare] = useState<boolean | null>(checked ? false : null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (share === null) return;
    setBusy(true);
    setError(null);
    try {
      onSent(await sendMessage({ draftId, english, shareClip: share, checked, customerEmail: emailOn ? email : null, customerName: name.trim() || null }));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const options = [
    {
      value: false,
      icon: <IconText size={28} />,
      title: "Text only",
      note: "Your video stays with you. It is deleted within a day.",
    },
    {
      value: true,
      icon: <IconTextVideo size={28} />,
      title: "Text and video",
      note: checked
        ? `${shopName} gets a private link to your video for 30 days.`
        : `An interpreter can check your signing. ${shopName} gets a private link for 30 days.`,
    },
  ];
  if (!checked) options.reverse();

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col px-5" noValidate>
      <button type="button" onClick={onBack} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-1 text-paper-dim hover:text-paper">
        <IconAgain size={18} className="-scale-x-100" /> Back to your English
      </button>
      <div className="mt-2 rounded-[1.25rem] bg-wall px-4 py-3">
        <Caption machine={machine} english={english} size="md" />
      </div>
      {!checked && (
        <div className="mt-4">
          <h1 className="text-[1.375rem] leading-tight font-extrabold text-balance">You can send it without checking.</h1>
          <p className="mt-1.5 text-[1.0625rem] text-paper-dim">{shopName} will be told to ask you before they act on it.</p>
        </div>
      )}

      <div role="radiogroup" aria-labelledby="share-label" className="mt-6">
        <h2 id="share-label" className="text-[1.375rem] leading-tight font-extrabold text-balance">What should {shopName} get?</h2>
        <div className="mt-3 grid gap-3">
          {options.map((o) => {
            const on = share === o.value;
            return (
              <label
                key={o.title}
                className={`flex min-h-20 cursor-pointer items-start gap-3.5 rounded-[1.25rem] border-2 px-4 py-3.5 transition-colors ${on ? "border-amber bg-wall" : "border-wall-lit hover:bg-wall/50"}`}
              >
                <input
                  type="radio"
                  name="share"
                  className="sr-only"
                  checked={on}
                  onChange={() => setShare(o.value)}
                />
                <span className={`mt-0.5 ${on ? "text-amber" : "text-paper-dim"}`}>{o.icon}</span>
                <span className="flex-1">
                  <span className="block text-[1.125rem] font-bold">{o.title}</span>
                  <span className="block text-[0.95rem] text-paper-dim">{o.note}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={`mt-1 grid size-6 shrink-0 place-items-center rounded-full border-2 ${on ? "border-amber bg-amber text-room" : "border-paper-quiet"}`}
                >
                  {on && <IconCheck size={16} strokeWidth={3} />}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid gap-4">
        {emailOn && (
          <Field label="Your email" hint={`${shopName} replies here.`}>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputRoom}
              placeholder="you@example.com"
            />
          </Field>
        )}
        <Field label="Your name (optional)">
          <input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputRoom} maxLength={80} />
        </Field>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-room-deep px-4 py-3 text-[1rem] font-bold text-coral">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 z-10 -mx-5 mt-auto bg-room px-5 pt-4 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
        <Button type="submit" disabled={busy || share === null || (emailOn && !email.includes("@"))} className="min-h-16 w-full text-[1.1875rem]">
          {busy ? "Sending…" : <>Send to {shopName} <IconSend /></>}
        </Button>
      </div>
    </form>
  );
}

/* ---------- Sent ---------- */

function Sent({ demo, shopName, sent, machine, english }: { demo: boolean; shopName: string; sent: SentMessage; machine: string; english: string }) {
  const path = new URL(sent.messageUrl).pathname + new URL(sent.messageUrl).hash;
  const [copied, setCopied] = useState<"idle" | "yes" | "no">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  };
  return (
    <div className="flex flex-1 flex-col px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
      <div className="animate-settle">
        <span className="grid size-16 place-items-center rounded-full bg-amber text-room">
          <IconCheck size={34} strokeWidth={2.6} />
        </span>
        <h1 className="mt-5 text-[2rem] leading-tight font-extrabold tracking-[-0.015em]">Sent to {shopName}.</h1>
        <p className="mt-2 text-[1.0625rem] text-paper-dim">Their reply comes to your message page.</p>
        <div className="mt-6 rounded-[1.25rem] bg-wall px-4 py-3">
          <Caption machine={machine} english={english} size="md" />
        </div>
        <p className="mt-6 text-[1rem] text-paper-dim">
          You can read the reply there, watch it in ASL, or delete your message. Keep the link so you can come back.
        </p>
        <button
          type="button"
          onClick={copy}
          className="mt-1 inline-flex min-h-11 items-center gap-2 text-[1.0625rem] font-bold text-paper underline decoration-paper/50 underline-offset-4 hover:decoration-paper"
        >
          {copied === "yes" ? <IconCheck size={22} /> : <IconLink size={22} />}
          <span aria-live="polite">{copied === "yes" ? "Link copied" : "Copy the link"}</span>
        </button>
        {copied === "no" && (
          <p role="alert" className="text-[0.95rem] text-paper-dim">
            Your browser did not allow copying. Open your message page and save it from there.
          </p>
        )}
      </div>
      <div className="mt-auto flex flex-col gap-3 pt-6">
        <ButtonLink href={path} className="min-h-16 text-[1.1875rem]">
          Open your message page
        </ButtonLink>
        {demo && (
          <ButtonLink href="/inbox" variant="ghost">
            Now answer it: open the inbox
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
