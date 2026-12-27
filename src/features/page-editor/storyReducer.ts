import { findFlags, partFields } from "./findFlags";
import type { Flag, StoryPart } from "./placeholderStory";
import { wholeWords } from "./wholeWords";

export type PartField = (typeof partFields)[number];

export type StoryState = {
    parts: StoryPart[];
    draftFlags: Flag[];
    keptFlagIds: string[];
    selectedPartId: string | null;
    past: StoryPart[][];
    typingIn: string | null;
};

export type StoryAction =
    | { type: "load"; parts: StoryPart[]; flags: Flag[]; cutOff: boolean }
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
    | { type: "undo" };

export const emptyStory: StoryState = {
    parts: [],
    draftFlags: [],
    keptFlagIds: [],
    selectedPartId: null,
    past: [],
    typingIn: null,
};

const blankHeadline: StoryPart = { id: "headline", kind: "headline", name: "Headline", text: "" };
const blankSubhead: StoryPart = { id: "subhead", kind: "subhead", name: "Subhead", text: "" };

function withParts(state: StoryState, parts: StoryPart[]): StoryState {
    const found = new Set(findFlags(parts, state.draftFlags).map((flag) => flag.id));
    return { ...state, parts, keptFlagIds: state.keptFlagIds.filter((id) => found.has(id)) };
}

function change(state: StoryState, parts: StoryPart[]): StoryState {
    return { ...withParts(state, parts), past: [...state.past, state.parts], typingIn: null };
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

export function storyReducer(state: StoryState, action: StoryAction): StoryState {
    switch (action.type) {
        case "load":
            return {
                ...emptyStory,
                draftFlags: action.flags,
                parts: action.parts.map((part, index) => ({
                    ...part,
                    suggestion: action.cutOff && index === action.parts.length - 1 ? "unfinished" : "finished",
                })),
            };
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
            if (typingIn === state.typingIn) return withParts(state, parts);
            return { ...change(state, parts), typingIn };
        }
        case "close":
            return { ...state, selectedPartId: null, typingIn: null };
        case "accept":
            if (!state.parts.some((part) => part.id === action.partId && part.suggestion)) return state;
            return change(
                state,
                state.parts.map((part) => (part.id === action.partId ? accept(part) : part)),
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
            const { partId, words, suggestion } = flag;
            return change(
                state,
                state.parts.map((part) => (part.id === partId ? swapWords(part, words, suggestion) : part)),
            );
        }
        case "keep":
            if (!openFlags(state).some(({ id }) => id === action.flagId)) return state;
            return { ...state, keptFlagIds: [...state.keptFlagIds, action.flagId] };
        case "acceptAll":
            if (!hasFinishedSuggestions(state.parts)) return state;
            return change(
                state,
                state.parts.map((part) => (part.suggestion === "finished" ? accept(part) : part)),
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
        case "undo": {
            const parts = state.past.at(-1);
            if (!parts) return state;
            const stillThere = parts.some((part) => part.id === state.selectedPartId);
            return {
                ...withParts(state, parts),
                past: state.past.slice(0, -1),
                selectedPartId: stillThere ? state.selectedPartId : null,
                typingIn: null,
            };
        }
    }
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
