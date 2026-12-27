import type { SuggestedEdit } from "./checkEdits";

export type DraftEvent =
    | { type: "text"; text: string }
    | { type: "done"; stopReason: string | null }
    | { type: "error"; message: string };

export type ChatEvent =
    | { type: "text"; text: string }
    | { type: "done"; stopReason: string | null; edits: SuggestedEdit[]; skipped: string[] }
    | { type: "error"; message: string };

export function encodeEvent(event: DraftEvent | ChatEvent) {
    return JSON.stringify(event) + "\n";
}

export async function readDraftEvents<Event = DraftEvent>(
    body: ReadableStream<Uint8Array>,
    onEvent: (event: Event) => void,
) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
            if (line.trim()) onEvent(JSON.parse(line) as Event);
        }
    }
}
