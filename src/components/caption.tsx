// The English under the hands. Words the signer changed carry amber; the machine's words they replaced stay readable, struck.
import { wordDiff, type Piece } from "@/lib/diff";

export function Caption({
  machine,
  english,
  tone = "room",
  size = "lg",
  className = "",
}: {
  machine: string;
  english: string;
  tone?: "room" | "desk";
  size?: "lg" | "md";
  className?: string;
}) {
  const pieces = wordDiff(machine, english);
  const sizes = size === "lg" ? "text-[1.625rem] leading-[1.32]" : "text-[1.25rem] leading-[1.4]";
  return (
    <p className={`font-bold text-pretty ${sizes} ${className}`}>
      {pieces.map((p, i) => (
        <Word key={i} piece={p} tone={tone} last={i === pieces.length - 1} />
      ))}
    </p>
  );
}

function Word({ piece, tone, last }: { piece: Piece; tone: "room" | "desk"; last: boolean }) {
  const gap = last ? "" : " ";
  if (piece.kind === "same") return <>{piece.text + gap}</>;
  if (piece.kind === "added") {
    return (
      <>
        <ins
          className={`no-underline decoration-amber ${tone === "room" ? "text-amber" : "text-ink"} border-b-[3px] border-amber`}
        >
          <span className="sr-only">changed to: </span>
          {piece.text}
        </ins>
        {gap}
      </>
    );
  }
  return (
    <>
      <del
        className={`font-normal decoration-2 ${tone === "room" ? "text-paper-quiet decoration-paper-quiet/80" : "text-struck decoration-struck/70"}`}
      >
        <span className="sr-only">machine read: </span>
        {piece.text}
      </del>
      {gap}
    </>
  );
}

/** One line for the shop and the signer: did the signer check the machine's English, and did they change it? */
export function EditNote({ edited, checked, tone = "room" }: { edited: boolean; checked: boolean; tone?: "room" | "desk" }) {
  const quiet = tone === "room" ? "text-paper-dim" : "text-ink-soft";
  if (!checked && !edited) return <p className={`text-[0.95rem] ${quiet}`}>Not checked by the signer.</p>;
  if (!edited) return <p className={`text-[0.95rem] ${quiet}`}>Approved by the signer as translated.</p>;
  return (
    <p className={`flex items-center gap-2 text-[0.95rem] ${quiet}`}>
      <span className="inline-block h-[3px] w-5 rounded-full bg-amber" aria-hidden="true" />
      {checked ? "Corrected by the signer before sending." : "Changed by the signer, who still wasn't sure."}
    </p>
  );
}
