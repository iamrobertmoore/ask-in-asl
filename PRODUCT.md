# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primary:** a Deaf customer in the United States who prefers ASL and wants to ask a small online shop a question (an order that has not arrived, a size, a return). They are on their phone, on the shop's contact page. Many Deaf people write English well; signing is a choice they make, never a rescue.
- **The shop owner:** a small business that reads the question in English in its inbox and replies in writing. They do not read ASL and do not install anything beyond a button.
- **Evaluators:** hackathon judges, trying the live demo on their own phones, playing both the customer and the shop.

## Product Purpose
Ask in ASL lets a customer sign a question to a shop and get an answer. Success: the customer sends a question in their own language, the shop knows how far to trust the English, and the customer gets a reply they can read or watch.

## Positioning
The signer sees the English before anything is sent and approves it, fixes it, records again, or says they aren't sure. Translation errors become something the signer controls, not something that happens to them. Sending the video is the signer's choice too. It is a message, not a live conversation, and it says so.

## Operating Context
- Customer side: a phone, front camera, one hand may hold the phone while signing; short clips of 10 to 30 seconds; instructions on the customer side are signed video, not an English form.
- Shop side: an inbox on the web; the reply appears on the customer's message page. Email delivery is built in and switched on only where a mail service is configured (not on the hosted demo).
- For judges: each visitor gets a private demo inbox and plays the shop, so nobody sees anyone else's messages.
- Translation by Sign-Speak's IRIS 5 API (batch, about 30 seconds per clip). An n8n node routes signed messages into other tools.

## Capabilities and Constraints
- Record or upload a clip; translation; review and edit; choose text only or text with video; customer email where email is on; send; shop reply; signer's own message page with a delete link.
- Retention: an unsent clip is deleted within a day; a shared clip is kept 30 days or until deleted. Sign-Speak's terms let it keep uploaded video and use it to train its models; the product says so plainly and never claims "deleted everywhere".
- The shop replies in written English. The customer can also watch Sign-Speak's avatar sign that reply; the written text always stays beside it.
- A daily translation allowance keeps the free demo running; when it is spent, the product says so in plain words.
- Undecided: whether the shop's reply can also be shown signed by an avatar (only if the Deaf co-designer rates it useful).

## Brand Commitments
- Name: Ask in ASL. The button on a shop's page reads "Ask in ASL".
- Voice: plain, short, warm, direct. No copy that implies Deaf people cannot write English. No accessibility-charity tone.

## Evidence on Hand
- A live test (19 Dec 2026): a 5-second signed question came back in about 22 seconds, and "Do you ship to New York?" became "Do you live in New York?" with high confidence. This is why the signer checks the English.
- No customer testimonials, Deaf co-designer feedback or user numbers exist yet. Do not invent them. Footage of real signers will come only from a paid, consenting Deaf ASL signer.

## Product Principles
1. The signer is in control: nothing is sent until they say so, and they are never asked to vouch for English they can't check.
2. A choice, never a rescue.
3. Honest about the machine: show what it produced, mark what the signer changed, never present it as live conversation.
4. Privacy is stated, not implied: what is kept, for how long, by whom, and how to delete it.
5. The shop needs no ASL and no new skill: read English, reply in English.

## Accessibility & Inclusion
- Visual first: minimal reading load on the customer side, signed instructions, large targets, the video preview always visible while reviewing.
- WCAG 2.2 AA. No audio-only cues anywhere. Captions are not a substitute for signed instructions.
- Works one-handed on a phone; camera permission explained before it is asked.
