// Shared controls in the room's vocabulary: pill buttons, a top bar, a field.
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { MarkHands } from "./icons";

const base =
  "inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full px-6 text-[1.0625rem] font-bold transition-[background-color,color,box-shadow,transform] duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55";

const variants = {
  primary:
    "bg-amber text-room shadow-[0_10px_24px_-12px_rgb(5_20_24/0.8)] hover:bg-amber-lit disabled:hover:bg-amber",
  ghost: "border-2 border-paper/85 text-paper hover:bg-paper/10",
  desk: "bg-ink text-paper hover:bg-wall shadow-[0_8px_20px_-12px_rgb(22_64_74/0.7)]",
  deskGhost: "border-2 border-ink/80 text-ink hover:bg-ink/5",
  danger: "border-2 border-coral text-coral hover:bg-coral/10",
};

export type Variant = keyof typeof variants;

export function Button({
  variant = "primary",
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`${base} ${variants[variant]} ${className}`} {...rest} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${base} ${variants[variant]} ${className}`} {...rest} />;
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-2 text-[1.125rem] font-extrabold tracking-[-0.01em] whitespace-nowrap ${className}`}>
      <MarkHands size={26} className="text-amber" />
      Ask in ASL
    </span>
  );
}

export function TopBar({ right, left }: { right?: ReactNode; left?: ReactNode }) {
  return (
    <header className="flex min-h-16 items-center justify-between gap-4 px-5 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3">
      {left ?? <Wordmark />}
      <div className="min-w-0 text-right text-[0.95rem] text-paper-dim">{right}</div>
    </header>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  tone = "room",
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  tone?: "room" | "desk";
}) {
  const quiet = tone === "room" ? "text-paper-dim" : "text-ink-soft";
  const bad = tone === "room" ? "text-coral" : "text-alert";
  return (
    <label className="block">
      <span className="block text-[1rem] font-bold">{label}</span>
      {hint && <span className={`mt-0.5 block text-[0.9rem] ${quiet}`}>{hint}</span>}
      <span className="mt-2 block">{children}</span>
      {error && (
        <span role="alert" className={`mt-2 block text-[0.95rem] font-bold ${bad}`}>
          {error}
        </span>
      )}
    </label>
  );
}

export const inputRoom =
  "w-full min-h-14 rounded-2xl border-2 border-wall-lit bg-room-deep px-4 py-3 text-[1.0625rem] text-paper placeholder:text-paper-quiet focus:border-amber focus:outline-none";

export const inputDesk =
  "w-full min-h-12 rounded-xl border-2 border-rule bg-sheet px-4 py-3 text-[1.0625rem] text-ink placeholder:text-struck focus:border-ink focus:outline-none";
