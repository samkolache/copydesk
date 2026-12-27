export const aiDraft = {
    banner: {
        variant: "primary",
        text: "This is an AI draft. Read it through, then Accept all, or click any part to check it first.",
    },
    status: "Read the draft. Accept all, or click a part to check it first.",
} as const;

export const yourDraft = {
    banner: {
        variant: "primary",
        text: "This is your draft. Click any part to edit it.",
    },
    status: "Your draft. Send it for review when it’s ready.",
} as const;
