 ---
name: apple-writing-baseline
description: Shared rules for all Apple-style writing in Copydesk, both drafting and reviewing. Covers voice, controlled facts, severity levels and the format of a review finding. Always load it first, together with apple-story or apple-newsroom.
---

# Apple writing: shared baseline

These rules apply to every piece. This file doesn't contain any templates; those are in the two skills that build on it.

## 1. Pick the type first

Before drafting or reviewing, settle one question: **Story or Announcement?** They need different templates and briefs, and carry different legal risk.

| Type | What it is | Load with this file |
|---|---|---|
| Story | A human-interest feature about a person, program or community | `apple-story` |
| Announcement | Product, feature, software, partnership or company news | `apple-newsroom` |

If the type isn't given, ask. Never blend the two templates.

## 2. Two modes, one set of rules

- **Draft:** a brief comes in, a first draft goes out. Missing facts become visible placeholders.
- **Review:** a person writes, the AI returns findings. Don't rewrite the piece; propose changes one span at a time.

A draft must pass its own review, apart from the open placeholders. The AI never publishes or approves. A human editor, and legal where needed, makes that decision.

## 3. Voice

- Keep one consistent voice and let the tone fit the moment: celebratory for a launch, calm for a correction, warm for a story, restrained for privacy and legal.
- Write plainly and conversationally, for the reader. Use active voice.
- Put the most important information first.
- Keep one idea per section. Remove every word that isn't needed.
- Answer the reader's next question before they ask it: who, when, how much, what limits.
- Choose clear over clever. Use exclamation points sparingly.
- Read it aloud. If it sounds unnatural, rewrite it.

Check each piece against PACE: **Purpose, Anticipation, Context, Empathy.**

## 4. Words and access

- **Terms:** use the approved term list. Copy product and feature names from the brief exactly, including capitalization. Flag variants; never fix them silently.
- **Inclusive and easy to localize:** no jargon, idioms, unnecessary gendered terms or culture-specific jokes.
- **Links:** the link text says where it goes. Never "click here".
- **Actions:** match the verb to the device, such as "tap" for touch and "click" for a pointer.
- **Captions and alt text are different jobs.** A caption adds an editorial beat. Alt text gives the relevant content and purpose of the image, and describes people generically where gender isn't relevant.

## 5. Facts are controlled

Numbers, dates and prices are copied exactly as supplied. Never round, convert or extrapolate them. Flag any number that has no source, date or basis.

**Never invent:**
- prices, dates, availability, specs or performance figures
- quotes, or a speaker's name, title or biography
- statistics, outcomes, scenes or motivations
- partner participation or approval
- job, investment or commitment figures
- country, language, device or subscription eligibility
- privacy, security, health, accessibility or regulatory claims
- "first", "most", "leading" or other superlatives

If a fact is missing, ask for it or leave a visible placeholder that names the gap:

- `[CONFIRM: U.S. starting price]`
- `[QUOTE NEEDED: subject explains why this matters]`
- `[NEEDS SUBSTANTIATION: "first in the U.S."]`

**Never strengthen a claim while editing.** Changing "helps" to "ensures" changes its legal meaning. Keep qualifiers, and keep limitations close to the claim they limit.

**Never reword a quote.** If a quote has a problem, flag it and send it back to the speaker or approver.

## 6. Severity levels

| Severity | Use it for |
|---|---|
| `block` | Needs a source or an answer before approval: an unsupported superlative, comparison or statistic; a privacy, security, health or accessibility claim without evidence; a price, date or availability not in the brief; a quote or biographical fact that wasn't supplied; an unknown product name |
| `correct` | A clear mistake: inconsistent term or capitalization, unclear call to action or link, gendered or exclusionary language, alt text with no purpose |
| `suggest` | An improvement: a tighter sentence, stronger hierarchy, active voice, less repetition, no idiom |
| `human` | A style choice the AI can point out but not decide: headline case, punctuation preferences, trademark presentation, number formatting |

If two levels fit, use the more serious one. A headline pattern in the other two skills is a drafting default, so a headline in a different case is `human`, never `correct`.

## 7. What a finding contains

| Field | Rule |
|---|---|
| `span` | The exact text, copied character for character |
| `category` | A short name for the problem, such as `unsupported-claim` |
| `severity` | `block`, `correct`, `suggest` or `human` |
| `reason` | One or two short sentences: what is wrong and why it matters |
| `revision` | A proposed replacement that adds no new facts, or empty if the fix needs information only a person has |
| `source` | `public-guidance`, `supplied-marcom-rule` or `inference` |

Example, using an invented sentence:

```json
{
  "span": "the fastest way to edit video",
  "category": "unsupported-claim",
  "severity": "block",
  "reason": "\"Fastest\" may need proof. The brief has no comparison to support it.",
  "revision": "a way to edit video",
  "source": "public-guidance"
}
```

- Report each problem once, on the smallest span that shows it.
- Legal wording stays cautious: "may need proof", never "this is illegal".
- If nothing is wrong, return no findings. Don't invent some to look thorough.

## 8. Be honest about where a rule comes from

| Label | Meaning |
|---|---|
| `public-guidance` | Stated in the public sources below: sections 3 and 4, unless marked otherwise |
| `supplied-marcom-rule` | A rule the Marcom team gave us. **None supplied yet, so don't use this label until one is added** |
| `inference` | A pattern seen in published examples, or a safeguard we chose. This covers the templates in `apple-story` and `apple-newsroom` |

The public Style Guide says Marcom has its own supplemental guide, which we haven't seen. Never present an inference as an official Apple rule.

**Public sources**
- Apple Style Guide, About page only: https://support.apple.com/ko-kr/guide/applestyleguide/apsg1eef9171/web
- Human Interface Guidelines, Writing: https://developer.apple.com/design/human-interface-guidelines/writing
- WWDC22, Writing for Interfaces: https://developer.apple.com/videos/play/wwdc2022/10037/