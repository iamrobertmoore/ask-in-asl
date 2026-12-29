import type { Metadata } from "next";
import Link from "next/link";
import { MarkHands } from "@/components/icons";
import { ContactForm } from "../shop/contact-form";

export const metadata: Metadata = { title: "Quillwood Pharmacy: contact (demo)" };

const HOURS = [
  ["Monday to Friday", "8 to 7"],
  ["Saturday", "9 to 4"],
  ["Sunday", "Closed"],
] as const;

// A made-up pharmacy's contact page. Everything here is the pharmacy's own site except the Ask in ASL button.
export default function PharmacyContact() {
  return (
    <div className="on-desk min-h-dvh bg-ward text-navy">
      <p className="bg-room px-5 py-2.5 text-center text-[0.95rem] text-paper">
        Demo. Quillwood Pharmacy is made up, so please don&apos;t send real health questions. In an emergency, contact 911.{" "}
        <Link href="/" className="font-bold text-amber underline">
          About Ask in ASL
        </Link>
      </p>

      <header className="border-b-4 border-leaf bg-ward-sheet">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5">
          <span className="text-[1.5rem] leading-none font-extrabold tracking-[-0.02em]">
            Quillwood <span className="font-medium text-leaf">Pharmacy</span>
          </span>
          <nav aria-label="Pharmacy" className="hidden gap-6 text-[1rem] sm:flex">
            <span className="text-navy-soft">Refills</span>
            <span className="text-navy-soft">Vaccines</span>
            <span className="font-bold underline decoration-2 underline-offset-[0.3em]">Contact</span>
          </nav>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-10 px-5 pt-10 pb-16 md:grid-cols-[1.05fr_1fr] md:gap-14">
        <section>
          <h1 className="text-[2.5rem] leading-[1.08] font-extrabold tracking-[-0.025em] text-balance">Ask a pharmacist</h1>
          <p className="mt-4 max-w-[36ch] text-[1.125rem] leading-relaxed text-navy-soft">
            Not sure about a medicine, a dose or a refill? Ask us before you take it.
          </p>

          <div className="mt-8 rounded-[1.75rem] bg-room p-6 text-paper shadow-panel">
            <p className="text-[1.125rem] font-bold">Prefer to sign your question?</p>
            <p className="mt-1 text-[1rem] text-paper-dim">Record it in ASL. You check the English before it is sent.</p>
            <Link
              href="/ask?shop=pharmacy"
              className="mt-5 inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-full bg-amber px-6 text-[1.25rem] font-extrabold text-room shadow-button transition-colors hover:bg-amber-lit focus-visible:outline-paper"
            >
              <MarkHands size={30} />
              Ask in ASL
            </Link>
          </div>

          <h2 className="mt-9 text-[1.125rem] font-bold">Opening hours</h2>
          <dl className="mt-2 grid max-w-[22rem] grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-[1rem] text-navy-soft">
            {HOURS.map(([day, hours]) => (
              <div key={day} className="contents">
                <dt>{day}</dt>
                <dd className="text-right text-navy">{hours}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="write" className="self-start rounded-md border border-ward-rule bg-ward-sheet p-6">
          <h2 id="write" className="text-[1.375rem] font-extrabold tracking-[-0.01em]">
            Or write to us
          </h2>
          <ContactForm look="pharmacy" />
        </section>
      </main>
    </div>
  );
}
