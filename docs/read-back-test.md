# The read-back test, 24 December 2026

I wrote 24 messages a Deaf customer, patient, tenant or parent might send, and ran each one through Sign-Speak in both directions: the avatar (`slg.3.md`) signed it, and IRIS (`iris.5.glance`) read the signing back into English, with the same kind of hint the app sends.

**14 of the 24 came back with their meaning intact. In 10 the meaning changed, and 8 of those 10 had a confidence of 95% or higher.** So confidence alone can't decide which messages are safe to send, and the app asks the person who signed to check each one.

This is one run of each, on avatar signing. A change may come from the avatar's signing or from the reading of it, and people sign differently from an avatar, so these numbers say nothing about how IRIS does with a person. I judged "meaning changed" myself by comparing the two English sentences.

## Where the meaning changed

| Signed | Came back as | Confidence | What changed |
| - | - | - | - |
| I'm allergic to wool. Does the lining of the blue jacket have any wool in it? | I'm allergic to wool. Does this blue vest have any wool in it? | 95% | “the blue jacket” became “this blue vest” |
| I put the wrong address on my order, and it ships today. Can you change it before it goes out? | I put the wrong address on my order and it's on hold right now. Can you change it before it goes out? | 96% | “ships today” became “on hold right now” |
| Do you ship to New York? | You're in love with that. | 52% | Nothing of the question is left |
| Is the baby blanket safe for the dryer, or should I wash it by hand? | The baby blanket is safe for the dryer. | 100% | A question became a statement |
| I am allergic to penicillin. Is this medicine safe for me? | I'm allergic to penicillin. This medicine is safe for me. | 98% | A question became a statement |
| My appointment is on Tuesday at 3. Can I move it to Thursday morning? | I have my appointment on Tuesday at 3:00. Can I move it to the morning? | 78% | “Thursday” is missing |
| I need an ASL interpreter for my appointment on January 5. | I need an ASL interpreter for my appointment on July 5th. | 98% | January became July |
| Will there be an interpreter at the parent meeting on Friday? | Will there be an interpreter at the parent meeting on Monday? | 99% | Friday became Monday |
| My daughter forgot her lunch. Can I bring it at 11? | My daughter knows your answer. Can I bring her? | 99% | Nothing about the lunch is left |
| Someone is bullying my son on the bus. Who should I talk to? | Someone bullied my son on the bus. | 100% | The question itself is missing |

## Where it held

| Signed | Came back as | Confidence |
| - | - | - |
| Can I return the red sweater if it does not fit my son? | Can I return the red sweater if it doesn't fit my son? | 100% |
| My order arrived with two hats, but I paid for three. Can you send the missing one? | My order arrived with two items, but I paid for three. Can you send the missing one? | 98% |
| Should I take this pill before food or after food? | Should I take this pill before eating or after eating? | 100% |
| My daughter has a fever of 102. Do you have any appointments today? | My daughter has a fever of 102. Do you have any appointments today? | 99% |
| I ran out of my blood pressure medicine. Can you refill it this week? | I'm running out of my blood pressure medication. Can you refill it this week? | 97% |
| There is no heat in my apartment. It has been cold for three days. When can someone come? | There's no heat in my apartment. It's been cold for three days. When can someone come? | 98% |
| The smoke alarm has no flashing light and I am deaf. Can you replace it? | The smoke alarms don't have flashing lights, and I'm deaf. Can you replace them? | 95% |
| Water is leaking from the ceiling in my bathroom. | Water leaks from the ceiling in my bathroom. | 100% |
| I paid my rent on the first. Why did I get a late fee? | I paid my rent on the first. Why did I get a late fee? | 100% |
| My key does not open the front door anymore. | My keys don't open the front door anymore. | 98% |
| Please text me before you come. I will not hear you knock. | Please text me before you come; I won't hear you knock. | 100% |
| My son is sick and will not be in class today. | My son is sick and will not be in class today. | 99% |
| Which form do I need to sign for the field trip? | Which form do I need to fill out for the field trip? | 98% |
| What time does school start after the holiday? | What time does school start after the holidays? | 100% |

## One question, five files

"I am allergic to wool. Is this blanket safe for my baby?" was signed once, and I sent the same video as five different files: the original and four smaller copies.

| File | Came back as | Confidence |
| - | - | - |
| Original, 7.8 MB | I'm allergic to wool. This blanket is safe for my baby. | 99% |
| Copy, 288 KB | I'm allergic to wool. Is this blanket safe for my baby? | 98% |
| Copy at 30 frames a second, 210 KB | I'm a famous wool. This blanket is safe for my baby. | 96% |
| Copy, 165 KB | I'm a famous wool. This blanket is safe for my baby. | 97% |
| Copy, 121 KB | I'm allergic to wool, so this blanket is safe for my baby. | 99% |

One of the five came back as a question. The last file was the sample clip in the app's demo shop until 28 December. I ran it 18 times that day: the wording changed a little between runs ("so this blanket is safe", "This blanket is safe", "so I need to make sure this blanket is safe"), and it was a statement every time.

I ran the avatar's penicillin question from the table above 10 more times the same day, as an 87 KB copy, and got "I'm allergic to penicillin. This medicine is safe for me." all 10 times, at 98%.

Until 29 December the demo pharmacy's sample was the same question signed by a person, an ASL interpreter, on a phone. I ran that clip 10 times on 27 December 2026 with the app's pharmacy hint. All 10 came back as a statement: "I'm allergic to penicillin." followed by "This medicine is safe for me." or "This medication is safe for me.", at 97%. It's one clip from one signer, so it shows the mistake can happen with a person, not how often.

## What the app does with this

- It shows the English and signs it back before anything is sent.
- It points at the days, dates, times, numbers and negatives in the English, and says so when nothing in it is a question ([`src/lib/look.ts`](../src/lib/look.ts)).
- The signer edits, signs again or approves. The shop sees what was changed.

The raw results are in [`results-2026-12-24.json`](../examples/read-back-test/results-2026-12-24.json). To run it yourself, see [`run.py`](../examples/read-back-test/run.py); it needs a Sign-Speak API key and uses a few cents of credit for each message.

I also tried the larger models on that clip the same day. `iris.5.view` and `iris.5.gaze`, with the app's hint and with a line added to it saying the signer is asking a question, gave the statement in 10 of 11 runs. The one question came from `iris.5.gaze` with the added line, at 66%. So the app offers the question to the signer instead.

## Which model the app uses

On 28 December I compared the models on another question from the same interpreter, who was given this English: "I put the wrong address on my order, and it ships today. Can you change it before it goes out?" With the app's shop hint, `iris.5.view` kept the wrong address and the question in all 7 runs, for example "When I sent in my form, I wrote the wrong address. Can I change the address before it's sent?" `iris.5.glance` kept the question but lost the mistake in all 10: "I'm sending my form to my address. Can I change the address before it's sent?" Copies of the clip cropped closer to the signer came back less complete. Both models took about 30 seconds, so the app now uses `iris.5.view`. That clip is the demo shop's sample.
