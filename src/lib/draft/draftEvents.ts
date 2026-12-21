export type DraftEvent =
    | { type: "text"; text: string }
    | { type: "done"; stopReason: string | null }
    | { type: "error"; message: string };

export function encodeEvent(event: DraftEvent) {
    return JSON.stringify(event) + "\n";
}

export async function readDraftEvents(
    body: ReadableStream<Uint8Array>,
    onEvent: (event: DraftEvent) => void,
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
            if (line.trim()) onEvent(JSON.parse(line) as DraftEvent);
        }
    }
}
