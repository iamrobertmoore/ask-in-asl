# Ask in ASL

**Sign your question to a shop in ASL, check the English, and get an answer.**

[Try it on your phone](https://ask-in-asl.vercel.app) | [The demo shop](https://ask-in-asl.vercel.app/shop) | [The shop's inbox](https://ask-in-asl.vercel.app/inbox)

A small shop's contact page is usually a form you fill in, in English. Ask in ASL is a button that sits beside that form. A Deaf customer signs their question to their phone, Sign-Speak turns it into English, and the customer checks that English before the shop sees it.

In my first test, on 19 December 2026, I used a five-second clip of Sign-Speak's own avatar asking "Do you ship to New York?" It came back as "Do you live in New York?" with high confidence. On 23 December the same clip came back with that line right and one word missing. The customer checks because it can go either way.

## Try both sides

You need a phone or laptop. If you don't sign, tap **Try it with a sample clip**: it goes through the same live translation, and the screen tells you what the clip really says. There's no login. Every visitor gets a private inbox, so you only see what you sent.

| Do this | What happens |
| - | - |
| Open [the demo shop](https://ask-in-asl.vercel.app/shop), tap **Ask in ASL** and sign a question | The English appears under your clip after about 20 seconds. Fix a word, sign again, or tap **Watch it in ASL** to have an avatar sign the English back to you. |
| Choose text only, or text and video, then send | The shop gets the English you approved, with the words you changed marked. It gets your video only if you chose to share it. |
| Open [the inbox](https://ask-in-asl.vercel.app/inbox) in the same browser and reply as the shop | Your reply appears on the customer's own page, in writing and signed by the avatar. |

## How it uses Sign-Speak

Both directions of the v1 API, always from the server.

![A Deaf customer signs a question, Sign-Speak turns it into English, the customer checks it before the shop sees it, and the shop's written reply comes back in writing and in ASL](docs/how-it-works.svg)

| Step | Sign-Speak call | Code |
| - | - | - |
| Read the customer's signing | `POST /files`, then `POST /sign/translations` with `iris.5.glance` and a hint that it's a question to a shop | [`api/drafts`](src/app/api/drafts/route.ts) |
| Sign the English back, before sending | `POST /sign/generations` with `slg.3.md` | [`api/drafts/[id]/sign`](src/app/api/drafts/%5Bid%5D/sign/route.ts) |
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

Built for the IRIS 5 hackathon, December 2026. Juniper & Thread is a made-up shop. [MIT licence](LICENSE).
