# Ask in ASL

Sign your question to a shop in ASL, check the English, and get an answer.

A button a small business adds to its contact page. A customer who prefers ASL records their question on their phone. Sign-Speak's IRIS 5 model turns it into English, and **the customer sees that English before anything is sent**: they approve it, fix it or record again. The shop gets the message in its normal inbox and replies by email.

Work in progress for the IRIS 5 hackathon (December 2026).

## Run it

```bash
pnpm install
SIGNSPEAK_API_KEY=s8k_sk_... pnpm dev
```

Without `BLOB_READ_WRITE_TOKEN` the app keeps everything in memory; without `RESEND_API_KEY` and `MAIL_FROM` messages appear in the on-screen demo inbox only.

## Checks

```bash
pnpm check
```
