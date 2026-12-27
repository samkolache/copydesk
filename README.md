# Copydesk

Copydesk is an AI copy tool for marketing writers: AI drafts a page from a short brief, and Copydesk flags brand and legal problems while the writer edits. Nothing the AI writes is kept until a person accepts it, so copy reaches editors and lawyers with fewer avoidable problems.

![The Copydesk editor. A press release for made-up earbuds is on the left, with risky claims underlined. The sidebar on the right has Accept all, Discard all and a list of checks.](docs/editor.png)

## Run it

You need Node 20.9 or later and an API key for the Claude API.

1. Install the packages:

   ```bash
   npm install
   ```

2. Create a file called `.env.local` in the project root with one variable:

   ```bash
   ANTHROPIC_API_KEY=your-key-here
   ```

   Only the server reads the key. Git ignores this file, so the key stays out of the repo.

3. Start the app:

   ```bash
   npm run dev
   ```

| Page | What it does |
|---|---|
| [localhost:3000](http://localhost:3000) | Start screen. Fill in a brief and AI writes a draft. |
| [localhost:3000/editor](http://localhost:3000/editor) | The editor with a sample story. It calls the AI only if you click **Review with AI**, **Rewrite with AI** or **Shorten**, **Send**, or use the **Ask AI** tab. |

## Folder layout

| Folder | What's in it |
|---|---|
| `src/app` | Pages, and the four AI routes: `api/draft`, `api/rewrite`, `api/review` and `api/chat` |
| `src/features` | The screens: `start` (brief form) and `page-editor` (story card, sidebar and the story reducer) |
| `src/components` | Shared UI, such as Button, Card, Badge and Banner. They know nothing about stories. |
| `src/hooks` | `useDraftStream`, which asks for a draft and reads it as it arrives |
| `src/lib/draft` | The AI logic without any UI: building prompts, reading the stream, parsing, checks, rate limits and logs |
| `src/styles` | Design tokens for colour, type and spacing |
| `writing-info` | The skill files: Markdown writing rules that become the system prompt |

## Architecture

```mermaid
flowchart TB
    subgraph browser["Browser"]
        form["Brief form"]
        reader["Stream reader and parser"]
        checks["Code checks"]
        tidy["Draft cleanup<br/>safe fixes only"]
        story["Story reducer<br/>suggestions, edits, undo"]
        person["Person<br/>accepts or rejects"]
        chat["Ask AI chat"]
    end

    subgraph server["Next.js routes (server only)"]
        limit["Rate limit and input checks"]
        prompt["Prompt builder"]
        skills["Skill files<br/>writing-info"]
        relay["Stream relay"]
        validate["Review validation"]
        tools["Tool call validation"]
    end

    claude["Claude API"]

    form -->|"POST /api/draft"| limit
    story -->|"POST /api/rewrite"| limit
    tidy -->|"POST /api/review<br/>new draft and brief"| limit
    story -->|"POST /api/review<br/>Review with AI, and Send"| limit
    chat -->|"POST /api/chat"| limit
    limit --> prompt
    skills --> prompt
    prompt -->|"cached system prompt and messages"| claude
    claude -->|"text, as it is written"| relay
    relay -->|"one JSON event per line"| reader
    reader -->|"finished draft"| tidy
    tidy -->|"suggestions and claims to confirm"| story
    claude -->|"findings as JSON"| validate
    validate -->|"checked findings"| tidy
    validate -->|"checked findings"| story
    story <-->|"text in, flags out"| checks
    story <--> person

    reader -->|"reply text"| chat
    claude -->|"suggest_edit calls"| tools
    tools -->|"checked edits, as suggestions"| story
```

## How the AI part works

### Writing a draft

1. The form sends the brief, and any attached text files or images, to `/api/draft`.
2. The route checks the input and the rate limit. It then builds the system prompt from the shared writing baseline, the rules for the chosen type (newsroom post or story) and the draft instructions.
3. Claude writes one element per line. Most start with a short tag, such as `# ` for the headline or `> ` for a quote; a plain paragraph has none.
4. The route passes the text on as it arrives, one JSON event per line. Each event is `text`, `done` or `error`, so the browser can tell a finished draft from a dropped connection.
5. `parseDraft` turns the tagged lines into parts, and the page fills in as Claude writes.
6. The AI checks its own draft once (see below).
7. Every part is then a suggestion. The writer accepts, rejects or edits each one.

If Claude doesn't have a fact, such as a price or a name, it leaves a labelled placeholder. That becomes a "To fill in" or "Legal" flag.

### Cleaning up the draft

When a draft finishes, the page says "Tidying up the draft" and sends it to `/api/review` with the brief and any attached files. That's one more AI call per draft. The same answer covers two jobs:

- **Fix:** rule breaks the AI made, such as a banned word or hype. Each one comes with replacement words, so there's no second call. `tidyDraft` swaps them in.
- **Confirm:** claims that need proof, or that the AI made up because they aren't in the brief. These become flags for the writer.

Code checks each fix before using it. `keepsFacts` throws away one that changes a placeholder, number, name, quote or limit such as "up to". A fix that breaks another rule or reads badly is thrown away too. The original words then stay. A banned word or hype still gets a flag, but a style point that's only a matter of taste is dropped, so the writer never sees the AI quibbling with its own draft. **Review with AI** still shows style points, because she asked for them.

The writer can click **Stop**, and the check gives up after 30 seconds. If it stops or fails, the draft is kept as it was, and **Checks** says that some claims may be missing. A draft that was stopped, cut off or refused isn't checked at all.

The **Checks** tab groups what's left: **Fill in**, **Confirm**, and **Reword** for wording problems.

### Rewriting one part

**Rewrite with AI** and **Shorten** send the chosen part to `/api/rewrite`, with the rest of the page as context. The result appears next to the original. **Accept** works only if:

- the AI finished writing
- the result passes the code checks
- the part hasn't changed since the writer asked

### AI review

**Review with AI** in the **Checks** tab sends the story to `/api/review`. **Accept all** only accepts. It never starts a review.

- **Structured output:** the request includes a JSON schema, so Claude answers with a list of findings instead of prose. Each one has the part, the exact words, a type (legal, brand or style), a reason and sometimes a suggestion.
- **Validation:** `checkReview` checks the answer on the server. If the JSON can't be read, the whole review fails with an error. A finding is dropped if its words aren't in that part.
- **Same cards:** findings join the flags from the code checks, with an **AI** label. `mergeFindings` skips any that repeat a flag already there.

A review never changes the story. When a part's text changes, by typing or by accepting AI text, its open AI flags are dropped, because they were about the old words. **Undo** brings them back.

**What's changed:** the reducer remembers the text that came from the AI or was in the last review. Any other text counts as the writer's change, so **Checks** can say "You've changed 1 paragraph since the last review". Undoing a change takes it out of the count, and AI text accepted as it is never counts.

### The final check on Send

The writer may have added or removed things since the last review, so **Send** sends the whole story to `/api/review` once more. It uses the same route, schema and flag cards as **Review with AI**. The story is locked and the button says "Checking…" until the answer arrives. Then the reducer adds the findings to the code checks and decides:

- **Anything open:** the story isn't sent. **Checks** says "Fix these before you send" and lists what's left.
- **Nothing open:** the story is sent.
- **The check failed:** the story isn't sent, and **Checks** shows the error with **Try again**.

An unfilled `[blank]` always blocks, so its card has no **Keep mine**. Any other flag can be kept, and a kept flag doesn't block. The summary counts a flag as fixed only if she clicked **Use this** or **Keep mine**.

### Ask AI chat and tool use

The **Ask AI** tab sends the question, the current story and the conversation so far to `/api/chat`. The API keeps no memory between requests, so the history goes along each time.

- **Tool use:** Claude has one tool, `suggest_edit(partId, newText, reason)`. It calls the tool to change the story, and answers a question in plain text.
- **Validation:** the reply streams as text. When it ends, `checkEdits` checks each tool call on the server. The part must exist, the text must fit that part's limit, and each part gets one edit. Anything else is left out, with a message in the chat.
- **Same suggestions:** each edit becomes a suggestion through the same code as **Rewrite with AI**, so **Accept**, **Reject**, **Undo**, the code checks and the out-of-date check all work the same way. **Send** stays off while one is open.
- **History:** the browser keeps the conversation in the story reducer. The next request also tells Claude whether each edit was accepted.

The chat can only change the text of a part that's already there. It can't add, move or delete parts. The writer does that herself, with the **Add** buttons under the story and the buttons in each part's editor.

### Checks

The checks are plain code, so they don't cost an AI call. `findFlags` runs again on every edit and finds banned words and unfilled placeholders. `checkSuggestion` checks each rewrite and chat edit for things like extra formatting, banned words and paragraph length.

### Keeping it safe and cheap

- **Rate limits:** each visitor can ask for 5 drafts, 10 rewrites, 5 reviews and 10 chat questions a minute. Cleaning up a draft and the final check on **Send** both count as reviews. The count is kept in memory, so each server instance has its own.
- **Size limits:** the brief (product name and details together) can be at most 50,000 characters, both for a draft and for its cleanup. Both routes use `maxBriefLength` in `readBrief.ts`, and check it before calling the AI. The story in a review request can be at most 50,000 characters. In the chat, a question can be at most 1,000 characters and the story 50,000. The browser sends the latest 20 exchanges, up to 40,000 characters, and the server turns away anything bigger.
- **Prompt caching:** the system prompt is marked for caching, because the skill files are long and rarely change.
- **Logs:** the server logs token counts, stop reasons and error types. It never logs the copy, the brief, the chat or the key.

## Decisions

### Why tags for streaming, but JSON for review?

A draft is long, so the writer should see it as it's written. A tagged line can be shown before the next one arrives, but half a JSON object can't be parsed. A review is different: code needs every field to be there before it can use a finding, and there's nothing useful to show halfway. So the review uses JSON.

The schema guarantees the shape of the answer, not that it's true. Claude can still name a part that doesn't exist or misquote the copy, and an answer can be cut off. That's why the server checks it too.

### Why does AI fix its own mistakes, but never the writer's?

The writer hasn't seen or approved the AI's words yet, so fixing them first saves her a pointless task. Her own words are her decision, so the AI only suggests. A made-up claim is different: AI can't know if it's true, so she has to confirm it.

### Why does a person accept every change?

The writer is responsible for the copy, and AI can be confidently wrong. AI text is marked as a suggestion, **Send** stays off until each one is accepted or rejected, and **Undo** can reverse a change to the text.

### Why code checks plus AI checks?

Code is best for rules with a clear answer, such as a banned word or a missing price. It's instant, free and gives the same answer every time. It can't judge whether a claim needs proof or a quote sounds made up. The AI review covers that, and the code checks still run on every edit.

### Why made-up products?

Northfold and its products don't exist. No one can mistake the sample copy for a real announcement, and the demo never puts false claims in a real company's mouth.

## Tests

| Command | What it runs |
|---|---|
| `npm test` | Unit and component tests with Vitest and Testing Library. No test calls the real AI. |
| `npm run e2e` | Playwright in Chromium. For now it's one test that the home page loads. |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |

Tests sit next to the code they cover. The most important ones are for the reducer (`storyReducer.test.ts`), the parser (`parseDraft.test.ts`), the checks (`checkDraft.test.ts` and `findFlags.test.ts`), and the draft cleanup (`tidyDraft.test.ts` and `keepsFacts.test.ts`).

## Not built yet

- Saving pages. A refresh loses your work and the chat, and the pages on the start screen are samples.
- Uploading images. **Image** adds a placeholder box with a caption.
- Separate editor and legal approval steps. **Send** shows the final story, but doesn't send it to anyone.

## Demo

See the [5-minute demo script](docs/demo.md).
