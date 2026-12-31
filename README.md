![An interpreter signs a question to a shop in ASL and it arrives in the shop's inbox in English, with one word corrected. The shop types a reply, and it's signed back in ASL.](docs/demo.gif)

# Ask in ASL

**The heating breaks, and the landlord's repair form wants written English. Sign it instead, and get the answer in ASL.**

[Try it, no camera or ASL needed](https://ask-in-asl.vercel.app/shop) | [Watch the film (2:29)](https://www.youtube.com/watch?v=G9rYJ84IxPE) | [Make a button for your site](https://ask-in-asl.vercel.app/add) | [The read-back test](docs/read-back-test.md)

Ask in ASL is a button beside the form, for landlords, schools and shops. You sign to your phone, check the English that Sign-Speak writes, and send it. The answer comes to your own page, in writing and in ASL. And if you can't tell whether the English is right, they're told to check with you before they act on it.

For many Deaf signers, written English isn't their main language. Video relay helps with a phone call, but a form still wants it in writing.

In a [2020 study of 60 Deaf signers](https://doi.org/10.1145/3415196), 69% said they prefer some form of signing in general, and 18% prefer English.

## Try both sides

There's no login. Every visitor gets a private inbox, so you only see what you sent.

| Do this | What happens |
| - | - |
| Open [the demo shop](https://ask-in-asl.vercel.app/shop), tap **Ask in ASL** and sign a question. If you don't sign, tap **Try it with a sample clip**, then **Agree** | The clip is translated live, usually in about 30 seconds. In the sample, an ASL interpreter asks if the address on an order can still be changed. |
| Tap **Looks right** or **I'm not sure**, choose text only or text and video, then send | The shop gets the English with your corrections marked, or with a warning that you weren't sure of it. It gets your video only if you chose to share it. |
| Open [the inbox](https://ask-in-asl.vercel.app/inbox) in the same browser and reply as the shop | Your reply appears on the customer's own page, in writing and signed by the avatar. |

## What a Deaf teacher said

Ratheesh Chelakkattu, a Deaf teacher, tried an early version on 27 December and told me what to improve. I paid for their time, and they approved these quotes and the use of their name.

> "If this were improved, I would definitely use. 100%. This is exactly the kind of thing that I need."

So I improved it:

- the avatar signs only when asked, and it plays slower
- a person signs the instructions, where the avatar used to
- a statement becomes a question in one tap
- **I'm not sure** lets a customer send without checking the English

Ratheesh also told me: "Half the language is in the face." Written English loses that, so it helps when a customer shares their video too. The shop can show it to an interpreter.

## The customer has the last word

Before anything is sent, the customer:

- sees the English under their own video
- approves it, changes a word or signs again. The shop sees which words were corrected
- is pointed at the dates, numbers and negatives in it
- can turn a statement back into a question with one tap, with no English to type
- can have Sign-Speak's avatar sign the English back, slowed down

### When nobody can vouch for the English

The AI can misread signing, and a wrong sentence can still read perfectly well. Nobody should have to vouch for a machine's English to get an answer. So **I'm not sure** sits beside **Looks right**, at the same size:

- the message goes without the customer vouching for it, with their video if they choose to share it
- the shop sees that the customer isn't sure, and is told to ask before acting on it or to show the video to an ASL interpreter
- one tap writes the question back. The customer reads it or watches it in ASL, and can sign an answer

It doesn't make the translation right. It stops a doubtful one from being treated as certain.

## Put it on a site

[Name your shop, housing office or school](https://ask-in-asl.vercel.app/add) and you get a private inbox and one line to paste where the button should go:

```html
<script src="https://ask-in-asl.vercel.app/button.js" data-button="shp_your_id" async></script>
```

It adds a plain link that keeps its own styling on any page. It sets no cookies, and no message or video is sent until the customer opens it. The kind of place you pick becomes the hint Sign-Speak gets, so it knows the question is for a landlord. Only the key in your inbox link opens the inbox, and the app stores a hash of that key.

This is a hackathon demo, for trying on a test page. Buttons and messages last 30 days and everyone shares one daily translation allowance. Sign-Speak's terms ask for their written approval before real customers use a button like this, and they rule out health diagnosis and medical emergencies.

## How it uses Sign-Speak

Both directions of the v1 API and its feedback call, always from the server.

![A Deaf customer signs a question, Sign-Speak turns it into English, the customer checks it before the shop sees it, and the shop's written reply comes back in writing and in ASL](docs/how-it-works.svg)

| Step | Sign-Speak call | Code |
| - | - | - |
| Read the customer's signing | `POST /files`, then `POST /sign/translations` with `iris.5.view` ([why that model](docs/read-back-test.md#which-model-the-app-uses)) and a hint about the kind of place being asked | [`api/drafts`](src/app/api/drafts/route.ts) |
| Sign the English back beside the customer's video, before sending | `POST /sign/generations` with `slg.3.md` | [`api/drafts/[id]/sign`](src/app/api/drafts/%5Bid%5D/sign/route.ts) |
| Sign the shop's reply | `POST /sign/generations` with `slg.3.md` | [`api/messages/[id]/reply`](src/app/api/messages/%5Bid%5D/reply/route.ts) |
| Tell Sign-Speak how its reading did, once the customer has vouched for the English | `POST /feedback` for each part of the reading: `good`, or `bad` with the customer's own words as the correction | [`api/messages`](src/app/api/messages/route.ts), [`lib/feedback.ts`](src/lib/feedback.ts) |

Jobs carry an `Idempotency-Key`, so a retry after a 429 or 503 doesn't start a second one. A cap for each visitor and a daily allowance keep the public demo inside its credit, and the customer is told plainly if either runs out. If the allowance is spent or Sign-Speak can't be reached, the sample clip still works: it shows a reading saved on 29 December and says so. The client is [`src/lib/signspeak.ts`](src/lib/signspeak.ts).

## The read-back test

To find out where a check helps most, I had the avatar sign 24 everyday messages and IRIS read them back. 14 kept their meaning, and the ones that changed were mostly dates, days and questions, so those are what the review step points at. It was one run on avatar signing, so it doesn't say how IRIS does with a person. [All 24, with the method and its limits](docs/read-back-test.md).

## What happens to the video

- **Not sent:** Ask in ASL deletes it within a day.
- **Shared with the shop:** a private link that lasts 30 days, or until the customer deletes the message.
- **First, the customer agrees:** before any video leaves the phone, they're asked to accept Sign-Speak's user agreement and privacy policy. The server refuses a clip without that.
- **At Sign-Speak:** the app deletes the uploaded clip once the English is back. Sign-Speak's terms let them keep videos they receive and use them to improve their models, and the app says so.
- **Corrections:** when the customer approves or corrects the English, Sign-Speak is told which parts it read right and what the changed part should have said. Nothing is sent when the customer isn't sure.

## Put questions where the shop already works

Set `DEMO_SHOP_WEBHOOK_URL` (https only) and `DEMO_SHOP_WEBHOOK_SECRET`, and every message to the demo shop is also posted there. The body carries:

- `type`, which is `message.approved`, or `message.unchecked` when the customer wasn't sure of the English. `checked` says the same as true or false
- `english`, the text the customer sent, and `machine_english`, the text it started from
- `edited`, whether the customer changed it
- the customer's name and email, if they gave them
- the video link, if they chose to share it

Two headers let you check it came from the app: `X-Ask-In-ASL-Timestamp`, and `X-Ask-In-ASL-Signature`, which is `sha256=` plus the hex HMAC of `timestamp.body` with your secret.

There's an [n8n workflow](examples/n8n/approved-question-to-slack.json) that checks the signature and posts the question to Slack, and a separate [n8n node](n8n-node) for the Sign-Speak API.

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

Built for the IRIS 5 hackathon, December 2026. Juniper & Thread is made up. The ASL interpreter in the clips was paid and agreed to their use here. The study is Mack et al., "Social App Accessibility for Deaf Signers", CSCW 2020. [MIT licence](LICENSE).
