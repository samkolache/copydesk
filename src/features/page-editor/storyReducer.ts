import type { RewriteTask } from "@/lib/draft/buildPartPrompt";
import type { DraftKind } from "@/lib/draft/buildPrompt";
import type { SuggestedEdit } from "@/lib/draft/checkEdits";
import type { Finding } from "@/lib/draft/checkReview";
import { checkSuggestion } from "./checkSuggestion";
import { findFlags, isBlank, partFields } from "./findFlags";
import { mergeFindings } from "./mergeFindings";
import type { Flag, PartKind, StoryPart } from "./placeholderStory";
import { tidyDraft } from "./tidyDraft";
import { wholeWords } from "@/lib/draft/wholeWords";

export type PartField = (typeof partFields)[number];

export type AddedKind = Extract<PartKind, "paragraph" | "quote" | "image">;

export type MoveDirection = "up" | "down";

export type Rewrite = {
    partId: string;
    task: RewriteTask | "chat";
    kind: DraftKind;
    source: StoryPart;
    text: string;
    editId?: string;
    reason?: string;
} & ({ status: "writing" | "done" | "stopped" } | { status: "error"; message: string });

export type Review =
    | { status: "idle" }
    | { status: "running"; parts: StoryPart[] }
    | { status: "done"; found: number }
    | { status: "error"; message: string };

export type SendCheck = { status: "idle" | "running" | "blocked" } | { status: "error"; message: string };

export type ChatEdit = SuggestedEdit & { id: string; partName: string; accepted: boolean };

export type Exchange = {
    question: string;
    kind: DraftKind;
    sources: StoryPart[];
    reply: string;
    edits: ChatEdit[];
    skipped: string[];
} & ({ status: "answering" | "done" | "stopped" } | { status: "error"; message: string });

type KnownText = Record<string, string[]>;

type Step = { accepted: number; editedPartId?: string; fixedPartId?: string; droppedFlags?: Flag[] };

export type StoryState = {
    parts: StoryPart[];
    draftFlags: Flag[];
    keptFlagIds: string[];
    selectedPartId: string | null;
    past: StoryPart[][];
    steps: Step[];
    typingIn: string | null;
    rewrites: Rewrite[];
    review: Review;
    chat: Exchange[];
    addedCount: number;
    isTidying: boolean;
    knownText: KnownText;
    sendCheck: SendCheck;
    sent: boolean;
};

export type StoryAction =
    | { type: "load"; parts: StoryPart[]; flags: Flag[]; cutOff: boolean; tidy?: boolean }
    | { type: "tidyDone"; findings: Finding[]; kind: DraftKind }
    | { type: "tidyStop" }
    | { type: "clear" }
    | { type: "select"; partId: string }
    | { type: "edit"; partId: string; field: PartField; value: string }
    | { type: "close" }
    | { type: "accept"; partId: string }
    | { type: "reject"; partId: string }
    | { type: "useSuggestion"; flagId: string }
    | { type: "keep"; flagId: string }
    | { type: "acceptAll" }
    | { type: "discardAll" }
    | { type: "add"; kind: AddedKind }
    | { type: "move"; partId: string; direction: MoveDirection }
    | { type: "delete"; partId: string }
    | { type: "undo" }
    | { type: "rewriteStart"; partId: string; task: RewriteTask; kind: DraftKind }
    | { type: "rewriteText"; text: string }
    | { type: "rewriteDone" }
    | { type: "rewriteStop" }
    | { type: "rewriteError"; message: string }
    | { type: "rewriteAccept"; partId: string }
    | { type: "rewriteReject"; partId: string }
    | { type: "chatAsk"; question: string; kind: DraftKind }
    | { type: "chatText"; text: string }
    | { type: "chatDone"; edits: SuggestedEdit[]; skipped: string[] }
    | { type: "chatStop" }
    | { type: "chatError"; message: string }
    | { type: "reviewStart" }
    | { type: "reviewDone"; findings: Finding[] }
    | { type: "reviewError"; message: string }
    | { type: "sendStart" }
    | { type: "sendDone"; findings: Finding[] }
    | { type: "sendError"; message: string }
    | { type: "backToEditing" };

export const emptyStory: StoryState = {
    parts: [],
    draftFlags: [],
    keptFlagIds: [],
    selectedPartId: null,
    past: [],
    steps: [],
    typingIn: null,
    rewrites: [],
    review: { status: "idle" },
    chat: [],
    addedCount: 0,
    isTidying: false,
    knownText: {},
    sendCheck: { status: "idle" },
    sent: false,
};

const allowedWhileChecking: StoryAction["type"][] = ["sendDone", "sendError", "load", "clear"];

const tidyStoppedMessage =
    "The AI didn’t finish checking this draft, so some claims may be missing here. Review with AI checks it again.";

const blankHeadline: StoryPart = { id: "headline", kind: "headline", name: "Headline", text: "" };
const blankSubhead: StoryPart = { id: "subhead", kind: "subhead", name: "Subhead", text: "" };

const newParts: Record<AddedKind, Omit<StoryPart, "id">> = {
    paragraph: { kind: "paragraph", name: "Paragraph", text: "" },
    quote: { kind: "quote", name: "Quote", text: "", attribution: "" },
    image: { kind: "image", name: "Image", text: "" },
};

const topKinds: PartKind[] = ["headline", "subhead", "opening"];
const endKinds: PartKind[] = ["about", "contact"];

function placeForNewPart(parts: StoryPart[], selectedPartId: string | null) {
    const selectedIndex = parts.findIndex((part) => part.id === selectedPartId);
    const selected = parts[selectedIndex];

    if (selected && topKinds.includes(selected.kind)) {
        return parts.findLastIndex((part) => topKinds.includes(part.kind)) + 1;
    }
    if (selected && !endKinds.includes(selected.kind)) return selectedIndex + 1;

    const about = parts.findLastIndex((part) => part.kind === "about");
    const end = about === -1 ? parts.findIndex((part) => part.kind === "contact") : about;
    return end === -1 ? parts.length : end;
}

function remember(knownText: KnownText, parts: StoryPart[], fields: readonly PartField[] = partFields): KnownText {
    const next = { ...knownText };
    for (const part of parts) {
        for (const field of fields) {
            const text = part[field];
            const key = `${part.id}.${field}`;
            if (text?.trim() && !next[key]?.includes(text)) next[key] = [...(next[key] ?? []), text];
        }
    }
    return next;
}

function isKnown(knownText: KnownText, part: StoryPart, field: PartField) {
    const text = part[field];
    return !text?.trim() || Boolean(knownText[`${part.id}.${field}`]?.includes(text));
}

function rememberAiText(knownText: KnownText, before: StoryPart, after: StoryPart) {
    return remember(knownText, [after], partFields.filter((field) => isKnown(knownText, before, field)));
}

function openAiFlags({ draftFlags, keptFlagIds }: StoryState, partId: string) {
    return draftFlags.filter((flag) => flag.source && flag.partId === partId && !keptFlagIds.includes(flag.id));
}

function withoutFlags(state: StoryState, flags: Flag[]): StoryState {
    return { ...state, draftFlags: state.draftFlags.filter((flag) => !flags.includes(flag)) };
}

function withParts(state: StoryState, parts: StoryPart[]): StoryState {
    const partIds = new Set(parts.map((part) => part.id));
    const found = new Set(findFlags(parts, state.draftFlags).map((flag) => flag.id));
    const gone = new Set(
        findFlags(state.parts, state.draftFlags)
            .filter((flag) => partIds.has(flag.partId) && !found.has(flag.id))
            .map((flag) => flag.id),
    );
    return {
        ...state,
        parts,
        keptFlagIds: state.keptFlagIds.filter((id) => !gone.has(id)),
        rewrites: state.rewrites.filter((rewrite) => partIds.has(rewrite.partId)),
        review: state.review.status === "done" ? { status: "idle" } : state.review,
    };
}

function change(state: StoryState, parts: StoryPart[], step: Step = { accepted: 0 }): StoryState {
    return {
        ...withParts(state, parts),
        past: [...state.past, state.parts],
        steps: [...state.steps, step],
        typingIn: null,
    };
}

function swapWords(part: StoryPart, words: string, suggestion: string): StoryPart {
    const next = { ...part };
    for (const field of partFields) {
        const value = part[field];
        if (value !== undefined) next[field] = value.replace(wholeWords(words), () => suggestion);
    }
    return next;
}

function accept(part: StoryPart): StoryPart {
    return { ...part, suggestion: undefined };
}

function discard(part: StoryPart): StoryPart[] {
    if (part.kind === "headline" || part.kind === "subhead") return [{ ...accept(part), text: "" }];
    return [];
}

function withHeadlineAndSubhead(parts: StoryPart[]): StoryPart[] {
    const headline = parts.find((part) => part.kind === "headline") ?? blankHeadline;
    const subhead = parts.find((part) => part.kind === "subhead") ?? blankSubhead;
    return [headline, subhead, ...parts.filter((part) => part !== headline && part !== subhead)];
}

function updateWriting(state: StoryState, update: (rewrite: Rewrite) => Rewrite): StoryState {
    if (!state.rewrites.some((rewrite) => rewrite.status === "writing")) return state;
    return {
        ...state,
        rewrites: state.rewrites.map((rewrite) => (rewrite.status === "writing" ? update(rewrite) : rewrite)),
    };
}

function withoutRewrite(rewrites: Rewrite[], partId: string) {
    return rewrites.filter((rewrite) => rewrite.partId !== partId);
}

function updateAnswer(state: StoryState, update: (exchange: Exchange) => Exchange): StoryState {
    const last = state.chat.at(-1);
    if (last?.status !== "answering") return state;
    return { ...state, chat: [...state.chat.slice(0, -1), update(last)] };
}

function stopAnswer(state: StoryState): StoryState {
    return updateAnswer(state, (exchange) => ({ ...exchange, status: "stopped" }));
}

function addEdits(state: StoryState, edits: SuggestedEdit[], skipped: string[]): StoryState {
    const last = state.chat.at(-1);
    if (last?.status !== "answering") return state;

    let rewrites = state.rewrites;
    const added: ChatEdit[] = [];
    const notes = [...skipped];

    for (const edit of edits) {
        const { partId, newText, reason } = edit;
        const source = last.sources.find((part) => part.id === partId);
        const open = rewrites.find((rewrite) => rewrite.partId === partId);

        if (!source || !state.parts.some((part) => part.id === partId)) {
            notes.push("The AI suggested an edit to a part that isn’t in your story any more, so it was left out.");
            continue;
        }
        if (open?.status === "writing") {
            notes.push(`A suggestion for “${source.name}” is already being written, so this one was left out.`);
            continue;
        }
        if (open?.status === "done") {
            notes.push(`This replaced the suggestion that was open for “${source.name}”.`);
        }

        const editId = `${state.chat.length}-${added.length}`;
        added.push({ ...edit, id: editId, partName: source.name, accepted: false });
        rewrites = [
            ...withoutRewrite(rewrites, partId),
            { partId, task: "chat", kind: last.kind, source, text: newText, editId, reason, status: "done" },
        ];
    }

    return {
        ...updateAnswer(state, (exchange) => ({ ...exchange, edits: added, skipped: notes, status: "done" })),
        rewrites,
    };
}

export function storyReducer(state: StoryState, action: StoryAction): StoryState {
    if (state.sendCheck.status === "running" && !allowedWhileChecking.includes(action.type)) return state;

    switch (action.type) {
        case "load":
            return {
                ...emptyStory,
                draftFlags: action.flags,
                isTidying: Boolean(action.tidy) && action.parts.length > 0,
                knownText: remember({}, action.parts),
                parts: action.parts.map((part, index) => ({
                    ...part,
                    suggestion: action.cutOff && index === action.parts.length - 1 ? "unfinished" : "finished",
                })),
            };
        case "tidyDone": {
            if (!state.isTidying) return state;
            if (state.past.length > 0) return { ...state, isTidying: false };
            const { parts, findings } = tidyDraft(state.parts, action.findings, action.kind);
            return {
                ...state,
                parts,
                draftFlags: mergeFindings({ ...state, parts }, findings, "cleanup").flags,
                knownText: remember(state.knownText, parts),
                isTidying: false,
            };
        }
        case "tidyStop":
            if (!state.isTidying) return state;
            return { ...state, isTidying: false, review: { status: "error", message: tidyStoppedMessage } };
        case "clear":
            return emptyStory;
        case "select":
            if (!state.parts.some((part) => part.id === action.partId)) return state;
            return {
                ...state,
                selectedPartId: action.partId === state.selectedPartId ? null : action.partId,
                typingIn: null,
            };
        case "edit": {
            const typingIn = `${action.partId}.${action.field}`;
            const parts = state.parts.map((part) =>
                part.id === action.partId ? { ...part, [action.field]: action.value } : part,
            );
            const droppedFlags = openAiFlags(state, action.partId);
            const unflagged = withoutFlags(state, droppedFlags);
            if (typingIn === state.typingIn) return withParts(unflagged, parts);
            return { ...change(unflagged, parts, { accepted: 0, editedPartId: action.partId, droppedFlags }), typingIn };
        }
        case "close":
            return { ...state, selectedPartId: null, typingIn: null };
        case "accept":
            if (!state.parts.some((part) => part.id === action.partId && part.suggestion)) return state;
            return change(
                state,
                state.parts.map((part) => (part.id === action.partId ? accept(part) : part)),
                { accepted: 1 },
            );
        case "reject": {
            if (!state.parts.some((part) => part.id === action.partId && part.suggestion)) return state;
            const parts = state.parts.flatMap((part) => (part.id === action.partId ? discard(part) : [part]));
            return {
                ...change(state, parts.length > 0 ? parts : withHeadlineAndSubhead(parts)),
                selectedPartId: null,
            };
        }
        case "useSuggestion": {
            const flag = openFlags(state).find(({ id }) => id === action.flagId);
            if (!flag?.suggestion) return state;
            const before = state.parts.find((part) => part.id === flag.partId);
            if (!before) return state;
            const after = swapWords(before, flag.words, flag.suggestion);
            return {
                ...change(
                    state,
                    state.parts.map((part) => (part === before ? after : part)),
                    { accepted: 0, fixedPartId: before.id },
                ),
                knownText: rememberAiText(state.knownText, before, after),
            };
        }
        case "keep":
            if (!openFlags(state).some((flag) => flag.id === action.flagId && !isBlank(flag))) return state;
            return { ...state, keptFlagIds: [...state.keptFlagIds, action.flagId] };
        case "acceptAll":
            if (!hasFinishedSuggestions(state.parts)) return state;
            return change(
                state,
                state.parts.map((part) => (part.suggestion === "finished" ? accept(part) : part)),
                { accepted: state.parts.filter((part) => part.suggestion === "finished").length },
            );
        case "discardAll":
            if (!hasSuggestions(state.parts)) return state;
            return {
                ...change(
                    state,
                    withHeadlineAndSubhead(state.parts.flatMap((part) => (part.suggestion ? discard(part) : [part]))),
                ),
                selectedPartId: null,
            };
        case "add": {
            const addedCount = state.addedCount + 1;
            const part: StoryPart = { id: `added-${addedCount}`, ...newParts[action.kind] };
            const parts = state.parts.toSpliced(placeForNewPart(state.parts, state.selectedPartId), 0, part);
            return { ...change(state, parts), addedCount, selectedPartId: part.id };
        }
        case "move": {
            if (!canMove(state.parts, action.partId, action.direction)) return state;
            const index = state.parts.findIndex((part) => part.id === action.partId);
            const target = action.direction === "up" ? index - 1 : index + 1;
            return change(state, state.parts.toSpliced(index, 1).toSpliced(target, 0, state.parts[index]));
        }
        case "delete": {
            if (!state.parts.some((part) => part.id === action.partId && isMovable(part))) return state;
            const parts = state.parts.filter((part) => part.id !== action.partId);
            return {
                ...change(state, parts.length > 0 ? parts : withHeadlineAndSubhead(parts)),
                selectedPartId: action.partId === state.selectedPartId ? null : state.selectedPartId,
            };
        }
        case "undo": {
            const parts = state.past.at(-1);
            if (!parts) return state;
            const stillThere = parts.some((part) => part.id === state.selectedPartId);
            const draftFlags = [...state.draftFlags, ...(state.steps.at(-1)?.droppedFlags ?? [])];
            return {
                ...withParts({ ...state, draftFlags }, parts),
                past: state.past.slice(0, -1),
                steps: state.steps.slice(0, -1),
                selectedPartId: stillThere ? state.selectedPartId : null,
                typingIn: null,
            };
        }
        case "rewriteStart": {
            const source = state.parts.find((part) => part.id === action.partId);
            if (!source) return state;
            const { partId, task, kind } = action;
            const fromChat = withoutRewrite(state.rewrites, partId).filter((rewrite) => rewrite.task === "chat");
            return { ...state, rewrites: [...fromChat, { partId, task, kind, source, text: "", status: "writing" }] };
        }
        case "rewriteText":
            return updateWriting(state, (rewrite) => ({ ...rewrite, text: rewrite.text + action.text }));
        case "rewriteDone":
            return updateWriting(state, (rewrite) => ({ ...rewrite, text: rewrite.text.trim(), status: "done" }));
        case "rewriteStop":
            return updateWriting(state, (rewrite) => ({ ...rewrite, status: "stopped" }));
        case "rewriteError":
            return updateWriting(state, (rewrite) => ({ ...rewrite, status: "error", message: action.message }));
        case "rewriteAccept": {
            const rewrite = state.rewrites.find(({ partId }) => partId === action.partId);
            const target = state.parts.find((part) => part.id === action.partId);
            if (!rewrite || !target || !canAcceptRewrite(rewrite, target)) return state;
            const accepted = { ...accept(target), text: rewrite.text };
            const droppedFlags = openAiFlags(state, target.id);
            return {
                ...change(
                    withoutFlags(state, droppedFlags),
                    state.parts.map((part) => (part === target ? accepted : part)),
                    { accepted: 1, droppedFlags },
                ),
                knownText: rememberAiText(state.knownText, target, accepted),
                rewrites: withoutRewrite(state.rewrites, action.partId),
                chat: state.chat.map((exchange) => ({
                    ...exchange,
                    edits: exchange.edits.map((edit) => (edit.id === rewrite.editId ? { ...edit, accepted: true } : edit)),
                })),
            };
        }
        case "rewriteReject":
            return { ...state, rewrites: withoutRewrite(state.rewrites, action.partId) };
        case "chatAsk": {
            const { question, kind } = action;
            const { chat } = stopAnswer(state);
            return {
                ...state,
                chat: [
                    ...chat,
                    { question, kind, sources: state.parts, reply: "", edits: [], skipped: [], status: "answering" },
                ],
            };
        }
        case "chatText":
            return updateAnswer(state, (exchange) => ({ ...exchange, reply: exchange.reply + action.text }));
        case "chatDone":
            return addEdits(state, action.edits, action.skipped);
        case "chatStop":
            return stopAnswer(state);
        case "chatError":
            return updateAnswer(state, (exchange) => ({ ...exchange, status: "error", message: action.message }));
        case "reviewStart":
            return { ...state, review: { status: "running", parts: state.parts } };
        case "reviewDone": {
            if (state.review.status !== "running") return state;
            const { flags, found } = mergeFindings(state, action.findings);
            return {
                ...state,
                draftFlags: flags,
                knownText: remember(state.knownText, state.review.parts),
                review: { status: "done", found },
            };
        }
        case "reviewError":
            if (state.review.status !== "running") return state;
            return { ...state, review: { status: "error", message: action.message } };
        case "sendStart":
            if (!canSend(state)) return state;
            return {
                ...stopAnswer(state),
                review: { status: "idle" },
                sendCheck: { status: "running" },
                selectedPartId: null,
                typingIn: null,
            };
        case "sendDone": {
            if (state.sendCheck.status !== "running") return state;
            const checked: StoryState = {
                ...state,
                draftFlags: mergeFindings(state, action.findings, "ai", true).flags,
                knownText: remember(state.knownText, state.parts),
            };
            if (openFlags(checked).length > 0) return { ...checked, sendCheck: { status: "blocked" } };
            return { ...checked, sendCheck: { status: "idle" }, sent: true };
        }
        case "sendError":
            if (state.sendCheck.status !== "running") return state;
            return { ...state, sendCheck: { status: "error", message: action.message } };
        case "backToEditing":
            return { ...state, sent: false };
    }
}

export function isMovable({ kind }: StoryPart) {
    return kind in newParts;
}

export function canMove(parts: StoryPart[], partId: string, direction: MoveDirection) {
    const index = parts.findIndex((part) => part.id === partId);
    const neighbour = parts[direction === "up" ? index - 1 : index + 1];
    if (index === -1 || !neighbour || !isMovable(parts[index])) return false;
    return !topKinds.includes(neighbour.kind) && !endKinds.includes(neighbour.kind);
}

export function isOutOfDate(rewrite: Rewrite, part: StoryPart) {
    return partFields.some((field) => part[field] !== rewrite.source[field]);
}

export function rewriteProblems({ status, source, text, kind }: Rewrite): string[] {
    return status === "done" ? checkSuggestion(source, text, kind) : [];
}

export function canAcceptRewrite(rewrite: Rewrite, part: StoryPart) {
    return rewrite.status === "done" && !isOutOfDate(rewrite, part) && rewriteProblems(rewrite).length === 0;
}

export function hasSuggestions(parts: StoryPart[]) {
    return parts.some((part) => part.suggestion);
}

export function hasFinishedSuggestions(parts: StoryPart[]) {
    return parts.some((part) => part.suggestion === "finished");
}

export function openFlags({
    parts,
    draftFlags,
    keptFlagIds,
}: Pick<StoryState, "parts" | "draftFlags" | "keptFlagIds">): Flag[] {
    return findFlags(parts, draftFlags).filter((flag) => !keptFlagIds.includes(flag.id));
}

export function canSend({ parts, rewrites }: StoryState) {
    const hasHeadline = parts.some((part) => part.kind === "headline" && part.text.trim());
    const rewriteIsOpen = rewrites.some(({ status }) => status === "writing" || status === "done");
    return hasHeadline && !hasSuggestions(parts) && !rewriteIsOpen;
}

export function hasWords(part: StoryPart) {
    return partFields.some((field) => part[field]?.trim());
}

export function unreviewedParts({ parts, knownText }: Pick<StoryState, "parts" | "knownText">) {
    return parts.filter((part) => partFields.some((field) => !isKnown(knownText, part, field)));
}

export type StorySummary = { accepted: number; edited: number; fixed: number };

export function summarize({ parts, steps, draftFlags, keptFlagIds }: StoryState): StorySummary {
    const written = parts.filter(hasWords);
    const writtenIds = new Set(written.map((part) => part.id));
    const editedIds = new Set(steps.flatMap(({ editedPartId }) => editedPartId ?? []));
    const used = steps.filter(({ fixedPartId }) => fixedPartId && writtenIds.has(fixedPartId));
    const kept = findFlags(written, draftFlags).filter((flag) => keptFlagIds.includes(flag.id));

    return {
        accepted: steps.reduce((total, step) => total + step.accepted, 0),
        edited: written.filter((part) => editedIds.has(part.id)).length,
        fixed: used.length + kept.length,
    };
}
