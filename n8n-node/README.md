# n8n-nodes-signspeak

**Sign-Speak for n8n: a signed ASL video goes in, English text comes out, and n8n sends it wherever you already work.**

A Deaf customer can sign a question to a shop instead of typing it in their second language. This package lets the shop route that question into Gmail, Slack, a helpdesk or a spreadsheet with no developer: one node turns the video into English with [Sign-Speak](https://docs.sign-speak.com), and n8n does the rest.

It also goes the other way. Sign Generation turns the shop's English reply into a video of a signing avatar.

The action node works as an AI Agent tool too (`usableAsTool`), so an agent can translate a clip or check usage on its own.

## Install

In a self-hosted n8n: **Settings > Community nodes > Install**, enter `n8n-nodes-signspeak`, accept the risk prompt, install. The **Sign-Speak** and **Sign-Speak Trigger** nodes then show up in the node panel.

The package has no runtime dependencies.

## Credentials

1. Create a **secret** key (it starts with `s8k_sk_`) in the [Sign-Speak portal](https://client.sign-speak.com).
2. In n8n, add a **Sign-Speak API** credential and paste the key. Leave Base URL as `https://api.sign-speak.com/v1`.
3. n8n tests it against `GET /models`, which is free.

The key is sent as `Authorization: Bearer ...`. Each Sign-Speak key only sees the files and jobs it created, so if the trigger should see translations another app starts, give it that app's key.

## Operations

| Resource | Operation | What it does |
| - | - | - |
| Sign Translation | **Translate** | ASL video to English. Input is a binary file from the item, a public `https://` URL, or a file already uploaded. Optional `hint`, model, and SRT or WebVTT captions. Waits for the result by default. |
| | Get | Fetches one translation, and can download its caption file. |
| | List | The key's translations, newest first, filtered by status. Return All pages through everything. |
| | Cancel | Cancels a queued or running translation. |
| Sign Generation | **Generate** | English text to a signing avatar video. Avatar, background (original, solid colour, transparent) and model. Waits, then downloads the video into a binary field. |
| | Get | Fetches a generation, and can download its video. |
| File | Upload | Uploads video to `/files` and waits until Sign-Speak has checked it. |
| | Get, Delete | Reads or deletes an uploaded file. |
| Feedback | Send | Rates a segment good or bad, with an optional correction and comment (`POST /feedback`). |
| Usage | Get | Billed seconds per hour or day, grouped by model, key or modality, plus the rolling 30-day quota. Start time defaults to 30 days ago. |

### How Translate works

For a binary input the node:

1. uploads the video to `POST /files` as multipart, with the `purpose=input` part before the `file` part (Sign-Speak refuses the other order),
2. polls the file until it's `ready` (1 s, growing to 5 s), and stops with a clear message if it's `rejected`,
3. creates the translation with an `Idempotency-Key`,
4. polls `GET /sign/translations/{id}` every 2 s, growing by half each time to a 15 s cap, until it's `completed`, `failed` or `canceled`, or the timeout (300 s by default) runs out,
5. deletes its uploaded copy from `/files` once the job has finished (turn off **Delete Uploaded Video When Done** to keep it).

The output item is the translation as Sign-Speak returns it, so `{{ $json.text }}` is the English and `{{ $json.segments }}` the timed pieces. The original video stays on the item, so you can attach it to the email. A `requestInfo` object records the idempotency key, whether a job was reused or replayed, every HTTP attempt and how long it waited.

On timeout the node outputs the unfinished job with `requestInfo.timedOut: true` instead of failing, so a later Get or the trigger can pick it up. A failed translation stops the workflow unless you turn off **Fail on Failed Translation**.

Pick the model by speed and price:

| Model | Time for a 10-minute video | Price |
| - | - | - |
| `iris.5.glimpse` | about 82 s | see the portal |
| `iris.5.glance` (default) | about 109 s | $0.125 a minute |
| `iris.5.view` | about 134 s | $0.20 a minute |
| `iris.5.gaze` | about 157 s | $0.30 a minute |

A short phone clip is dominated by queue time: a 5-second clip took about 22 s end to end on every model when I tested it.

### Idempotency and retries

Create requests carry an `Idempotency-Key` built from the execution ID, the node, the item index and a hash of the request body. Sign-Speak answers a repeat of the same key and body with the job it already made, and doesn't bill it again. Hashing the body means a loop that sends different videos from the same item gets a fresh key rather than a `422 idempotency_key_reused`.

A binary input is uploaded again on every try, and each upload gets a new `file_id`, so the body changes and the key alone can't spot the repeat. So the node also tags each job's `metadata` with `n8n_request` (a hash of the execution, node, item, video bytes and settings) and `n8n_file_id`. Before uploading, it checks the 20 newest translations for that tag and reuses a match. That makes n8n's **Retry On Fail** safe to switch on. Your own metadata is kept alongside these two keys.

Inside one request the node retries `429 rate_limited` and `503` (waiting for `Retry-After` when Sign-Speak sends it, up to 60 s), and network errors and `5xx` when repeating is harmless. It never retries `quota_exceeded`, and never repeats an upload or a feedback post after an unknown outcome.

## Sign-Speak Trigger

Starts the workflow when a translation finishes: **Translation Completed**, **Completed or Failed**, or **Failed** only.

It polls. Sign-Speak does send webhooks, but its staff register each endpoint by email, so an n8n user can't subscribe one themselves. Polling `GET /sign/translations` works with nothing but the key.

Each translation fires once. The trigger keeps a watermark on `completed_at` plus the IDs it has emitted in the last two minutes, which covers jobs finishing in the same second and records that show up a moment late. It pages back through jobs created up to six hours before the watermark (the **Lookback** option), because the list is ordered by creation, not completion. The first poll after you activate it records what already exists and emits nothing, so old jobs aren't replayed. **Fetch Test Event** shows the newest match without moving the watermark.

## Example workflows

Import these from `workflows/` (n8n: **Workflows > Import from File**), then pick your credentials.

- **`01-signed-question-to-gmail.json`**: a Webhook receives a video (multipart field `video`, plus `name` and `email`), Sign-Speak translates it, Gmail sends the English and the video to the shop with the customer as reply-to, and the webhook answers with the English. Retry On Fail is on for the Sign-Speak node.
- **`02-finished-translations-to-slack.json`**: the Sign-Speak Trigger posts each finished translation to a Slack channel, and flags failures so someone can ask the sender to record again.

Machine translation makes mistakes. In one of my tests "Do you ship to New York?" came back as "Do you live in New York?" with high confidence, and `confidence` didn't flag it. Where you can, let the signer read and fix the English before it's sent, and keep the video with the message.

## Errors

The node turns Sign-Speak's error codes into messages you can act on, and keeps the request ID for support.

| Status, code | What the node tells you |
| - | - |
| 402 `insufficient_credits` | The account has no credits left. Buy credits in the dashboard. |
| 402 `account_suspended` | The account is suspended; why, if Sign-Speak says. |
| 429 `rate_limited` | Rate limited, after retrying with `Retry-After`. |
| 429 `quota_exceeded` | The rolling 30-day input quota (or the key's own credit budget) is used up, so retrying soon won't help. |
| 409 `file_not_ready` | The file is still processing. |
| 409 `not_cancelable` | The job has already finished. |
| 413 `payload_too_large` | Too large to send this way; send it as a binary file. |
| 422 `unsupported_media` | Not a readable video, or over 4 hours. |
| 401, 403, 404 | Bad key, wrong key type, or a job another key created. |

With **Continue On Fail**, the item carries `error`, `description` and a `signSpeak` object with the status, code and request ID.

## Limits and costs

Sign-Speak bills pro rata on seconds of input video: Glance is $0.125 a minute, so a 20-second question costs about 4 cents. Avatar generation is $0.40 a minute of video produced. Uploads, file reads and feedback are free.

At the time of writing: 600 requests a minute per account, 30 URL jobs a minute, uploads up to 10 GB, URL inputs up to 2 GB, media up to 4 hours. New accounts get 10 hours of input per rolling 30 days. Results and their media are kept for 30 days. Check the portal for current figures.

## Privacy

Tell people before they record. Sign-Speak's customer terms (revision of 9 April 2024) give Sign-Speak a perpetual, irrevocable licence to content you upload, including to train its models, and its privacy policy keeps data while there is a business need. Opting out of training and zero retention are enterprise add-ons.

The node deletes its own uploaded copy from `/files` when a translation finishes. That removes the file from your account. It doesn't undo the licence, so don't describe it to anyone as "deleted everywhere".

## Development

```bash
npm install
npm run build
npm test        # builds, then runs 104 tests
npm run lint    # n8n community node lint rules
```

The tests use a mocked n8n context and HTTP layer, so they never call Sign-Speak or spend credit. They cover every operation, the multipart part order, the wait loops and their backoff, error mapping, idempotency and job reuse, and the trigger's watermark.

`test/conformance.test.js` checks every request the node sends (path, method, query, headers, JSON and multipart bodies) and every mock response it handles against a saved copy of Sign-Speak's OpenAPI spec (`test/fixtures/sign-speak-openapi.json`, v1.0.0-draft, 18 Dec 2026). A field the node sends that the spec doesn't declare fails the test.

## Licence

MIT, Robert Moore.
