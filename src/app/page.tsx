import Link from "next/link";
import { Caption } from "@/components/caption";
import { IconAgain, IconClose, IconEdit, IconSend } from "@/components/icons";
import { ButtonLink, Wordmark } from "@/components/ui";

// The landing page: what it is in ten seconds, the one fact that explains the design, one button.
export default function Home() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
        <Wordmark />
        <Link href="/inbox" className="min-h-11 content-center rounded-full px-3 text-[1rem] font-bold text-paper-dim hover:text-paper">
          Shop inbox
        </Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-6 pb-20 md:grid-cols-[1.1fr_0.9fr] md:px-8 md:pt-14">
          <div>
            <h1 className="max-w-[14ch] text-[clamp(2.5rem,6.4vw,4.5rem)] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance">
              Sign your question. Check the English. Send.
            </h1>
            <p className="mt-6 max-w-[42ch] text-[1.1875rem] leading-relaxed text-paper-dim">
              A button for any shop&apos;s contact page. Deaf customers ask in ASL, see the English before it goes, and
              get the answer in writing or in ASL. The shop just reads and replies.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink id="try" href="/shop" className="min-h-16 px-8 text-[1.1875rem]">
                Try it as a customer <IconSend />
              </ButtonLink>
            </div>
            <p className="mt-4 text-[0.95rem] text-paper-dim">Works on your phone. About a minute.</p>
          </div>

          <Phone />
        </section>

        <section className="bg-room-deep">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-[0.9fr_1.1fr] md:px-8">
            <div>
              <h2 className="max-w-[18ch] text-[2.25rem] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance">
                Why the signer checks the English first
              </h2>
              <p className="mt-5 max-w-[46ch] text-[1.0625rem] leading-relaxed text-paper-dim">
                Our first test, on 19 December, used a five-second clip of Sign-Speak&apos;s own signing avatar. The
                English came back with high confidence, one wrong phrase and one missing word. Sent straight to a shop,
                it would have asked the wrong thing. Here the signer sees it, fixes it or signs again, and the shop sees
                what was corrected.
              </p>
            </div>
            <figure className="self-center rounded-[1.75rem] bg-wall p-6 md:p-8">
              <figcaption className="text-[0.95rem] text-paper-dim">What the clip signed, as the signer would fix it</figcaption>
              <Caption
                machine="Do you live in New York? I ordered a jacket last week."
                english="Do you ship to New York? I ordered a blue jacket last week."
                className="mt-3 md:text-[2rem]"
              />
              <p className="mt-4 text-[0.95rem] text-paper-dim">
                Struck: what the translation said. Amber: the signer&apos;s fix.
              </p>
            </figure>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20 md:px-8">
          <div className="grid gap-12 md:grid-cols-2">
            <div>
              <h2 className="text-[1.75rem] font-extrabold tracking-[-0.015em]">For the customer</h2>
              <ul className="mt-5 space-y-4 text-[1.0625rem] leading-relaxed">
                <Point>Record on your phone or upload a clip. Video only, no sound.</Point>
                <Point>Approve the English, edit it, or sign again. Nothing goes until you say so.</Point>
                <Point>Not sure the English says what you meant? Sign-Speak&apos;s avatar can sign it back to you.</Point>
                <Point>Send text only, or text and video. Your choice, every time.</Point>
                <Point>Your own page shows the reply in writing, signed by the avatar if you want, and deletes the message when you ask.</Point>
              </ul>
            </div>
            <div>
              <h2 className="text-[1.75rem] font-extrabold tracking-[-0.015em]">For the shop</h2>
              <ul className="mt-5 space-y-4 text-[1.0625rem] leading-relaxed">
                <Point>Add one button. Questions arrive in English, in one inbox.</Point>
                <Point>Reply in writing. The customer reads it, or watches it in ASL.</Point>
                <Point>Each message says whether the signer corrected the translation.</Point>
                <Point>Using n8n? An open-source node sends signed questions into your own tools.</Point>
              </ul>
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
              Try both sides: ask as a customer, then answer as the shop.
            </p>
            <ButtonLink href="/shop" className="min-h-16 px-8 text-[1.1875rem]">
              Try it as a customer <IconSend />
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-5 py-8 text-[0.95rem] text-paper-dim md:px-8">
        <span>Built for the IRIS 5 hackathon with Sign-Speak&apos;s API.</span>
        <span>Juniper &amp; Thread is a made-up demo shop.</span>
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

/** The review screen, drawn at phone scale from the real components, with an example message. */
function Phone() {
  return (
    <figure className="mx-auto w-full max-w-[22rem]">
      <div className="rounded-[2.5rem] border-[10px] border-room-deep bg-room p-4 shadow-[0_40px_80px_-40px_rgb(3_14_17/0.95)]">
        <div className="flex items-center justify-between gap-2 px-1 pb-3 text-[0.8rem] text-paper-dim">
          <span className="font-extrabold text-paper">Ask in ASL</span>
          <span className="flex items-center gap-1.5">
            To Juniper &amp; Thread <IconClose size={14} />
          </span>
        </div>
        <video
          src="/demo/avatar-ship-to-new-york.mp4"
          poster="/demo/avatar-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label="A signer asking the question in ASL"
          className="block aspect-[4/3] w-full rounded-[1.25rem] bg-paper object-cover"
        />
        <p className="mt-4 px-1 text-[0.85rem] text-paper-dim">Is this what you signed?</p>
        <Caption
          machine="Hi, do you live in New York? I ordered a jacket last week and it has not arrived."
          english="Hi, do you ship to New York? I ordered a blue jacket last week and it has not arrived."
          size="md"
          className="mt-1 px-1 text-[1.15rem]!"
        />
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
      <figcaption className="mt-3 text-center text-[0.875rem] text-paper-dim">
        Example message. The signer&apos;s fixes are in amber. Video: Sign-Speak&apos;s generated avatar, until a Deaf
        signer&apos;s footage is ready.
      </figcaption>
    </figure>
  );
}
