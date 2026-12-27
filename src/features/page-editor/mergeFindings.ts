import type { Finding } from "@/lib/draft/checkReview";
import { wholeWords } from "@/lib/draft/wholeWords";
import { findFlags } from "./findFlags";
import type { Flag, StoryPart } from "./placeholderStory";

type Story = { parts: StoryPart[]; draftFlags: Flag[]; keptFlagIds: string[] };

function sameProblem(finding: Finding, flag: Flag, fromCode: boolean) {
    if (finding.partId !== flag.partId) return false;
    const insideFlag = wholeWords(finding.words).test(flag.words);
    const aroundFlag = wholeWords(flag.words).test(finding.words);
    return insideFlag || (aroundFlag && !fromCode);
}

export function mergeFindings(
    { parts, draftFlags, keptFlagIds }: Story,
    findings: Finding[],
    source: Flag["source"] = "ai",
    keepOpen = false,
) {
    const onPage = new Set(findFlags(parts, draftFlags).map((flag) => flag.id));
    const flags = draftFlags.filter(
        (flag) => keepOpen || flag.source !== "ai" || keptFlagIds.includes(flag.id) || !onPage.has(flag.id),
    );
    let found = 0;

    for (const finding of findings) {
        const shown = findFlags(parts, flags);
        if (shown.some((flag) => sameProblem(finding, flag, !flags.includes(flag)))) continue;

        const flag: Flag = { ...finding, id: `${finding.partId}:${finding.words}`, source };
        if (!findFlags(parts, [flag]).includes(flag)) continue;

        flags.push(flag);
        found++;
    }

    return { flags, found };
}
