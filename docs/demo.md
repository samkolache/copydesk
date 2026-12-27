# Demo script

A 5-minute path through Copydesk.

## Before you start

- [ ] Open the start screen in one tab and `/editor` in a second tab. `/editor` is the fallback.
- [ ] Have the backup recording open, in case the network fails.
- [ ] Do one full run, including a draft, to check that the API key works.
- [ ] Wait a minute after that run, so the rate limit starts fresh.

## The path

### 0:00 The problem (25 seconds)

**Say:** "A marketing writer gets a headline approved by her editor, then Legal rejects it. Copydesk can't make lawyers reply faster, but it can catch the avoidable problems before they see the copy."

### 0:25 Write a brief (25 seconds)

**Do:** On the start screen, keep **Newsroom post**. Fill in:

- Product name: `Aura Lamp`
- What is great about it? `A lamp that wakes you up gently`

Click **Write my draft**.

**Say:** "Two fields are enough. The writing rules live in Markdown files on the server, so a writer never has to write a prompt."

### 0:50 Watch it stream (40 seconds)

**Do:** Let the draft fill in.

**Say:** "Most lines start with a small tag, like a hash for the headline. That lets me show a line before the next one arrives, which I couldn't do with half a JSON object."

When the banner changes to **Tidying up the draft**, **say:** "Now the AI checks its own draft. It fixes its own rule breaks, and code throws away any fix that changes a number, a name or a quote."

**If the tidying is slow:** click **Stop**. The draft is kept, and **Checks** says some claims may be missing.

**If it's slow:** switch to the `/editor` tab and carry on from the next step. The quote there is written, so point to `[PRICE]` instead.

### 1:30 Accept the draft (25 seconds)

**Do:** Point to the quote, which is a placeholder in square brackets, and its card under **Fill in**. Point to **Confirm** below it, if it's there. Then click **Accept all**.

**Say:** "It didn't have a real quote, so it left a gap instead of making one up. It only asks me for what it can't know: blanks to fill in and claims to confirm. Everything here was only a suggestion until I accepted it."

### 1:55 Shorten one part (40 seconds)

**Do:** Click a paragraph, then **Shorten**. When it's ready, compare the two versions and click **Accept**. Click **Undo** to bring the original back.

**In `/editor`:** use the paragraph that starts "Take them out of the case". The opening paragraph says "best", a banned word, so a shorter version that keeps it can't be accepted.

**Say:** "My text doesn't change until I accept. Code checks the suggestion first, and if I edit the paragraph while the AI is working, the suggestion is marked out of date."

**If the suggestion fails a check:** **Accept** stays off, for example when a paragraph is cut to one sentence. Point out that the code check blocked it, then click **Reject** (or **Try another**, and accept or reject that one). **Send** stays off while a suggestion is open. After **Reject**, don't click **Undo**: the paragraph never changed, so it would undo **Accept all** instead.

**If the AI is down:** click **Reject** first if a suggestion is still open, then skip both this step and **Ask AI**, and spend longer on **Catch a problem**.

### 2:35 Ask AI for an edit (45 seconds)

**Do:** Click **Done** if a part is open, then click the **Ask AI** tab. Type `Make the second paragraph shorter` and click **Ask**. When the suggestion appears, read its reason and click **Accept**.

**Say:** "She asks in her own words. Claude doesn't change the page. It calls a tool with the part, the new text and a reason, and the server checks that the part exists and the text fits. Then it becomes the same kind of suggestion as Shorten."

**If Accept is off:** the suggestion failed a code check or is out of date. Click **Reject**. **Send** stays off while a suggestion is open, and the tab shows how many are, such as **Ask AI (1)**.

**If it answers without a suggestion, or fails:** nothing is open, so move on. If it's slow, click **Stop**.

### 3:20 Catch a problem (35 seconds)

**Do:** Click any paragraph and type `We empower people to sleep well.` at the end. Point to the new flag, then click **Use this**. Click **Done**.

**Say:** "This check is plain code. It's instant, it's free, and it gives the same answer every time."

### 3:55 The final check (25 seconds)

**Do:** Click **Send** with the blanks still in the story. While the button says **Checking…**, explain what it does. Then point to **Fix these before you send** and the cards under **Fill in**.

**Say:** "Send checks the whole story again, because I may have added something since the draft. The answer is fixed JSON, and the server drops any finding whose words aren't on the page. A blank always blocks. A claim is my call, so I can keep it."

**If the check is slow:** keep talking. The story is locked until the answer arrives.

**If the check fails:** point to the error and **Try again**. Nothing was sent.

### 4:20 Send (20 seconds)

**Do:** Fill in or delete each part under **Fill in**, and click **Use this** or **Keep mine** on the other cards. Click **Send** again, then point to the Sent banner and the summary.

**Say:** "Now nothing is open, so it's sent. The summary shows what the AI did and what I did."

**If there are too many cards, or the second check finds something new:** stop at the list. Say that the story can't go out until each one is dealt with.

### 4:40 Close (20 seconds)

**Say:** "The AI drafted, tidied its own words, reviewed and answered, and a person decided on every change. Next I'd save pages, so an editor and Legal can pick up the same story."

## If something fails

The `/editor` tab has its own story. Whenever you switch to it, click **Accept all** there first, or **Send** stays off.

| Problem | What to do |
|---|---|
| The tidying fails | Carry on. The draft is kept, and **Checks** says some claims may be missing. |
| The draft is slow or fails | Use `/editor`. Everything except **Rewrite with AI**, **Shorten**, **Ask AI**, **Review with AI** and **Send** works without the AI. If the final check fails, **Checks** shows an error with **Try again**, and nothing is sent. |
| "You've asked the AI for a lot in the last minute" | Use `/editor` until the wait is over. |
| No network | Run the app locally and use `/editor`, or play the backup recording. |

## Talking points

These are the only job description points recorded in the project's Linear tickets. The full list isn't there, so add the missing ones from the job description.

| Point | Source | Where the app shows it |
|---|---|---|
| Human in the loop | SAM-80 | **Accept**, **Reject**, **Accept all**, **Discard all** and **Undo** in the editor. The rules are in `storyReducer.ts`. |
| Structured outputs | SAM-84, SAM-93, SAM-95 | The cards marked **AI** in **Checks**, the final check on **Send**, and the fixes made while tidying the draft. The schema and validation are in `checkReview.ts`. |
| Conversational flows and tool use | SAM-85 | The **Ask AI** tab. The tool and its checks are in `checkEdits.ts`, and the history is built in `buildChatPrompt.ts`. |
