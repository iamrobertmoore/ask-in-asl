"use client";
// English signed back by Sign-Speak's avatar: a hook that polls until the video is ready, and the frame that shows it.
import { useEffect, useRef, useState } from "react";

export type Signed =
  | { status: "idle" }
  | { status: "working" }
  | { status: "ready"; videoUrl: string; text?: string }
  | { status: "failed"; error: string };

const POLL_MS = 2500;
/** The avatar signs fast. It starts slowed down, and the viewer can switch. */
const SLOW = 0.6;

/** Polls a signed-video status route while `active`. `nonce` restarts polling after a new request. */
export function useSigned(statusUrl: string, active: boolean, nonce = 0): Signed {
  const [state, setState] = useState<Signed>({ status: "idle" });

  useEffect(() => {
    if (!active) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const res = await fetch(statusUrl, { cache: "no-store" }).catch(() => null);
      if (stop) return;
      const body = (await res?.json().catch(() => ({}))) as { status?: string; videoUrl?: string; text?: string; error?: string };
      if (!res?.ok) {
        setState({ status: "failed", error: body.error ?? "The signed version could not be loaded." });
      } else if (body.status === "ready" && body.videoUrl) {
        setState({ status: "ready", videoUrl: body.videoUrl, text: body.text });
      } else if (body.status === "failed") {
        setState({ status: "failed", error: "The avatar could not sign this one. The written English is still right here." });
      } else if (body.status === "none") {
        setState({ status: "idle" });
      } else {
        setState({ status: "working" });
        timer = setTimeout(tick, POLL_MS);
      }
    };
    timer = setTimeout(tick, 0);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [statusUrl, active, nonce]);

  return active ? state : { status: "idle" };
}

/** The avatar's video, or the wall it will appear on while it is being made. */
export function SignedFrame({
  state,
  label,
  className = "",
  compact = false,
}: {
  state: Signed;
  label: string;
  className?: string;
  compact?: boolean;
}) {
  const [slow, setSlow] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  // A new source resets the rate, so set it when the clip loads as well as on a tap.
  const pace = () => {
    if (video.current) video.current.playbackRate = slow ? SLOW : 1;
  };
  useEffect(pace, [slow]);

  return (
    <figure className={className}>
      <div className="overflow-hidden rounded-[1.25rem] bg-wall-lit">
        {state.status === "ready" ? (
          <video
            key={state.videoUrl}
            ref={video}
            onLoadedMetadata={pace}
            onPlay={pace}
            src={state.videoUrl}
            autoPlay
            muted
            loop
            playsInline
            controls={!compact}
            className="aspect-[4/3] w-full bg-wall-lit object-cover object-top"
            aria-label={label}
          />
        ) : (
          <div
            className={`grid aspect-[4/3] w-full place-items-center px-3 text-center ${state.status === "working" ? "animate-breathe" : ""}`}
            role="status"
          >
            <p className={`${compact ? "text-[0.95rem]" : "text-[1.0625rem]"} font-bold text-paper`}>
              {state.status === "failed" ? (compact ? "Could not sign it." : state.error) : "Signing it…"}
            </p>
          </div>
        )}
      </div>
      {/* Below the video, never over it: the face and hands carry the meaning. */}
      {compact && <figcaption className="mt-1.5 text-center text-[0.95rem] font-bold text-paper">{label}</figcaption>}
      {state.status === "ready" && (
        <button
          type="button"
          onClick={() => setSlow((v) => !v)}
          className="mx-auto mt-1 flex min-h-11 items-center px-2 text-[0.95rem] text-paper-dim underline underline-offset-4 hover:text-paper"
        >
          {slow ? "Play at full speed" : "Slow it down"}
        </button>
      )}
    </figure>
  );
}
