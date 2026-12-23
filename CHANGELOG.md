# Changelog

## Unreleased
- "Try it with a sample clip" on the demo shop, for visitors who can't record. The clip is translated live like any other, and the review step says what it really says so anyone can check the English.
- Upright phone clips are shown whole on the review step instead of cropped to 4:3, so hands and face are never cut off.
- On a wide screen the shop inbox opens on the newest message. A new arrival never replaces a half-written reply.
- Every colour and shadow now comes from the design tokens.
- Tested in Safari on an iPhone 17 simulator. The review and send buttons stay in view above Safari's address bar, labels no longer cover the signing avatar, and a phone with no usable camera is told so.
- Email is optional. Where no mail service is configured, as on the hosted demo, the app no longer asks for or keeps an email address, and the reply arrives on the customer's own page. The sent screen can copy that page's link, and the shop inbox links to the customer's view after replying.
- Signed replies: when the shop replies, Sign-Speak's avatar (slg.3.md) signs it, and the customer can watch it on their message page beside the written reply. The choice is remembered on their device. The avatar video is streamed through the app as video/mp4 with Range support so iPhones play it, and deleted from Sign-Speak when the customer deletes the message.
- "Watch it in ASL" on the review step: the avatar signs the English back beside the customer's own clip, so they can check the meaning in sign before approving. Editing the words offers a fresh signing. Avatar seconds count against the daily allowance at their own price.
- Customer and shop screens in the DeafSpace Room look: landing page, demo shop contact page with the Ask in ASL button, phone recorder (record or upload, translating, review with edit or sign again, text only or with video, email, send), the signer's own message page with reply and delete, and the shop's demo inbox with reply. The signer's corrections are marked word by word everywhere the message travels.
- Sign-Speak v1 client (upload, translate, poll, delete), message records with signer-controlled clip sharing and delete tokens, daily translation allowance, Resend email with reply-to the customer.
