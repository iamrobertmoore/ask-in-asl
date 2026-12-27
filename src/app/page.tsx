import Link from "next/link";
import { IconAgain, IconClose, IconEdit, IconSend } from "@/components/icons";
import { ButtonLink, Wordmark } from "@/components/ui";

// The landing page: what it is in ten seconds, the one fact that explains the design, one button.
export default function Home() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
        <Wordmark />
        <Link href="/add" className="min-h-11 content-center rounded-full px-3 text-[1rem] font-bold text-paper-dim hover:text-paper">
          Add it to your site
        </Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-6 pb-20 md:grid-cols-[1.1fr_0.9fr] md:px-8 md:pt-14">
          <div>
            <h1 className="max-w-[14ch] text-[clamp(2.5rem,6.4vw,4.5rem)] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance">
              Sign your question. Check the English. Send.
            </h1>
            <p className="mt-6 max-w-[42ch] text-[1.1875rem] leading-relaxed text-paper-dim">
              Contact forms ask for written English. This button lets a Deaf customer ask in ASL, check the English before
              it goes, and get the answer in writing or in ASL.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink id="try" href="/pharmacy" className="min-h-16 px-8 text-[1.1875rem]">
                Try it as a customer <IconSend />
              </ButtonLink>
            </div>
            <p className="mt-4 text-[0.95rem] text-paper-dim">Works on your phone. Don&apos;t sign? Use the sample clip. There&apos;s a{" "}
              <Link href="/shop" className="text-paper underline underline-offset-4">demo shop</Link> too.</p>
            <p className="mt-8 max-w-[46ch] border-t-2 border-wall pt-5 text-[1rem] leading-relaxed text-paper-dim">
              In a{" "}
              <a href="https://doi.org/10.1145/3415196" className="font-bold text-paper underline underline-offset-4">
                2020 study of 60 Deaf signers
              </a>
              , 69% preferred some form of signing and 18% preferred English.
            </p>
          </div>

          <Phone />
        </section>

        <section className="bg-room-deep">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-[0.85fr_1.15fr] md:gap-14 md:px-8">
            <div>
              <h2 className="max-w-[18ch] text-[2.25rem] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance">
                24 messages signed. 10 changed meaning.
              </h2>
              <p className="mt-5 max-w-[46ch] text-[1.0625rem] leading-relaxed text-paper-dim">
                On 24 December Sign-Speak&apos;s avatar signed 24 everyday messages, and its IRIS model read them back into
                English. 14 kept their meaning. Of the 10 that changed, 8 had a confidence of 95% or higher.
              </p>
              <p className="mt-4 max-w-[46ch] text-[1.0625rem] leading-relaxed text-paper-dim">
                The score doesn&apos;t show which ones changed, so nothing goes until the person who signed has checked it.
              </p>
            </div>
            <figure>
              <ul className="space-y-7">
                <Changed
                  to="To a school"
                  signed="Someone is bullying my son on the bus. Who should I talk to?"
                  back="Someone bullied my son on the bus."
                />
                <Changed
                  to="To a clinic"
                  signed="I need an ASL interpreter for my appointment on January 5."
                  back="I need an ASL interpreter for my appointment on July 5th."
                />
                <Changed
                  to="To a school"
                  signed="Will there be an interpreter at the parent meeting on Friday?"
                  back="Will there be an interpreter at the parent meeting on Monday?"
                />
              </ul>
              <figcaption className="mt-7 text-[0.95rem] text-paper-dim">
                Three of the 10, as they came back.
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20 md:px-8">
          <div className="grid gap-12 md:grid-cols-2">
            <div>
              <h2 className="text-[1.75rem] font-extrabold tracking-[-0.015em]">For the customer</h2>
              <ul className="mt-5 space-y-4 text-[1.0625rem] leading-relaxed">
                <Point>Record on your phone or upload a clip. Video only, no sound.</Point>
                <Point>Dates, numbers and &ldquo;not&rdquo; are pointed out, and so is a question that came back as a statement. One tap turns it back into a question.</Point>
                <Point>Approve the English, edit it, or sign again. Nothing goes until you say so.</Point>
                <Point>Want to compare in ASL? Tap, and Sign-Speak&apos;s avatar signs the English back, slowed down, next to your own video.</Point>
                <Point>Send text only, or text and video. Your choice, every time.</Point>
                <Point>Your own page shows the reply in writing, signed by the avatar if you want, and deletes the message when you ask.</Point>
              </ul>
            </div>
            <div>
              <h2 className="text-[1.75rem] font-extrabold tracking-[-0.015em]">For the shop, clinic or school</h2>
              <ul className="mt-5 space-y-4 text-[1.0625rem] leading-relaxed">
                <Point>Paste one line into your page. Questions arrive in English, in your own inbox.</Point>
                <Point>Reply in writing. The customer reads it, or watches it in ASL.</Point>
                <Point>Each message says whether the signer corrected the translation.</Point>
                <Point>It isn&apos;t only for shops: clinics, landlords and schools can use the same button.</Point>
              </ul>
              <ButtonLink href="/add" variant="ghost" className="mt-7">
                Make your button
              </ButtonLink>
            </div>
          </div>
        </section>

        <section className="border-t-2 border-wall">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
            <h2 className="text-[1.375rem] font-extrabold">What happens to the video</h2>
            <dl className="mt-5 grid gap-x-10 gap-y-5 text-[1rem] leading-relaxed sm:grid-cols-3">
              <div>
                <dt className="font-bold">Reading the signing</dt>
                <dd className="mt-1 text-paper-dim">
                  Sign-Speak&apos;s IRIS model reads it. Their terms let them keep videos they receive and use them to improve
                  their models.
                </dd>
              </div>
              <div>
                <dt className="font-bold">If you do not send</dt>
                <dd className="mt-1 text-paper-dim">Ask in ASL deletes the video within a day.</dd>
              </div>
              <div>
                <dt className="font-bold">If you share it</dt>
                <dd className="mt-1 text-paper-dim">The shop gets a private link for 30 days, or until you delete the message.</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="bg-wall">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14 md:px-8">
            <p className="max-w-[30ch] text-[1.75rem] leading-tight font-extrabold tracking-[-0.015em]">
              Try both sides: ask as the customer, then answer as the pharmacy.
            </p>
            <ButtonLink href="/pharmacy" className="min-h-16 px-8 text-[1.1875rem]">
              Try it as a customer <IconSend />
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-5 py-8 text-[0.95rem] text-paper-dim md:px-8">
        <span>Built for the IRIS 5 hackathon with Sign-Speak&apos;s API.</span>
        <span>Quillwood Pharmacy and Juniper &amp; Thread are made up for this demo.</span>
      </footer>
    </div>
  );
}

function Point({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-[0.6em] h-[3px] w-4 shrink-0 rounded-full bg-amber" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

function Changed({ to, signed, back }: { to: string; signed: string; back: string }) {
  return (
    <li>
      <p className="text-[0.95rem] text-paper-dim">{to}</p>
      <dl className="mt-1.5 grid gap-1.5">
        <div>
          <dt className="text-[0.95rem] text-paper-dim">Signed</dt>
          <dd className="text-[1.1875rem] leading-snug text-pretty">{signed}</dd>
        </div>
        <div>
          <dt className="text-[0.95rem] text-paper-dim">Came back as</dt>
          <dd className="text-[1.375rem] leading-snug font-bold text-pretty text-amber">{back}</dd>
        </div>
      </dl>
    </li>
  );
}

/** The review screen, drawn at phone scale from the real components, with an example message. */
function Phone() {
  return (
    <figure className="mx-auto w-full max-w-[22rem]">
      <div className="rounded-[2.5rem] border-[10px] border-room-deep bg-room p-4 shadow-phone">
        <div className="flex items-center justify-between gap-2 px-1 pb-3 text-[0.8rem] text-paper-dim">
          <span className="font-extrabold text-paper">Ask in ASL</span>
          <span className="flex items-center gap-1.5">
            To Quillwood Pharmacy <IconClose size={14} />
          </span>
        </div>
        <video
          src="/demo/sample-medicine-signer.mp4"
          poster="/demo/sample-medicine-signer.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label="A signer asking the question in ASL"
          className="block aspect-[3/4] max-h-[16rem] w-full rounded-[1.25rem] bg-room-deep object-contain"
        />
        <p className="mt-4 px-1 text-[0.85rem] text-paper-dim">Is this what you signed?</p>
        <p className="mt-1 px-1 text-[1.25rem] leading-[1.35] font-bold text-pretty">
          I&apos;m allergic to penicillin. This medicine is safe for me.
        </p>
        <p className="mt-3 flex items-center gap-3 rounded-xl border-2 border-amber px-3 py-1.5 text-[0.95rem] leading-snug font-bold">
          <span className="text-[1.4rem] leading-none text-amber" aria-hidden="true">?</span>
          <span>
            Was it a question?
            <span className="block text-[0.85rem] font-normal text-paper-dim">Is this medicine safe for me?</span>
          </span>
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-[0.85rem] font-bold">
          <span className="flex min-h-10 items-center justify-center gap-1.5 rounded-full border-2 border-paper/85">
            <IconEdit size={16} /> Edit
          </span>
          <span className="flex min-h-10 items-center justify-center gap-1.5 rounded-full border-2 border-paper/85">
            <IconAgain size={16} /> Sign again
          </span>
        </div>
        <span className="mt-2 flex min-h-12 items-center justify-center gap-2 rounded-full bg-amber text-[1rem] font-extrabold text-room">
          Looks right <IconSend size={18} />
        </span>
      </div>
      <figcaption className="mt-3 text-center text-[1rem] leading-snug text-paper">
        What was signed: &ldquo;I am allergic to penicillin. Is this medicine safe for me?&rdquo; The signer catches it here. Clip signed by an ASL interpreter.
      </figcaption>
    </figure>
  );
}
