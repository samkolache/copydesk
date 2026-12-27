import { describe, expect, it } from "vitest";
import { createRateLimiter, getVisitor, tooManyRequests } from "./rateLimit";

describe("createRateLimiter", () => {
    it("allows requests up to the limit, then says how long to wait", () => {
        const secondsToWait = createRateLimiter({ limit: 2, windowMs: 60_000 });
        expect(secondsToWait("a", 0)).toBe(0);
        expect(secondsToWait("a", 10_000)).toBe(0);
        expect(secondsToWait("a", 20_000)).toBe(40);
    });

    it("counts each visitor separately", () => {
        const secondsToWait = createRateLimiter({ limit: 1, windowMs: 60_000 });
        expect(secondsToWait("a", 0)).toBe(0);
        expect(secondsToWait("b", 0)).toBe(0);
        expect(secondsToWait("a", 0)).toBe(60);
    });

    it("lets a visitor back in once their oldest request is a full window old", () => {
        const secondsToWait = createRateLimiter({ limit: 1, windowMs: 60_000 });
        secondsToWait("a", 0);
        expect(secondsToWait("a", 59_999)).toBe(1);
        expect(secondsToWait("a", 60_000)).toBe(0);
    });

    it("doesn't extend the wait when a blocked visitor keeps trying", () => {
        const secondsToWait = createRateLimiter({ limit: 1, windowMs: 60_000 });
        secondsToWait("a", 0);
        secondsToWait("a", 30_000);
        expect(secondsToWait("a", 50_000)).toBe(10);
    });
});

describe("getVisitor", () => {
    it("uses the first address in x-forwarded-for", () => {
        expect(getVisitor(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }))).toBe("1.2.3.4");
    });

    it("falls back when there is no address", () => {
        expect(getVisitor(new Headers())).toBe("unknown");
    });
});

describe("tooManyRequests", () => {
    it("sends a clear message and how long to wait", async () => {
        const response = tooManyRequests(12);
        expect(response.status).toBe(429);
        expect(response.headers.get("Retry-After")).toBe("12");
        expect((await response.json()).error).toContain("Wait 12 seconds, then try again.");
    });
});
