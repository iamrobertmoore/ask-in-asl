!["Is this medicine safe for me?", signed in ASL, comes back in English as "This medicine is safe for me." The customer turns it back into a question with one tap, sends it, and it arrives in the pharmacy's inbox.](docs/demo.gif)

# Ask in ASL

**A button for any contact page. Sign your question in ASL, check the English, send it, and get the answer in writing or in ASL.**

[Try it on your phone](https://ask-in-asl.vercel.app) | [Make a button for your site](https://ask-in-asl.vercel.app/add) | [The read-back test](docs/read-back-test.md)

Contact forms ask for written English. In a [2020 study of 60 Deaf signers](https://doi.org/10.1145/3415196), 69% preferred some form of signing and 18% preferred English. Ask in ASL sits next to the form: a Deaf customer signs to their phone, Sign-Speak turns it into English, and nothing goes to the shop until the customer has checked it.

## Why the customer checks

On 24 December 2026 I had Sign-Speak's avatar sign 24 everyday messages and its IRIS model read them back into English. 14 kept their meaning and 10 changed. Of those 10, 8 had a confidence of 95% or higher, so a score can't do the checking.

| Signed | Came back as | Confidence |
| - | - | - |
| I am allergic to penicillin. Is this medicine safe for me? | I'm allergic to penicillin. This medicine is safe for me. | 98% |
| I need an ASL interpreter for my appointment on January 5. | I need an ASL interpreter for my appointment on July 5th. | 98% |
| Will there be an interpreter at the parent meeting on Friday? | Will there be an interpreter at the parent meeting on Monday? | 99% |

This was one run on avatar signing, so it doesn't say how IRIS does with a person. [All 24, with the method and its limits](docs/read-back-test.md).

So before anything is sent, the customer:

- sees the English under their own video, and can have Sign-Speak's avatar sign that English back, slowed down
- can turn a statement back into a question with one tap, with no English to type
- is pointed at the dates, numbers and negatives in it, and told when none of it is a question
- approves it, edits it or signs again. The shop sees which words were corrected.

## Try both sides

There's no login. Every visitor gets a private inbox, so you only see what you sent.

| Do this | What happens |
| - | - |
| Open [the demo pharmacy](https://ask-in-asl.vercel.app/pharmacy), tap **Ask in ASL** and sign a question. If you don't sign, tap **Try it with a sample clip** | The clip is translated live, in about 20 seconds. The sample asks if a medicine is safe for someone allergic to penicillin. An ASL interpreter signs it, and I picked it because it goes wrong: in 10 runs on 27 December it came back every time as a statement, "This medicine is safe for me" or "This medication is safe for me." |
| Fix it, choose text only or text and video, then send | The pharmacy gets the English you approved, with your corrections marked. It gets your video only if you chose to share it. |
| Open [the inbox](https://ask-in-asl.vercel.app/inbox) in the same browser and reply as the pharmacy | Your reply appears on the customer's own page, in writing and signed by the avatar. |

## Put it on a site

[Name your shop, clinic, housing office or school](https://ask-in-asl.vercel.app/add) and you get a private inbox and one line to paste where the button should go:

```html
<script src="https://ask-in-asl.vercel.app/button.js" data-button="shp_your_id" async></script>
```

It adds a plain link that keeps its own styling on any page. It sets no cookies and sends nothing until the customer opens it. The kind of place you pick becomes the hint Sign-Speak gets, so a pharmacy's questions are read as a pharmacy's. Only the key in your inbox link opens the inbox, and the app stores a hash of that key.

This is a hackathon demo: buttons and messages last 30 days and everyone shares one daily translation allowance, so please don't use it for real customers yet.

## How it uses Sign-Speak

Both directions of the v1 API, always from the server.

![A Deaf customer signs a question, Sign-Speak turns it into English, the customer checks it before the shop sees it, and the shop's written reply comes back in writing and in ASL](docs/how-it-works.svg)

| Step | Sign-Speak call | Code |
| - | - | - |
| Read the customer's signing | `POST /files`, then `POST /sign/translations` with `iris.5.glance` and a hint about the kind of place being asked | [`api/drafts`](src/app/api/drafts/route.ts) |
| Sign the English back beside the customer's video, before sending | `POST /sign/generations` with `slg.3.md` | [`api/drafts/[id]/sign`](src/app/api/drafts/%5Bid%5D/sign/route.ts) |
| Sign the shop's reply | `POST /sign/generations` with `slg.3.md` | [`api/messages/[id]/reply`](src/app/api/messages/%5Bid%5D/reply/route.ts) |

Jobs carry an `Idempotency-Key`, so a retry after a 429 or 503 doesn't start a second one. A daily allowance keeps the public demo inside its credit, and the customer is told plainly if it runs out. The client is [`src/lib/signspeak.ts`](src/lib/signspeak.ts).

## What happens to the video

- **Not sent:** Ask in ASL deletes it within a day.
- **Shared with the shop:** a private link that lasts 30 days, or until the customer deletes the message.
- **At Sign-Speak:** the app deletes the uploaded clip once the English is back. Sign-Speak's terms let them keep videos they receive and use them to improve their models, and the app says so.

## Put questions where the shop already works

Set `DEMO_SHOP_WEBHOOK_URL` (https only) and `DEMO_SHOP_WEBHOOK_SECRET`, and every approved message is also posted there. The body carries:

- `english`, the text the customer approved, and `machine_english`, the text it started from
- `edited`, whether the customer changed it
- the customer's name and email, if they gave them
- the video link, if they chose to share it

Two headers let you check it came from the app: `X-Ask-In-ASL-Timestamp`, and `X-Ask-In-ASL-Signature`, which is `sha256=` plus the hex HMAC of `timestamp.body` with your secret.

[`examples/n8n/approved-question-to-slack.json`](examples/n8n/approved-question-to-slack.json) is an n8n workflow that checks the signature and the age, then posts the question to Slack.

[`n8n-node/`](n8n-node) is a separate n8n community node for Sign-Speak itself: translate a clip, generate a signed video, manage files, send feedback, read usage, and start a workflow when a translation finishes.

## Run it

```bash
pnpm install
SIGNSPEAK_API_KEY=s8k_sk_... pnpm dev
```

Without `BLOB_READ_WRITE_TOKEN` everything stays in memory. Without `RESEND_API_KEY` and `MAIL_FROM` no email is sent or asked for, and replies appear on the customer's message page. The hosted demo runs without email.

```bash
pnpm check
```

That runs the linter, the type check and the app's tests. The n8n node has its own: `cd n8n-node && npm test`.

Built for the IRIS 5 hackathon, December 2026. Quillwood Pharmacy and Juniper & Thread, the [demo shop](https://ask-in-asl.vercel.app/shop), are made up. The study is Mack et al., "Social App Accessibility for Deaf Signers", CSCW 2020. [MIT licence](LICENSE).
