---
name: Ask in ASL
description: Sign your question to a shop in ASL, and get an answer in writing or in ASL.
colors:
  room: "#16404a"
  room-deep: "#0f2f37"
  wall: "#1f5560"
  wall-lit: "#2e6b75"
  paper: "#f3efe6"
  paper-dim: "#c9dcd8"
  paper-quiet: "#a9c6c2"
  amber: "#f2a541"
  amber-lit: "#f7bd6b"
  coral: "#ffb8a6"
  desk: "#f3efe6"
  sheet: "#fbf9f4"
  rule: "#ddd5c6"
  ink: "#16404a"
  ink-soft: "#3f6168"
  struck: "#6b6152"
  alert: "#a3341f"
typography:
  display:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 6.4vw, 4.5rem)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  caption:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 700
    lineHeight: 1.32
  caption-md:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
  title:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  input-desk: "0.75rem"
  input: "1rem"
  panel: "1.25rem"
  clip: "1.5rem"
  feature: "1.75rem"
  frame: "2.5rem"
  pill: "9999px"
spacing:
  gutter: "20px"
  gap: "12px"
  stack: "16px"
  column: "30rem"
  page: "72rem"
components:
  button-primary:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.room}"
    typography: "{typography.title}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  button-primary-hover:
    backgroundColor: "{colors.amber-lit}"
  button-ghost:
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  button-desk:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  button-desk-hover:
    backgroundColor: "{colors.wall}"
  button-danger:
    textColor: "{colors.coral}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  input-room:
    backgroundColor: "{colors.room-deep}"
    textColor: "{colors.paper}"
    rounded: "{rounded.input}"
    padding: "12px 16px"
    height: "56px"
  input-desk:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.input-desk}"
    padding: "12px 16px"
    height: "48px"
  panel:
    backgroundColor: "{colors.wall}"
    textColor: "{colors.paper}"
    rounded: "{rounded.panel}"
    padding: "12px 16px"
  clip:
    backgroundColor: "{colors.room-deep}"
    rounded: "{rounded.clip}"
---

# Design System: Ask in ASL

## Overview
**Creative North Star: "The DeafSpace Room"**

The phone is a room built for signing: calm blue-green walls that set off skin and hands, soft light, and the signer always in sightline. Everything is arranged so the clip and the English sit together, the English set like a caption under the hands. The world refuses the support-chat widget (white panel, blue bubbles, video as an attachment) and the camera-app costume.

Amber is the room's one warm signal. It marks the single thing to act on and every word the signer changed, so the signer's correction stays visible wherever the message travels, on their phone, in the shop's inbox and on their own message page. Secondary text is never grey: it is paper tinted toward the walls.

The shop side inverts the room: paper ground, teal shell. The shop's inbox sits on desk paper under a teal header carrying the same wordmark, so both sides read as one product.

**Key Characteristics:**
- Deep teal field, raised teal panels, warm paper text, one amber.
- One family, Atkinson Hyperlegible Next, with heavy weights for the English.
- Pill buttons at 56px, generous radii, no hairlines in the room.
- The caption under the hands, with amber edits and struck machine words.
- One settle motion when something new arrives; nothing loops but the waiting glow.

## Colors
A calm teal room lit by warm paper, with a single amber that means "act here" or "the signer changed this".

### Primary
- **Signal Amber** (#f2a541): the one primary action per view, the signer's edited words, the edit mark bar, focus rings, the text caret and selection. Hover lifts to **Lit Amber** (#f7bd6b).

### Neutral (the room)
- **Room Teal** (#16404a): the page field and the text color on amber.
- **Deep Room** (#0f2f37): wells that hold things, the clip frame, inputs, error and note wells, alternate landing bands.
- **Wall** (#1f5560): raised panels and option cards.
- **Lit Wall** (#2e6b75): the brighter raised surface (the instruction card), input borders, unselected option borders, dashed empty states, scrollbars.
- **Paper** (#f3efe6): all primary text in the room, and the ground for the shop's written reply.
- **Dim Paper** (#c9dcd8): secondary text, hints, meta.
- **Quiet Paper** (#a9c6c2): placeholders and the machine's struck words.
- **Coral** (#ffb8a6): errors and the destructive delete, in the room only.

### Neutral (the desk)
- **Desk** (#f3efe6) ground, **Sheet** (#fbf9f4) for message cards and inputs, **Rule** (#ddd5c6) for list dividers and desk input borders.
- **Ink** (#16404a) text and the desk primary button, **Soft Ink** (#3f6168) secondary text, **Struck** (#6b6152) struck words and placeholders, **Alert** (#a3341f) errors, and the mark on English the customer wasn't sure of.

### Named Rules
**The One Amber Rule.** Amber marks the single action to take or a word the signer changed. If two amber buttons share a view, one of them is wrong.

**The Tinted Paper Rule.** Secondary text is paper tinted toward the walls (#c9dcd8, #a9c6c2) in the room and soft ink (#3f6168) on the desk; never a neutral grey.

## Typography
**Body and Display Font:** Atkinson Hyperlegible Next (fallback ui-sans-serif, system-ui), weights 400, 500, 700 and 800. Made for legibility; the English the signer checks is always set heavy.

### Hierarchy
- **Display** (800, clamp(2.5rem, 6.4vw, 4.5rem), line-height 1.02, -0.03em, max 14ch): the landing hero only.
- **Headline** (800, 1.75rem, line-height 1.2, -0.015em): screen titles and section heads; 2rem to 2.25rem for the sent screen and landing section heads.
- **Caption** (700, 1.625rem, line-height 1.32): the English under the clip. The medium size (700, 1.25rem, line-height 1.4) is for the inbox and narrow panels.
- **Title** (800, 1.125rem, -0.01em): the wordmark; button text runs at 700, 1.0625rem.
- **Body** (400, 1.0625rem, line-height 1.5): running text and inputs.
- **Label** (400, 0.95rem): hints, notes, meta, the top bar's right slot. Field labels are 700 at 1rem.

Numbers and times use tabular figures.

### Named Rules
**The Heavy English Rule.** Whatever the signer must check is bold or heavier and at least 1.25rem. Struck machine words drop to regular weight so the eye lands on what was meant.

## Layout
Phone surfaces are a single centered column (max 30rem) with 20px side gutters, safe-area padding at top and bottom, and the primary action at the foot of the column within thumb reach. The clip sits at the top of the review step at 4:3, capped at 32% of the viewport height; an upright phone clip is shown whole at 36% instead, because a crop could cut off hands, and the actions stay pinned to the foot of the screen so a phone browser's own bar never covers them. Labels go below a signed video, never over it. Desktop pages use a 72rem container with 20px gutters (32px from md), two-column grids from md (landing 1.1fr/0.9fr, inbox 22rem list beside the message). Rhythm runs on 12px gaps inside groups, 16 to 24px between groups, and 80px between landing bands. Landing bands alternate room, deep room and wall rather than using dividers.

## Elevation & Depth
Depth is tonal first: wells go darker (deep room), raised things go lighter (wall, lit wall). Soft, low-hanging teal-black shadows add lift only to the clip, primary buttons and feature panels.

**Shadow Vocabulary**
- `0 10px 24px -12px rgb(5 20 24 / 0.8)`: the amber primary button.
- `0 18px 40px -18px rgb(5 20 24 / 0.7)`: the clip on the review step.
- `0 12px 30px -22px rgb(22 64 74 / 0.6)`: the desk primary button and the message card on the desk.
- `0 40px 80px -40px rgb(3 14 17 / 0.95)`: the phone frame on the landing page.

**The Breathing Clip.** While the translation runs, the clip glows with a 6px amber ring that breathes (2.6s ease-in-out, infinite) on top of its shadow. It is the only looping motion.

## Shapes
Everything is rounded and soft. Buttons are full pills. Panels and option cards use 1.25rem, the clip and instruction card 1.5rem, feature panels 1.75rem, the landing phone frame 2.5rem with a 10px deep-room bezel. Room inputs use 1rem with a 2px lit-wall border; desk inputs 0.75rem with a 2px rule border. Borders are 2px when they exist in the room; empty states use a 2px dashed border. The edit mark is a 3px rounded amber bar.

**The No Hairline Rule.** The room never uses 1px lines; separation comes from tone and space. The desk inbox may use 1px rule dividers between list rows and above the reply row, because that is the material of an email list.

## Components
### Buttons
Pills you can hit one-handed: min height 56px, 24px horizontal padding, 700 weight at 1.0625rem, 10px icon gap, press scales to 0.98, disabled at 55% opacity.
- **Primary:** amber ground, room text, amber shadow; hover lit amber.
- **Ghost:** 2px paper border at 85%, paper text; hover fills paper at 10%.
- **Desk:** ink ground, paper text; hover wall.
- **Desk ghost:** 2px ink border at 80%, ink text; hover ink at 5%.
- **Danger:** 2px coral border, coral text; hover coral at 10%.
- **Record and stop:** 80px amber circles with a 4px paper ring, centered under the camera.
Focus everywhere is a 3px amber outline at 3px offset (ink on the desk).

### Inputs and fields
Label 700 at 1rem, optional hint in tinted paper, control, then an error line in coral (alert on the desk) set bold with role alert. Focus swaps the border to amber (ink on the desk). Caret is amber.

### Panels and option cards
Wall panels at 1.25rem hold notes and summaries. Option cards (text only, or text and video) are 80px tall, 2px border: amber border on wall when chosen, lit wall border otherwise.

### Top bar
Wordmark (amber hands mark at 26px, "Ask in ASL" at 800) on the left, the shop's name or a link in dim paper on the right, min height 64px, safe-area aware. On the desk the same wordmark sits in a teal header band.

### Icons
One drawn set on a 24px grid with 2px round strokes, fills only where a shape needs weight.

### Signature: the Caption under the hands
The English set at caption size directly under the clip. Words the signer added are amber (ink on the desk) with a 3px amber underline; the machine's replaced words stay readable, struck, regular weight, in quiet paper (struck on the desk). Screen readers hear "changed to" and "machine read". A one-line note follows: "Corrected by the signer before sending" with the amber bar, or "Approved by the signer as translated", or "Not checked by the signer". The same marks appear on the signer's page and in the shop's inbox.

### Motion
**The Settle.** New content (the English arriving, the sent screen, a reply) settles up 18px out of a 6px blur over 700ms on cubic-bezier(0.16, 1, 0.3, 1), once. Under reduced motion all animation and transitions collapse to 1ms.

### Exception: the demo pharmacy page
The made-up pharmacy's contact page (/pharmacy) is also someone else's website: ground (#eaf0f6), panel (#fbfdff), ink (#1b2a4a), muted text (#4a5876), leaf green trim (#23724d) and small square corners. Only its "Ask in ASL" card belongs to this system.

### Exception: the demo shop page
The made-up shop's own contact page (/shop) is someone else's website and is not part of this system: its own ground (#efe6d8), panel (#f8f3ea), ink (#2c2620), muted text (#5d5247), knit trim (#b4562f) and Young Serif for its name and headline. Only the embedded "Ask in ASL" card on that page belongs to this system, as a room-teal panel. Never use these values or Young Serif on an Ask in ASL surface.

## Do's and Don'ts
### Do:
- **Do** keep one amber (#f2a541) action per view, at the foot of the phone column.
- **Do** show the signer's edits in amber with a 3px underline and keep the machine's words struck, wherever the message appears.
- **Do** set the English the signer checks at 700 weight and 1.625rem under the clip (1.25rem in narrow panels).
- **Do** make every tappable control at least 56px tall in the room (48px for desk inputs).
- **Do** use tinted paper (#c9dcd8) for secondary text in the room and soft ink (#3f6168) on the desk.
- **Do** separate room content by tone (room, deep room, wall, lit wall) and space.

### Don't:
- **Don't** build the support-chat widget: no white chat panel, no blue bubbles, no video shown as a file attachment.
- **Don't** dress the recorder as a camera app.
- **Don't** use neutral greys or 1px hairlines in the room.
- **Don't** use amber for decoration or a second competing action.
- **Don't** use Young Serif or the demo shop's palette on Ask in ASL surfaces.
- **Don't** loop motion other than the breathing clip while translation runs.
