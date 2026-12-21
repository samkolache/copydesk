import { parseDraft } from "@/lib/draft/parseDraft";
import DraftCard from "./draft-card/DraftCard";
import { sampleDraft } from "./draft-card/sampleDraft";

export default function PageEditor() {
    return (
        <DraftCard parts={parseDraft(sampleDraft)} />
    )
}
