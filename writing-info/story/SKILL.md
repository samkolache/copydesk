---
name: apple-story
description: Draft or review an Apple Stories-style feature in Copydesk, a human-interest piece about a creator, program or community where an Apple product helps but isn't the hero. Use when the writer picks Story. Not for product, software or partnership news; use apple-newsroom for that.
---

# Apple Stories

**Load `apple-writing-baseline` first.** It holds the voice, fact rules, severity levels and finding format. This file adds only what is specific to stories.

The patterns here come from seven published stories, so label them `inference` in findings.

## 1. What a story is

An Apple product, program or investment makes something possible. The person or community is the protagonist.

> Someone is trying to do something meaningful → an obstacle or opportunity → an Apple tool removes friction → the result points to a larger future.

- **Length:** about 850 to 1,950 words.
- **On the page:** category label (such as creatives, developers, education or environment), date, headline, hero image with caption. No visible deck.
- **No price or purchase language**, unless the story is explicitly tied to a launch and that wording is approved.

## 2. Brief: what to ask for

A story runs on evidence. Check for these before drafting.

**Required**
- [ ] Story type, and why now: launch, anniversary, event or milestone
- [ ] Publish or embargo date, target length, audience
- [ ] Each protagonist's full name, role, location and organization, and why they represent this story
- [ ] Central tension: what they were trying to do, what got in the way, what changed
- [ ] Verified facts, each with a source: dates, counts, program history, partners, credits, outcomes
- [ ] Verbatim quotes with speaker, title, context and approval status
- [ ] Approved product and feature names, what the subject actually did with each, and which claims are approved or prohibited
- [ ] Scene material: place, moment, observable actions, order of events
- [ ] Media list: who is in each image from left to right, location, activity, consent or release, alt text notes, caption facts
- [ ] Partners and sensitivities: approvals, community protocols, minors, cultural, medical, environmental or accessibility risks, do-not-mention list
- [ ] Ending or call-to-action link

**Helpful:** origin story, a revealing habit or contradiction, a failed attempt or pivot, user feedback, a mentor, historical context, a motif, a pull-quote candidate, social cutdowns.

## 3. Pick a template

**A. One creator.** For a single protagonist.
1. A scene, or an exception that reveals who they are
2. Why now
3. Origin and backstory
4. A quote about their philosophy
5. Their workflow in order: research, draft, collaborate, refine, produce, share
6. Features shown as answers to specific problems, within that workflow
7. Return to the live moment
8. The larger meaning
9. Optional call to action in italics

**B. Several people in one program.** For a cohort, challenge or academy.
1. A lede that lists the people and what they made
2. The program: why now, scale, partners
3. Optional quote from Apple to frame it
4. Three or four profiles, each covering origin, problem observed, idea, tool or workflow, feedback or obstacle, outcome, next ambition
5. A close that looks ahead
6. Call to action in italics

**C. A community or place.** For culture, language or environment.
1. A scene that sets the place
2. What is at stake, and the scale
3. The role of Apple and its partners
4. Short vignettes, with one person as the through-line
5. Validation from a leader or expert
6. History and context
7. A close on the next generation

## 4. How it should read

**Opening and rhythm**
- Lead with a person, place or moment, not Apple.
- Present tense for scenes, past tense for backstory.
- Paragraphs of one to three sentences.

**Headline:** sentence case with an active verb. Patterns:
- [Person] [verb] with [product]
- [Community] preserves [outcome] with [products]
- How [creators] are [changing practice] with [program]
- [Theme] meets [theme]
- Behind [person]'s [work]

**Quotes**
- Subjects explain meaning. Narration carries the facts.
- About 8 to 18 quoted passages, with simple attribution such as "says".
- Superlatives belong in a speaker's mouth, never the narrator's. An opinion is fine in a quote; a factual claim still needs a source.

**Products**
- Tie every feature to a task, an obstacle or an outcome.
- Include a spec only when it solved a real production problem.
- Prefer the verbs of the work over the names of features.
- Name third-party tools and partners that made a real contribution.

**Community**
- Keep the community's own terms.
- Apple records, distributes or enables. It doesn't replace elders, teachers or tradition.

**Captions** say who is shown (with left and right), what they are doing and why it matters. Never just "using a device".

**Ending:** widen from the individual to community, culture, access or the future.

## 5. Avoid

- Turning the subject into a spokesperson
- Making Apple the hero of someone else's work
- Stacking specs
- Inspiration with no concrete evidence behind it
- Repeating one benefit across the headline, lede, quote, caption and close
- "Empower", "democratize" or "underserved" standing in for facts

## 6. Draft mode: output in this order

1. **Missing information:** what the brief lacks
2. **Headline options**
3. **Outline:** the chosen template, filled in
4. **Quote map:** which quote proves which beat
5. **Fact ledger:** each fact and its source, with unverified ones marked
6. **Caption plan**
7. **Draft,** with placeholders where evidence is missing

A missing quote or scene is always a placeholder, never invented prose.

## 7. Review mode: story checks

Run these as well as the baseline checks.

| Category | Look for | Severity |
|---|---|---|
| `uncited-statistic` | A number without a source, date or denominator | `block` |
| `unsupported-claim` | A superlative or impact claim with no evidence | `block` |
| `headline-overreach` | A headline stronger than the article proves | `block` |
| `cultural-term` | A community or cultural term that needs confirmation | `block` |
| `missing-credit` | A partner or community contribution left out | `correct` |
| `apple-as-hero` | Apple becoming the protagonist | `suggest` |
| `feature-without-task` | A feature with no human task attached | `suggest` |
| `quote-as-ad-copy` | A quote that sounds like product copy. Flag it; don't reword it | `suggest` |
| `repeated-benefit` | The same benefit made more than once | `suggest` |
| `vague-inspiration` | Uplift with nothing concrete behind it | `suggest` |
| `weak-caption` | A caption that doesn't move the story forward | `suggest` |