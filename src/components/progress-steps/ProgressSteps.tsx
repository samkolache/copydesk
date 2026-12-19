import type { ComponentProps } from "react";
import { Check } from "lucide-react";
import styles from "./ProgressSteps.module.css";

const spoken = {
    done: "done",
    current: "current step",
    notStarted: "not started",
};

type ProgressStepsProps = Omit<ComponentProps<"ol">, "children" | "aria-label"> & {
    label: string;
    steps: string[];
    current: number;
    complete?: boolean;
};

export default function ProgressSteps({
    label,
    steps,
    current,
    complete = false,
    className,
    ...rest
}: ProgressStepsProps) {
    if (steps.length === 0) return null;

    function getState(index: number): keyof typeof spoken {
        if (complete || index < current) return "done";
        return index === current ? "current" : "notStarted";
    }

    const classes = [styles.steps, className]
        .filter(Boolean)
        .join(" ");

    // Safari stops announcing a list when its numbers are hidden, so the role is set by hand
    return (
        <ol role="list" {...rest} aria-label={label} className={classes}>
            {steps.map((step, index) => {
                const state = getState(index);

                return (
                    <li
                        key={index}
                        className={`${styles.step} ${styles[state]}`}
                        aria-current={state === "current" ? "step" : undefined}
                    >
                        <span className={styles.circle} aria-hidden="true">
                            {state === "done" ? <Check className={styles.check} /> : index + 1}
                        </span>
                        <span className={styles.label} data-label={step}>{step}</span>{" "}
                        <span className={styles.spoken}>{spoken[state]}</span>
                    </li>
                );
            })}
        </ol>
    );
}
