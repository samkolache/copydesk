import type { Flag, StoryPart } from "./placeholderStory";

export type PartField = "dateline" | "heading" | "text" | "attribution";

export type StoryState = {
    parts: StoryPart[];
    flags: Flag[];
    selectedPartId: string | null;
    edited: boolean;
};

export type StoryAction =
    | { type: "load"; parts: StoryPart[]; flags: Flag[] }
    | { type: "clear" }
    | { type: "select"; partId: string }
    | { type: "edit"; partId: string; field: PartField; value: string }
    | { type: "close" };

export const emptyStory: StoryState = {
    parts: [],
    flags: [],
    selectedPartId: null,
    edited: false,
};

export function storyReducer(state: StoryState, action: StoryAction): StoryState {
    switch (action.type) {
        case "load":
            return { ...emptyStory, parts: action.parts, flags: action.flags };
        case "clear":
            return emptyStory;
        case "select":
            if (!state.parts.some((part) => part.id === action.partId)) return state;
            return {
                ...state,
                selectedPartId: action.partId === state.selectedPartId ? null : action.partId,
            };
        case "edit":
            return {
                ...state,
                edited: true,
                parts: state.parts.map((part) =>
                    part.id === action.partId ? { ...part, [action.field]: action.value } : part,
                ),
            };
        case "close":
            return { ...state, selectedPartId: null };
    }
}

export function openFlags({ parts, flags }: Pick<StoryState, "parts" | "flags">): Flag[] {
    return flags.filter((flag) => {
        const part = parts.find(({ id }) => id === flag.partId);
        return [part?.dateline, part?.heading, part?.text, part?.attribution].some((text) =>
            text?.includes(flag.words),
        );
    });
}
