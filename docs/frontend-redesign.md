# UMate frontend redesign (branch `frontend-redesign`)

Frontend only. The Java backend, matching, API contracts, auth and TXT data are untouched. UMate lives at `/umate.html#/home`.

## What changed
- **Look**: Playful Minimalism tokens (canvas #FAF9F5, text #26201C, terracotta #C2502F, sage #DDE9D5, peach #F4C3A7), Bricolage Grotesque / DM Sans names in the font stacks. No hero block; a compact heading, then the composer.
- **Mascots** (`src/umate/mascot/`): Umi and Mati are the supplied artwork split into layers from their own pixels (`tools/build_mascot_rig.py`, sources in `assets-src/mascot`). Eyes, mouth, sprout and arms are separate layers, so eyes follow the pointer, blink, and arms move.
- **1 Composer** (`Home.tsx`): Umi peeks over the card, hands on the edge when focused, eyes follow the cursor, attentive "o" mouth while typing, holds an envelope while the AI reads or the backend matches. Errors show as normal text (Umi stays neutral).
- **2 Delivery** (`RequestMoments.tsx`): after a saved request, `DeliveryStage` plays once, inline and skippable (button or Esc). It shows the real committed invitation count, students considered/eligible and the match outcome. Zero invitations: no animation, the real explanation is shown. `JourneyStrip` then shows real counts (sent, said yes, replied). Mati arrives with an envelope when the response count is higher than the count this tab last saw, and new answers are highlighted.
- **3 High-five**: `HighFive` plays only when this page sees a request change from open to resolved (also "Close recruitment").
- **For You**: Mati on the empty inbox, with unread invitations, and beside a submitted answer. **Me**: Umi sleeps under a blanket when Do not disturb is on (from `account.available`).
- State flags use `sessionStorage` only (`umate.delivery.<id>`, `umate.seen.<id>`).

## Honesty rules kept
Nothing says "read", "delivered" or "answered" unless the backend reports it. "Sent" is the invitation count; "Said yes" is acceptedCount; "Replied" is responseCount. Peers are anonymous "?" markers, never names.

## Limits
- Reduced motion: still poses, no choreography.
- Arms are short lobes, so poses are lifts and small swings, not full waves.
- Not done: Hackathon slot redesign and Ride page restyle beyond the shared tokens; deep CSS cleanup of old `.hero`/mint styles; no screenshot of the delivery moment against the real backend (checked in an isolated render and by the regression run).

## Asset checklist (one list)
Stand-ins drawn in SVG because the artwork has no such pose: closed happy eyes, closed sleeping eyes, small "o" mouth, envelope, blanket. Ideal transparent PNGs, same style and canvas as the originals:
1. Umi: eyes closed (happy), eyes closed (sleeping), mouth "o", both arms on a ledge, both arms holding an envelope, one arm raised (high-five).
2. Mati: arms holding an envelope, one arm raised, eyes open and surprised.
3. Props: paper envelope (soft 3D), small blanket, optional sprout-wiggle frames.
