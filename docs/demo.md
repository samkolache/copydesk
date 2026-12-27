# Demo script

A 5-minute path through Copydesk.

## Before you start

- [ ] Open the start screen in one tab and `/editor` in a second tab. `/editor` is the fallback.
- [ ] Have the backup recording open, in case the network fails.
- [ ] Do one full run, including a draft, to check that the API key works.
- [ ] Wait a minute after that run, so the rate limit starts fresh.

## The path

### 0:00 The problem (30 seconds)

**Say:** "A marketing writer gets a headline approved by her editor, then Legal rejects it. Copydesk can't make lawyers reply faster, but it can catch the avoidable problems before they see the copy."

### 0:30 Write a brief (30 seconds)

**Do:** On the start screen, keep **Newsroom post** and **AI writes a draft**. Fill in:

- Product name: `Aura Lamp`
- What is great about it? `A lamp that wakes you up gently`

Click **Write my draft**.

**Say:** "Two fields are enough. The writing rules live in Markdown files on the server, so a writer never has to write a prompt."

### 1:00 Watch it stream (45 seconds)

**Do:** Let the draft fill in.

**Say:** "Most lines start with a small tag, like a hash for the headline, and a plain paragraph has none. That lets me show a line before the next one arrives, which I couldn't do with half a JSON object. The key stays on the server."

**If it's slow:** switch to the `/editor` tab and carry on from the next step. The quote there is written, so point to `[PRICE]` instead.

### 1:45 Accept the draft (30 seconds)

**Do:** Point to the quote, which is a placeholder in square brackets, and its card in **Checks**. Click **Accept all**. This also starts the AI review, which runs while you do the next steps.

**Say:** "It didn't have a real quote, so it left a gap instead of making one up. Everything here was only a suggestion until I accepted it."

### 2:15 Shorten one part (45 seconds)

**Do:** Click a paragraph, then **Shorten**. When it's ready, compare the two versions and click **Accept**. Click **Undo** to bring the original back.

**In `/editor`:** use the paragraph that starts "Take them out of the case". The opening paragraph says "best", a banned word, so a shorter version that keeps it can't be accepted.

**Say:** "My text doesn't change until I accept. Code checks the suggestion first, and if I edit the paragraph while the AI is working, the suggestion is marked out of date."

**If the suggestion fails a check:** **Accept** stays off, for example when a paragraph is cut to one sentence. Point out that the code check blocked it, then click **Reject** (or **Try another**, and accept or reject that one). **Send** stays off while a suggestion is open. After **Reject**, don't click **Undo**: the paragraph never changed, so it would undo **Accept all** instead.

**If the AI is down:** click **Reject** first if a suggestion is still open, then skip this step and spend longer on the next one.

### 3:00 Catch a problem (45 seconds)

**Do:** In the same paragraph (or click any paragraph if you skipped the last step), type `We empower people to sleep well.` at the end. Point to the new flag, then click **Use this**. Click **Done**.

**Say:** "This check is plain code. It's instant, it's free, and it gives the same answer every time."

### 3:45 Show the AI review (30 seconds)

**Do:** In **Checks**, point to a card marked **AI** and read its reason. Click **Use this**, or **Keep mine** if it has no suggestion.

**Say:** "Code can't judge whether a claim needs proof, so AI does. It answers in a fixed JSON format, and the server drops any finding whose words aren't on the page."

**If there are no AI cards:** if the review is still running or failed, move on. **Send** doesn't wait for it. If it found nothing, say that an empty list is a valid answer.

### 4:15 Send (20 seconds)

**Do:** Click **Send**. Point to the summary, including the facts that still need filling in.

**Say:** "Send stays off until every suggestion is accepted or rejected. The summary shows what the AI did and what I did."

### 4:35 Close (25 seconds)

**Say:** "Next is a chat that proposes edits. A person will still decide on every change."

## Steps to add later

- **Ask AI chat (SAM-85):** not built. Add its step after "Shorten one part".

When it's built, update the close too, and trim other steps to stay at 5 minutes.

## If something fails

The `/editor` tab has its own story. Whenever you switch to it, click **Accept all** there first, or **Send** stays off.

| Problem | What to do |
|---|---|
| The draft is slow or fails | Use `/editor`. Everything except **Rewrite with AI**, **Shorten** and the AI review works without the AI. If the review fails, **Checks** shows an error, and you can carry on. |
| "You've asked the AI for a lot in the last minute" | Use `/editor` until the wait is over. |
| No network | Run the app locally and use `/editor`, or play the backup recording. |

## Talking points

These are the only job description points recorded in the project's Linear tickets. The full list isn't there, so add the missing ones from the job description.

| Point | Source | Where the app shows it |
|---|---|---|
| Human in the loop | SAM-80 | **Accept**, **Reject**, **Accept all**, **Discard all** and **Undo** in the editor. The rules are in `storyReducer.ts`. |
| Structured outputs | SAM-84 | The cards marked **AI** in **Checks**. The schema and validation are in `checkReview.ts`. |
| Conversational flows and tool use | SAM-85 | Planned, so there's nothing to show yet. |
