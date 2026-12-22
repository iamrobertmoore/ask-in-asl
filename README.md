# Ask in ASL

Sign your question to a shop in ASL, check the English, and get an answer.

A button a small business adds to its contact page. A customer who prefers ASL records their question on their phone. Sign-Speak's IRIS 5 model turns it into English, and **the customer sees that English before anything is sent**: they approve it, fix it, record again, or watch an avatar sign the English back. The shop reads the message in its inbox and replies in writing. The customer gets that reply on their own page, in writing and in ASL if they want it.

Work in progress for the IRIS 5 hackathon (December 2026).

## Run it

```bash
pnpm install
SIGNSPEAK_API_KEY=s8k_sk_... pnpm dev
```

Without `BLOB_READ_WRITE_TOKEN` the app keeps everything in memory; without `RESEND_API_KEY` and `MAIL_FROM` no email is sent or asked for, and replies appear on the customer's message page. The hosted demo runs this way.

## Checks

```bash
pnpm check
```

## Send approved messages to your own tools

Set `DEMO_SHOP_WEBHOOK_URL` (https only) and `DEMO_SHOP_WEBHOOK_SECRET`, and every message is also posted there after the signer has approved the English. The body carries the approved `english`, the `machine_english` it started from, whether the signer `edited` it, the customer's name and email if they gave them, and the video link if they chose to share it. Two headers let you check it: `X-Ask-In-ASL-Timestamp`, and `X-Ask-In-ASL-Signature`, which is `sha256=` plus the hex HMAC of `timestamp.body` with your secret.

[`examples/n8n/approved-question-to-slack.json`](examples/n8n/approved-question-to-slack.json) is an n8n workflow that checks the signature and the age, then posts the question to Slack. The [`n8n-node/`](n8n-node) folder is a separate n8n community node for Sign-Speak itself.
