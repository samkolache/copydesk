import { useCallback, useState } from "react";

export function useIsShown() {
    const [isShown, setIsShown] = useState(false);

    const ref = useCallback((element: HTMLElement | null) => {
        if (!element) return;
        const observer = new ResizeObserver(() => setIsShown(element.offsetHeight > 0));
        observer.observe(element);
        return () => {
            observer.disconnect();
            setIsShown(false);
        };
    }, []);

    return [ref, isShown] as const;
}
