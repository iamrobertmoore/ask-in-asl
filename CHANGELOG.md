# Changelog

## Unreleased
- The app reads signing with `iris.5.view`, which kept more of a real signer's question than `iris.5.glance` in about the same time.
- The demo shop's sample clip is signed by a person: an ASL interpreter asks if the address on an order can still be changed. The landing page shows the same question, from signing to answer, and starts the demo at the shop.
- When a question comes back as a statement, one tap turns it back into a question. The signer sees the new English before using it, and can undo it.
- The avatar signs the English back when the customer asks for it, instead of starting by itself. It plays slowed down, with a button for full speed. The same goes for signed replies.
- The signed instructions are now signed by a person too, instead of the avatar.
- The demo pharmacy's sample clip and the landing page example are signed by a person, an ASL interpreter.
- A demo pharmacy at `/pharmacy`, with a question about a penicillin allergy as its sample clip. Buttons made for a clinic or pharmacy offer the same sample. The demo shop is still at `/shop`.
- The landing page shows what was signed before what came back.
- A demo at the top of the README, recorded from the live site.
- The signed instructions can be paused.
- Make your own button at `/add`: name a shop, clinic, housing office or school and get one line to paste, a link to try and a private inbox. `public/button.js` adds the button to any page. Each kind of place sends Sign-Speak its own hint. Only a hash of the inbox key is stored, and buttons are removed after 30 days.
- The avatar now signs the English back as soon as it arrives, beside the customer's own clip, instead of waiting for a tap.
- "Check these first" on the review step points at dates, days, times, numbers and negatives in the English, and says when a question has come back as a statement.
- Signed instructions at the start, by Sign-Speak's avatar.
- New sample clip: a question about a wool allergy that comes back as a statement.
- The read-back test: 24 messages signed by the avatar and read back by IRIS, with every result, in `docs/read-back-test.md` and `examples/read-back-test`.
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
