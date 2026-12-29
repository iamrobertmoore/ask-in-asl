import Link from "next/link";
import { IconAgain, IconClose, IconEdit, IconSend } from "@/components/icons";
import { ButtonLink, Wordmark } from "@/components/ui";

// The landing page: what it is in ten seconds, one question there and back, one button.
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
              Sign your question. <br />Get an answer.
            </h1>
            <p className="mt-6 max-w-[42ch] text-[1.1875rem] leading-relaxed text-paper-dim">
              Contact forms ask for written English. This button lets a Deaf customer ask in ASL and get the answer in
              writing or in ASL.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink id="try" href="/shop" className="min-h-16 px-8 text-[1.1875rem]">
                Try it as a customer <IconSend />
              </ButtonLink>
            </div>
            <p className="mt-4 text-[0.95rem] text-paper-dim">Works on your phone. Don&apos;t sign? Use the sample clip. There&apos;s a{" "}
              <Link href="/pharmacy" className="text-paper underline underline-offset-4">demo pharmacy</Link> too.</p>
            <p className="mt-8 max-w-[46ch] border-t-2 border-wall pt-5 text-[1rem] leading-relaxed text-paper-dim">
              In a{" "}
              <a href="https://doi.org/10.1145/3415196" className="font-bold text-paper underline underline-offset-4">
                2020 study of 60 Deaf signers
              </a>
              , 69% said they prefer some form of signing in general, and 18% prefer English.
            </p>
          </div>

          <Phone />
        </section>

        <section className="bg-room-deep">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-[0.85fr_1.15fr] md:gap-14 md:px-8">
            <div>
              <h2 className="max-w-[18ch] text-[2.25rem] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance">
                One question, there and back.
              </h2>
              <p className="mt-5 max-w-[46ch] text-[1.0625rem] leading-relaxed text-paper-dim">
                You see the English before anyone else does. Change a word, sign again, or send it.
              </p>
              <p className="mt-4 max-w-[46ch] text-[1.0625rem] leading-relaxed text-paper-dim">
                The shop answers in plain English, on your own page. Read it, or watch it in ASL.
              </p>
            </div>
            <ol className="space-y-7">
              <Turn who="You sign, and Sign-Speak's IRIS 5 writes">
                When I sent in my form, I wrote the wrong address. Can I change the address before it&apos;s sent?
              </Turn>
              <Turn who="You change one word, and send">
                When I sent in my <Changed>order</Changed>, I wrote the wrong address. Can I change the address before it&apos;s
                sent?
              </Turn>
              <Turn who="The shop answers">
                Yes! It hasn&apos;t shipped yet. Send us the right address today and we will change it.
              </Turn>
            </ol>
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
                <Point>The AI can misread signing. Not sure the English is right? Send it anyway, and the shop is told to ask you before they act on it.</Point>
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
                <Point>Each message says whether the customer checked the English, corrected it or wasn&apos;t sure.</Point>
                <Point>It isn&apos;t only for shops: clinics, landlords and schools can use the same button.</Point>
              </ul>
              <ButtonLink href="/add" variant="ghost" className="mt-7">
                Make your button
              </ButtonLink>
            </div>
          </div>
        </section>

        <section className="bg-room-deep">
          <figure className="mx-auto max-w-6xl px-5 py-20 md:px-8">
            <blockquote className="max-w-[26ch] text-[1.75rem] leading-[1.2] font-extrabold tracking-[-0.015em] text-balance md:text-[2.25rem]">
              &ldquo;If this were improved, I would definitely use. 100%. This is exactly the kind of thing that I need.&rdquo;
            </blockquote>
            <figcaption className="mt-6 max-w-[58ch] text-[1.0625rem] leading-relaxed text-paper-dim">
              <span className="font-bold text-paper">Ratheesh Chelakkattu, Deaf teacher,</span> who was paid to try an earlier version
              on 27 December. Since then the avatar signs only when asked, and slower. A person signs the instructions. And
              &ldquo;I&apos;m not sure&rdquo; is there for anyone who can&apos;t check the English.
            </figcaption>
          </figure>
        </section>

        <section>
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
              Try both sides: ask as the customer, then answer as the shop.
            </p>
            <ButtonLink href="/shop" className="min-h-16 px-8 text-[1.1875rem]">
              Try it as a customer <IconSend />
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-5 py-8 text-[0.95rem] text-paper-dim md:px-8">
        <span>Built for the IRIS 5 hackathon with Sign-Speak&apos;s API. A demo, so not for emergencies.</span>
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

function Turn({ who, children }: { who: string; children: React.ReactNode }) {
  return (
    <li>
      <p className="text-[0.95rem] text-paper-dim">{who}</p>
      <p className="mt-1.5 text-[1.375rem] leading-snug font-bold text-pretty">{children}</p>
    </li>
  );
}

/** A word the signer changed, marked the way the app marks it. */
function Changed({ children }: { children: React.ReactNode }) {
  return <ins className="border-b-[3px] border-amber text-amber no-underline">{children}</ins>;
}

/** The review screen, drawn at phone scale from the real components, with an example message. */
function Phone() {
  return (
    <figure className="mx-auto w-full max-w-[22rem]">
      <div className="rounded-[2.5rem] border-[10px] border-room-deep bg-room p-4 shadow-phone">
        <div className="flex items-center justify-between gap-2 px-1 pb-3 text-[0.8rem] text-paper-dim">
          <span className="font-extrabold text-paper">Ask in ASL</span>
          <span className="flex items-center gap-1.5">
            To Juniper &amp; Thread <IconClose size={14} />
          </span>
        </div>
        <video
          src="/demo/sample-address-signer.mp4"
          poster="/demo/sample-address-signer.jpg"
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
          When I sent in my <Changed>order</Changed>, I wrote the wrong address. Can I change the address before it&apos;s sent?
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-[0.85rem] font-bold">
          <span className="flex min-h-10 items-center justify-center gap-1.5 rounded-full border-2 border-paper/85">
            <IconEdit size={16} /> Edit
          </span>
          <span className="flex min-h-10 items-center justify-center gap-1.5 rounded-full border-2 border-paper/85">
            <IconAgain size={16} /> Sign again
          </span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-[1rem]">
          <span className="flex min-h-12 items-center justify-center rounded-full border-2 border-paper/85 font-bold">I&apos;m not sure</span>
          <span className="flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-amber font-extrabold text-room">
            Looks right <IconSend size={18} />
          </span>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[1rem] leading-snug text-paper">
        Change any word, or say you&apos;re not sure. Clip signed by an ASL interpreter.
      </figcaption>
    </figure>
  );
}
