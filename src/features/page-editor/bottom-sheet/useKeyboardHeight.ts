import { useEffect, type RefObject } from "react";
import { keyboardHeight } from "./keyboardHeight";

export function useKeyboardHeight(panelRef: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const viewport = window.visualViewport;
        if (!viewport) return;

        function update() {
            const panel = panelRef.current;
            if (!viewport || !panel) return;
            panel.style.setProperty("--keyboard-height", `${keyboardHeight(window.innerHeight, viewport)}px`);

            const field = document.activeElement;
            const fits = field instanceof HTMLElement && field.offsetHeight < panel.clientHeight;
            if (fits && field.matches("input, textarea") && panel.contains(field)) field.scrollIntoView({ block: "nearest" });
        }

        viewport.addEventListener("resize", update);
        return () => viewport.removeEventListener("resize", update);
    }, [panelRef]);
}
