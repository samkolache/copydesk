"use client";
import { useEffect, useRef, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { useKeyboardHeight } from "./useKeyboardHeight";
import styles from "./BottomSheet.module.css";

type BottomSheetProps = {
    label: string;
    isPhone: boolean;
    isOpen: boolean;
    bar?: ReactNode;
    barRef: Ref<HTMLDivElement>;
    liveRegion?: ReactNode;
    onClose: () => void;
    children: ReactNode;
};

const focusable = "button:not(:disabled), a[href], textarea:not(:disabled), input:not(:disabled, [type=radio]:not(:checked))";

export default function BottomSheet({ label, isPhone, isOpen, bar, barRef, liveRegion, onClose, children }: BottomSheetProps) {
    const panelRef = useRef<HTMLDivElement>(null);
    const isInline = !bar;
    const isModal = isPhone && isOpen && !isInline;
    useKeyboardHeight(panelRef);

    useEffect(() => {
        const panel = panelRef.current;
        if (!isModal || !panel || panel.contains(document.activeElement)) return;
        panel.scrollTop = 0;
        panel.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    }, [isModal]);

    function keepTabInside(event: KeyboardEvent) {
        const controls = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(focusable) ?? []);
        const first = controls.at(0);
        const last = controls.at(-1);
        if (!isModal || event.key !== "Tab" || !first || !last) return;

        const active = document.activeElement;
        const isBeforeFirst =
            active === first || !active || !(first.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING);
        const next = event.shiftKey ? isBeforeFirst && last : active === last && first;
        if (!next) return;
        event.preventDefault();
        next.focus();
    }

    const classes = [styles.root, isInline && styles.inline, isOpen && !isInline && styles.open].filter(Boolean).join(" ");

    return (
        <div
            role={isModal ? "dialog" : "complementary"}
            aria-modal={isModal || undefined}
            aria-label={label}
            className={classes}
            onKeyDown={keepTabInside}
        >
            {liveRegion}
            {!isInline && <div ref={barRef} className={styles.bar}>{isPhone && bar}</div>}
            <div className={styles.scrim} aria-hidden="true" onClick={onClose} />
            <div ref={panelRef} className={styles.panel} inert={isPhone && !isInline && !isOpen}>{children}</div>
        </div>
    );
}
