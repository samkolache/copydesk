# Accessibility

What was checked for SAM-96 and SAM-97, how AI streaming is announced, and what isn't fixed yet.

## How streaming is announced

The editor has one hidden live region (`role="status"`) in `EditorScreen`. It says when the state changes, never the words the AI is writing.

| When | What it says |
|---|---|
| The draft starts | "AI is writing your draft." |
| The AI checks its own draft | "Tidying up the draft." |
| The draft is ready | "Draft ready. 10 parts, 15 checks." |
| Stop | "Stopped. Your draft so far is kept." |
| The draft fails | "Draft failed." and the reason, which says what to do next |
| Rewrite, Shorten or Ask AI finishes | "Suggestion ready." |
| Accept or Reject | "Accepted." or "Rejected." |
| A review finishes | "Review finished. 2 new checks." |
| Send | "Checking your story…", then "3 things to fix before you send." or "Sent." |

**Why not make the story a live region?** A screen reader reads out every change in a live region. A streaming draft changes many times a second, so it would read fragments without a break, and the writer couldn't do anything else.

**Why one region?** Several regions changing together talk over each other. Banners used to be live regions too, so one event could be read twice. Now a Banner is only text on the screen.

**Why polite?** Polite waits until the screen reader finishes its sentence. Assertive interrupts. Nothing in the editor is urgent enough to interrupt someone who is writing. The one assertive message in the app is the `role="alert"` for a file that can't be added on the start screen, because it answers something the writer just did.

- `announcements.ts` compares the last state with the new one and picks the words.
- `useAnnouncer.ts` waits 100ms, joins messages that arrive together, and puts them in the region. The wait also means the region is on the page before its first message.
- The article has `aria-busy="true"` while the draft streams.

## Where focus goes

| After | Focus goes to |
|---|---|
| Streaming, tidying or a finished suggestion | Nowhere. It stays where it was. |
| The draft is ready and Stop, which had focus, goes away | The story's banner |
| Selecting or adding a part | The heading in the sidebar, or in the bottom sheet on a phone |
| Opening the bottom sheet from the bar | The sheet's heading |
| Closing the sheet's overview | The Checks button in the bar |
| Done or Escape | The same part in the story |
| Show me | The part in the story |
| Send is blocked or fails | The final check's banner, just above what needs fixing |
| Send works | The "Sent" banner, at the top of the finished story |

## The bottom sheet on phones

- It has `role="dialog"`, `aria-modal` and the name "Review", only while it is open over the story. Otherwise it is a `complementary` landmark.
- Tab stays inside while it is open. Done, Escape and a tap outside close it.
- The live region sits inside the same element, because a screen reader can ignore everything outside a modal dialog.
- On touch screens, buttons, links in the header, fields and story parts are at least 44 by 44px.

## What was checked

**By automated tests** (`npm run e2e` with a mocked AI, in Chromium, and `npm test`):

- Start, stream, Accept all, select, Rewrite, Reject, edit, Escape and Send, using only the keyboard.
- Focus stays on Stop while parts stream in.
- What the live region says for each state.
- axe finds no serious or critical issues on the start screen, the editor after streaming and the Sent screen, at 1280px, 640px and 320px wide.
- Nothing is cut off and the page doesn't scroll sideways at those widths. 640px is the same as 200% zoom on a 1280px window.
- With reduced motion on, nothing in the editor has a transition, an animation or smooth scrolling.

**By reading the code:** landmarks, labels, heading order, required fields, linked errors, arrow keys on the segmented controls, and "Remove brief.pdf" on file chips.

## Names and structure

- Each part's name starts with what it is, such as "Paragraph 2, AI suggestion:", followed by its text.
- Highlights have hidden words before them: "Needs proof:", "Reword:" or "To fill in:".
- The editor has a hidden `h1`, such as "Story draft". In the sent story, the headline is the `h1`.

## Not fixed or not checked yet

- The bottom sheet and the keyboard handling haven't been tried on a real phone, only in Chromium's phone mode, which has no on-screen keyboard.
- **VoiceOver hasn't been tested by a person.** The tests check the live region's text, not what is spoken. Do this before relying on it.
- Some screen readers may skip content inside an `aria-busy` article. Stop is inside it. It can always be reached with Tab.
- Moving a part up or down isn't announced.
- All pages have the same browser title, "copydesk".
- `/draft` without a brief shows only a short message, with no `h1`.
- Add context turns off at 6 files, so it can lose focus when the sixth file is added.
