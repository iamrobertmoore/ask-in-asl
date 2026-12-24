import type { Metadata } from "next";
import Link from "next/link";
import { MarkHands } from "@/components/icons";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = { title: "Juniper & Thread: contact (demo shop)" };

// A made-up small shop's contact page. Everything here is the shop's own site except the Ask in ASL button.
export default function ShopContact() {
  return (
    <div className="on-desk min-h-dvh bg-oat text-wool">
      <p className="bg-room px-5 py-2.5 text-center text-[0.95rem] text-paper">
        Demo shop. Juniper &amp; Thread is made up for this demo.{" "}
        <Link href="/" className="font-bold text-amber underline">
          About Ask in ASL
        </Link>
      </p>

      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5">
        <span className="font-shop text-[1.75rem] leading-none tracking-[-0.01em]">Juniper &amp; Thread</span>
        <nav aria-label="Shop" className="hidden gap-6 text-[1rem] sm:flex">
          <span className="text-wool-soft">Sweaters</span>
          <span className="text-wool-soft">Blankets</span>
          <span className="text-wool-soft">About</span>
          <span className="font-bold underline decoration-2 underline-offset-[0.3em]">Contact</span>
        </nav>
      </header>

      <KnitBand />

      <main className="mx-auto grid max-w-5xl gap-10 px-5 pt-10 pb-16 md:grid-cols-[1fr_1.1fr] md:gap-14">
        <section>
          <h1 className="font-shop text-[2.5rem] leading-[1.1] tracking-[-0.015em] text-balance">
            Questions about an order?
          </h1>
          <p className="mt-4 max-w-[34ch] text-[1.125rem] leading-relaxed text-wool-soft">
            We are two people in Asheville knitting in small batches. We answer every message within a day.
          </p>

          <div className="mt-8 rounded-[1.75rem] bg-room p-6 text-paper shadow-panel">
            <p className="text-[1.125rem] font-bold">Prefer to sign your question?</p>
            <p className="mt-1 text-[1rem] text-paper-dim">Record it in ASL. You check the English before it is sent.</p>
            <Link
              href="/ask?shop=demo"
              className="mt-5 inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-full bg-amber px-6 text-[1.25rem] font-extrabold text-room shadow-button transition-colors hover:bg-amber-lit focus-visible:outline-paper"
            >
              <MarkHands size={30} />
              Ask in ASL
            </Link>
          </div>

          <dl className="mt-8 grid gap-1 text-[1rem] text-wool-soft">
            <dt className="sr-only">Hours</dt>
            <dd>Monday to Friday, 9 to 5 Eastern</dd>
          </dl>
        </section>

        <section aria-labelledby="write" className="rounded-[1.25rem] bg-oat-sheet p-6 shadow-sheet">
          <h2 id="write" className="font-shop text-[1.5rem]">
            Or write to us
          </h2>
          <ContactForm />
        </section>
      </main>
    </div>
  );
}

/** The shop's own trim: a knit stitch row, drawn as a pattern. */
function KnitBand() {
  return (
    <svg className="block h-7 w-full text-stitch" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="knit" width="22" height="28" patternUnits="userSpaceOnUse">
          <path d="M2 4 11 14 20 4M2 16l9 10 9-10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </pattern>
      </defs>
      <rect width="100%" height="28" fill="url(#knit)" />
    </svg>
  );
}
