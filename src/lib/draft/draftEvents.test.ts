import { describe, expect, it } from "vitest";
import { encodeEvent, readDraftEvents, type DraftEvent } from "./draftEvents";

function streamOf(chunks: string[]) {
    const encoder = new TextEncoder();
    return new ReadableStream<Uint8Array>({
        start(controller) {
            chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
            controller.close();
        },
    });
}

describe("draftEvents", () => {
    it("reads events back in order, even when a line is split across chunks", async () => {
        const sent: DraftEvent[] = [
            { type: "text", text: "# Head" },
            { type: "text", text: "line\n" },
            { type: "done", stopReason: "end_turn" },
        ];
        const wire = sent.map(encodeEvent).join("");
        const chunks = [wire.slice(0, 7), wire.slice(7, 30), wire.slice(30)];

        const received: DraftEvent[] = [];
        await readDraftEvents(streamOf(chunks), (event) => received.push(event));

        expect(received).toEqual(sent);
    });
});
