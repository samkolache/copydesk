---
name: apple-newsroom
description: Draft or review an Apple Newsroom-style announcement in Copydesk, either an Update (product, feature or software availability) or a Press Release (partnership, manufacturing or corporate news). Use when the writer picks Announcement or Newsroom. Not for human-interest features; use apple-story for those.
---

# Apple Newsroom announcements

**Load `apple-writing-baseline` first.** It holds the voice, fact rules, severity levels and finding format. This file adds only what is specific to announcements.

The patterns here come from five published announcements, so label them `inference` in findings. None was a flagship hardware launch. For one of those, ask a person where quotes and pricing belong.

## 1. Pick the sub-type

| | Update | Press Release |
|---|---|---|
| **Use for** | Product, feature or software availability | Partnership, manufacturing or corporate news |
| **Dateline** | None | Yes, in caps |
| **Opens with** | "Today…" or "Available today…" | "…today announced…" |
| **Quotes** | None | Apple first, partner second |
| **Pricing and Availability block** | Yes | No |
| **Forward-looking disclaimer** | Only if legal asks for one | Yes, if future plans or investment are stated |
| **Length** | About 650 to 1,300 words | About 300 to 550 words, plus disclaimer |

If it isn't clear which one applies, ask.

## 2. Brief: structured fields, not a text box

A headline alone isn't enough to draft from. That is how an AI ends up inventing a price.

**Always required**
- [ ] Sub-type: Update or Press Release
- [ ] Publish date and time, and any embargo
- [ ] The news in one sentence
- [ ] Exact product, feature and partner names
- [ ] What changed, and who it is for
- [ ] Two to four benefits, each with its proof or spec
- [ ] Availability: date, channels, regions
- [ ] Eligibility: devices, OS, subscription, languages, beta status
- [ ] Limitations: what it does not do, and where it is not available
- [ ] Approvers: product, PR, legal, plus partner or finance if relevant
- [ ] Do-not-say and confidential list

**Also required for a product update**
- [ ] Table of SKUs with price, finishes and countries
- [ ] Compatibility facts
- [ ] Privacy and data flow
- [ ] Support links and how-to steps

**Also required for a software bundle**
- [ ] Device, language and region for each feature
- [ ] Usage limits and terms wording
- [ ] Features still held back in beta

**Also required for a partnership or manufacturing release**
- [ ] Financial commitments, investment and job figures
- [ ] Timeline and facilities
- [ ] Context figures for the wider program
- [ ] Stock tickers
- [ ] Both approved quotes, with exact names and titles

**Optional:** product lineage, images with captions and alt text, example prompts, third-party partners. For a Press Release without a final quote, talking points marked as unapproved.

## 3. Template: Update

1. **Headline.** Patterns: [Service] introduces [Feature] · [Product] available starting today · Apple expands [Feature]
2. **Dek.** Does the precise work: names exactly what is shipping, even if it is only part of what the headline suggests
3. **Lede.** What, who it is for and who is eligible
4. **Lineage or context**
5. **Features.** Sections with headings, or bullets that open with a bold benefit
6. **Privacy,** if any data is involved
7. **Pricing and Availability,** as bullets
8. **Numbered footnotes,** for narrow exceptions only

**Pricing and Availability is really an eligibility block.** Cover each one that applies:
- Starting price, with its country, such as "starts at [price] (U.S.)"
- Finishes, and countries for each SKU
- Where to get it
- Subscription needed
- Minimum device and OS
- Languages
- Beta status
- Regional or regulatory exclusions, such as the EU
- Usage limits and age limits

## 4. Template: Press Release

1. **Headline**
2. **Dateline** in caps: the headquarters city or cities, plus tickers if the news is financial
3. **Lede** with "today announced" and the headline number
4. **Details:** what, where, timeline, investment, jobs
5. **Strategic context:** the standing commitment or program this belongs to
6. **Quotes:** Apple executive first, partner second
7. **Forward-looking statements disclaimer,** if future plans or investment are stated. Use wording supplied by legal, or `[LEGAL: disclaimer needed]`

Leave out company boilerplate and media contacts. The web format in the examples doesn't carry them, unlike a standard wire release.

## 5. Writing and legal rules

**Benefits:** bold feature name → what it can do → what the user gets, as in "lets users…". Use a spec only when the spec is the benefit.

**Superlatives** need a category, a place or a time, as in "first [technology] production in the U.S." Never a bare "best". Every claim traces to a field in the brief, or gets `[NEEDS SUBSTANTIATION]`.

**Privacy absolutes,** such as "never accessible" or "not even Apple", need both:
1. a named mechanism: end-to-end encryption, on-device processing or Private Cloud Compute
2. legal approval

**Quotes** carry opinion and values only. No new facts, prices or dates. Each needs an exact name, title and approval status.

**Relative dates,** such as "today", "next week" or "early 2027", are tied to the scheduled publish date. If that date moves, flag every relative date again.

**Future statements,** such as plans, expected production or investment intentions, always go to legal. The AI raises the flag. It never decides that a disclaimer isn't needed.

**Add a footnote** when the claim involves:
- minimum compatibility, or a required accessory
- beta status
- language or region limits
- a subscription
- something a third party provides
- usage or age limits
- a regulatory exclusion
- health insights, with no medical claims

## 6. Draft mode: output in this order

1. **Missing information:** required fields the brief lacks
2. **Draft,** using the template, with a placeholder for every gap
3. **Claims check:** each claim and the brief field that supports it
4. **For legal:** future statements, privacy absolutes and superlatives

## 7. Review mode: announcement checks

Run these as well as the baseline checks.

| Category | Look for | Severity |
|---|---|---|
| `missing-availability` | Availability news with no Pricing and Availability block | `block` |
| `missing-eligibility` | A feature claim that doesn't say who can use it | `block` |
| `unsupported-claim` | A superlative without scope or proof | `block` |
| `unapproved-quote` | A quote without approval | `block` |
| `future-claim` | A future statement not sent to legal | `block` |
| `privacy-absolute` | An absolute privacy claim without a named mechanism and legal approval | `block` |
| `headline-overreach` | A headline that promises more than the dek or lede delivers | `block` |
| `date-mismatch` | A relative date that doesn't match the publish date | `block` |
| `fact-in-quote` | A new fact, price or date inside a quote | `block` |
| `wrong-template` | Parts from the other sub-type, such as a dateline or quote in an Update | `suggest` |