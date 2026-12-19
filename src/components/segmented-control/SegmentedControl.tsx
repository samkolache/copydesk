"use client";
import { useId, useLayoutEffect, useRef, type ComponentProps } from "react";
import styles from "./SegmentedControl.module.css";

type FieldsetProps = Omit<
    ComponentProps<"fieldset">,
    "children" | "defaultValue" | "disabled" | "onChange"
>;

// NoInfer means only options decides T, so a value that isn't an option is a type error
type SegmentedControlProps<T extends string> = FieldsetProps & {
    label: string;
    hideLabel?: boolean;
    options: readonly { value: T; label: string }[];
    value: NoInfer<T>;
    onChange: (value: NoInfer<T>) => void;
    size?: "regular" | "small";
};

export default function SegmentedControl<T extends string>({
    label,
    hideLabel = false,
    options,
    value,
    onChange,
    size = "regular",
    className,
    ...rest
}: SegmentedControlProps<T>) {
    const name = useId();
    const trackRef = useRef<HTMLDivElement>(null);
    const pickedRef = useRef<HTMLLabelElement>(null);

    // Keep the picked option in view. Only the track scrolls, never the page.
    useLayoutEffect(() => {
        const track = trackRef.current;
        if (!track) return;

        function center() {
            const picked = pickedRef.current;
            if (!track || !picked) return;
            track.scrollLeft = picked.offsetLeft - (track.clientWidth - picked.offsetWidth) / 2;
        }

        center();
        const observer = new ResizeObserver(center);
        observer.observe(track);
        return () => observer.disconnect();
    }, [value]);

    // Put the pill behind the picked option, before the browser paints
    useLayoutEffect(() => {
        const track = trackRef.current;
        if (!track) return;

        function placePill() {
            const picked = pickedRef.current;
            if (!track || !picked) return;
            track.style.setProperty("--pill-x", `${picked.offsetLeft}px`);
            track.style.setProperty("--pill-width", `${picked.offsetWidth}px`);
            track.dataset.ready = "true";
        }

        placePill();
        const observer = new ResizeObserver(placePill);
        track.querySelectorAll("label").forEach((option) => observer.observe(option));
        return () => observer.disconnect();
    }, [value, options]);

    const classes = [styles.group, styles[size], className]
        .filter(Boolean)
        .join(" ");

    return (
        <fieldset {...rest} className={classes}>
            <legend className={hideLabel ? styles.hiddenLabel : styles.label}>{label}</legend>
            <div ref={trackRef} className={styles.track}>
                <span className={styles.pill} aria-hidden="true" />
                {options.map((option) => (
                    <label
                        key={option.value}
                        ref={option.value === value ? pickedRef : undefined}
                        className={styles.option}
                    >
                        <input
                            type="radio"
                            name={name}
                            value={option.value}
                            checked={option.value === value}
                            onChange={() => onChange(option.value)}
                            className={styles.input}
                        />
                        <span className={styles.text}>{option.label}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
