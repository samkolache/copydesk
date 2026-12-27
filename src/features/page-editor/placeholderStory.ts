export type PartKind =
    | "headline"
    | "subhead"
    | "opening"
    | "paragraph"
    | "quote"
    | "section"
    | "about"
    | "contact";

export type StoryPart = {
    id: string;
    kind: PartKind;
    name: string;
    text: string;
    dateline?: string;
    heading?: string;
    attribution?: string;
    suggestion?: "finished" | "unfinished";
};

export type FlagType = "legal" | "brand" | "style" | "toFill";

export type Flag = {
    id: string;
    partId: string;
    type: FlagType;
    words: string;
    why: string;
    suggestion?: string;
};

export const placeholderStory = {
    kindLabel: "Press release",
    date: { iso: "2026-12-21", label: "December 21, 2026" },
    voice: "Voice: press release. Dateline first, facts, a quote with “said”, then price and availability.",
    parts: [
        {
            id: "headline",
            kind: "headline",
            name: "Headline",
            text: "Northfold introduces Northfold Buds",
        },
        {
            id: "subhead",
            kind: "subhead",
            name: "Subhead",
            text: "All-day sound that disappears in your ear.",
        },
        {
            id: "opening",
            kind: "opening",
            name: "Opening paragraph",
            dateline: "AUSTIN, TEXAS",
            text: "Northfold today introduced Northfold Buds, wireless earbuds with the best battery life of any earbuds. They pair in one tap and are available to order starting [DATE].",
        },
        {
            id: "fit",
            kind: "paragraph",
            name: "Paragraph",
            text: "Northfold Buds are super lightweight and fit comfortably in every ear. Noise cancellation blocks out 100% of outside noise, so you can focus on what matters.",
        },
        {
            id: "setup",
            kind: "paragraph",
            name: "Paragraph",
            text: "Take them out of the case and they connect on their own. Everything else happens in the background.",
        },
        {
            id: "quote",
            kind: "quote",
            name: "Quote",
            text: "We wanted Northfold Buds to feel like nothing at all.",
            attribution: "[NAME], Northfold’s [TITLE]",
        },
        {
            id: "availability",
            kind: "section",
            name: "Price and availability",
            heading: "Price and availability",
            text: "Northfold Buds will be available starting [DATE] for [PRICE] in Chalk, Moss and Ink. They can be ordered online or in Northfold stores.",
        },
        {
            id: "about",
            kind: "about",
            name: "About Northfold",
            heading: "About Northfold",
            text: "Northfold makes everyday products that are simple to set up and easy to live with.",
        },
        {
            id: "contact",
            kind: "contact",
            name: "Press contact",
            heading: "Press Contact",
            text: "Northfold Press Office, press@northfold.example",
        },
    ] satisfies StoryPart[],
    flags: [
        {
            id: "battery",
            partId: "opening",
            type: "legal",
            words: "the best battery life of any earbuds",
            why: "compares Northfold to every other brand. Legal needs a test result to back it up.",
            suggestion: "up to 30 hours of battery life with the case",
        },
        {
            id: "noise",
            partId: "fit",
            type: "legal",
            words: "blocks out 100% of outside noise",
            why: "is an absolute claim. No noise cancellation blocks everything.",
            suggestion: "quiets the noise around you",
        },
        {
            id: "super",
            partId: "fit",
            type: "style",
            words: "super lightweight",
            why: "uses “super”, which the style guide avoids. Say how light instead.",
            suggestion: "light, at 4 grams each,",
        },
        {
            id: "name",
            partId: "quote",
            type: "toFill",
            words: "[NAME]",
            why: "still needs a real person before this goes to review.",
            suggestion: "the name and title of the person quoted",
        },
    ] satisfies Flag[],
};
