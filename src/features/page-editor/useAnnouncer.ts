"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { announcementFor, type Moment } from "./announcements";

const announceDelay = 100;

export function useAnnouncer(now: Moment) {
    const [announcement, setAnnouncement] = useState({ id: 0, text: "" });
    const beforeRef = useRef<Moment | null>(null);
    const waitingRef = useRef<string[]>([]);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const announce = useCallback((message: string) => {
        waitingRef.current.push(message);
        timerRef.current ??= setTimeout(() => {
            const text = waitingRef.current.join(" ");
            waitingRef.current = [];
            timerRef.current = null;
            setAnnouncement(({ id }) => ({ id: id + 1, text }));
        }, announceDelay);
    }, []);

    useEffect(() => {
        const message = announcementFor(beforeRef.current, now);
        beforeRef.current = now;
        if (message) announce(message);
    });

    useEffect(
        () => () => {
            if (timerRef.current) clearTimeout(timerRef.current);
            timerRef.current = null;
            waitingRef.current = [];
            beforeRef.current = null;
        },
        [],
    );

    return { announcement, announce };
}
