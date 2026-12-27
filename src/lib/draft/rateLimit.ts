type RateLimitOptions = {
    limit: number;
    windowMs: number;
};

export function createRateLimiter({ limit, windowMs }: RateLimitOptions) {
    const visits = new Map<string, number[]>();

    return function secondsToWait(visitor: string, now = Date.now()) {
        const isRecent = (time: number) => now - time < windowMs;

        for (const [key, times] of visits) {
            if (!times.some(isRecent)) visits.delete(key);
        }

        const recent = (visits.get(visitor) ?? []).filter(isRecent);
        if (recent.length >= limit) {
            return Math.ceil((recent[0] + windowMs - now) / 1000);
        }

        visits.set(visitor, [...recent, now]);
        return 0;
    };
}

export function getVisitor(headers: Headers) {
    return headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}

export function tooManyRequests(seconds: number) {
    const wait = seconds === 1 ? "1 second" : `${seconds} seconds`;
    return Response.json(
        { error: `You've asked the AI for a lot in the last minute. Wait ${wait}, then try again.` },
        { status: 429, headers: { "Retry-After": String(seconds) } },
    );
}
