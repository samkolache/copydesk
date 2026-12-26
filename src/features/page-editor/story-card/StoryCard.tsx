import { Fragment } from "react";
import Banner from "@/components/banner/Banner";
import Button from "@/components/button/Button";
import type { Flag, StoryPart } from "../placeholderStory";
import styles from "./StoryCard.module.css";

type BannerVariant = "primary" | "success" | "warning" | "error";

type StoryCardProps = {
    kindLabel: string;
    date: { iso: string; label: string };
    banner: { variant: BannerVariant; text: string };
    action?: { label: string; onClick: () => void };
    parts: StoryPart[];
    flags: Flag[];
    selectedPartId: string | null;
    onSelectPart: (partId: string) => void;
    onAdd: (kind: "paragraph" | "quote" | "image") => void;
};

const placeholderPattern = /(\[[^\]]+\])/;

function WithPlaceholders({ text }: { text: string }) {
    return text.split(placeholderPattern).map((piece, index) =>
        placeholderPattern.test(piece) ? (
            <mark key={index} className={styles.placeholder}>{piece}</mark>
        ) : (
            piece
        ),
    );
}

function WithFlags({ text, flags }: { text: string; flags: Flag[] }) {
    const marked = flags.filter((flag) => flag.type !== "toFill" && text.includes(flag.words));
    if (marked.length === 0) return <WithPlaceholders text={text} />;

    const [flag, ...rest] = marked;
    const [before, ...after] = text.split(flag.words);
    const flagClass = flag.type === "legal" ? styles.legal : styles.brand;

    return (
        <>
            <WithFlags text={before} flags={rest} />
            <mark className={flagClass}>{flag.words}</mark>
            <WithFlags text={after.join(flag.words)} flags={rest} />
        </>
    );
}

const kindClass: Record<StoryPart["kind"], string> = {
    headline: styles.headline,
    subhead: styles.subhead,
    opening: styles.opening,
    paragraph: styles.paragraph,
    quote: styles.paragraph,
    section: styles.section,
    about: styles.about,
    contact: styles.contact,
};

function PartBlock({
    part,
    flags,
    selected,
    onSelect,
}: {
    part: StoryPart;
    flags: Flag[];
    selected: boolean;
    onSelect: () => void;
}) {
    const classes = [styles.part, kindClass[part.kind], selected && styles.selected]
        .filter(Boolean)
        .join(" ");

    return (
        <button type="button" className={classes} aria-pressed={selected} onClick={onSelect}>
            {part.heading && <span className={styles.partHeading}>{part.heading}</span>}
            {(part.text || part.dateline) && <span className={styles.partText}>
                {part.dateline && <strong className={styles.dateline}>{part.dateline} </strong>}
                <WithFlags text={part.text} flags={flags} />
            </span>}
        </button>
    );
}

export default function StoryCard({
    kindLabel,
    date,
    banner,
    action,
    parts,
    flags,
    selectedPartId,
    onSelectPart,
    onAdd,
}: StoryCardProps) {
    return (
        <article className={styles.card}>
            <p className={styles.eyebrow}>
                <span>{kindLabel}</span>
                <time dateTime={date.iso}>{date.label}</time>
            </p>
            <div className={styles.status}>
                <Banner variant={banner.variant} className={styles.banner}>{banner.text}</Banner>
                {action && (
                    <Button variant="quiet" className={styles.action} onClick={action.onClick}>
                        {action.label}
                    </Button>
                )}
            </div>
            {parts.map((part) => (
                <Fragment key={part.id}>
                    {part.kind === "about" && <hr className={styles.divider} />}
                    <PartBlock
                        part={part}
                        flags={flags.filter((flag) => flag.partId === part.id)}
                        selected={part.id === selectedPartId}
                        onSelect={() => onSelectPart(part.id)}
                    />
                </Fragment>
            ))}
            <hr className={styles.endDivider} />
            <div className={styles.addRow}>
                <span className={styles.addLabel}>Add</span>
                <Button variant="quiet" className={styles.chip} onClick={() => onAdd("paragraph")}>Paragraph</Button>
                <Button variant="quiet" className={styles.chip} onClick={() => onAdd("quote")}>Quote</Button>
                <Button variant="quiet" className={styles.chip} onClick={() => onAdd("image")}>Image</Button>
            </div>
        </article>
    );
}
