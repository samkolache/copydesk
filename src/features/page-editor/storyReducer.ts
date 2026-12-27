import type { Flag, StoryPart } from "./placeholderStory";

export type PartField = "dateline" | "heading" | "text" | "attribution";

export type StoryState = {
    parts: StoryPart[];
    flags: Flag[];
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
    | { type: "acceptAll" }
    | { type: "discardAll" }
    | { type: "undo" };

export const emptyStory: StoryState = {
    parts: [],
    flags: [],
    selectedPartId: null,
    past: [],
    typingIn: null,
};

const blankHeadline: StoryPart = { id: "headline", kind: "headline", name: "Headline", text: "" };
const blankSubhead: StoryPart = { id: "subhead", kind: "subhead", name: "Subhead", text: "" };

function change(state: StoryState, parts: StoryPart[]): StoryState {
    return { ...state, parts, past: [...state.past, state.parts], typingIn: null };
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
                flags: action.flags,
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
            if (typingIn === state.typingIn) return { ...state, parts };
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
                ...state,
                parts,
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

export function openFlags({ parts, flags }: Pick<StoryState, "parts" | "flags">): Flag[] {
    return flags.filter((flag) => {
        const part = parts.find(({ id }) => id === flag.partId);
        return [part?.dateline, part?.heading, part?.text, part?.attribution].some((text) =>
            text?.includes(flag.words),
        );
    });
}
