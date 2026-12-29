import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/ui";
import { MakeButton } from "./make-button";

export const metadata: Metadata = {
  title: "Put it on your site",
  description: "Make an Ask in ASL button for a shop, a landlord or a school, and get a private inbox for the questions.",
};

export default function AddPage() {
  return (
    <div className="on-desk min-h-dvh bg-desk text-ink">
      <header className="bg-room text-paper">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" aria-label="Ask in ASL, home">
            <Wordmark />
          </Link>
          <Link href="/shop" className="min-h-11 content-center px-2 font-bold text-paper-dim hover:text-paper">
            Demo shop
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 pt-10 pb-16">
        <h1 className="max-w-[18ch] text-[clamp(2rem,5vw,3.25rem)] leading-[1.05] font-extrabold tracking-[-0.025em] text-balance">
          Put the button on your site.
        </h1>
        <p className="mt-4 max-w-[52ch] text-[1.125rem] leading-relaxed text-ink-soft">
          Name your shop, housing office or school. You get one line to paste and a private inbox where signed
          questions arrive in English.
        </p>
        <p className="mt-5 max-w-[60ch] rounded-2xl border-2 border-rule px-5 py-4 text-[1rem] leading-relaxed">
          <strong>This is a hackathon demo, for trying on a test page.</strong> Sign-Speak&apos;s terms ask for their
          written approval before real customers use a button like this, and they rule out health questions and
          emergencies.
        </p>
        <MakeButton />
      </main>
    </div>
  );
}
