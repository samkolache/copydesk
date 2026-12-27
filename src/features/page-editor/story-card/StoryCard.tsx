import { Fragment, type Ref } from "react";
import Banner from "@/components/banner/Banner";
import Button from "@/components/button/Button";
import type { Flag, StoryPart } from "../placeholderStory";
import type { AddedKind } from "../storyReducer";
import { quoteText } from "../quoteText";
import { wholeWords } from "@/lib/draft/wholeWords";
import styles from "./StoryCard.module.css";

type BannerVariant = "primary" | "success" | "warning" | "error";

type StoryCardProps = {
    kindLabel: string;
    date: { iso: string; label: string };
    banner: { variant: BannerVariant; text: string };
    bannerRef?: Ref<HTMLParagraphElement>;
    action?: { label: string; onClick: () => void };
    parts: StoryPart[];
    flags: Flag[];
    selectedPartId: string | null;
    canEdit: boolean;
    isBusy?: boolean;
    readMode?: boolean;
    onSelectPart: (partId: string) => void;
    onAdd: (kind: AddedKind) => void;
};

const placeholderPattern = /(\[[^\]]+\])/;

function WithPlaceholders({ text }: { text: string }) {
    return text.split(placeholderPattern).map((piece, index) =>
        placeholderPattern.test(piece) ? (
            <Fragment key={index}>
                <span className={styles.hidden}>To fill in: </span>
                <mark className={styles.placeholder}>{piece}</mark>
            </Fragment>
        ) : (
            piece
        ),
    );
}

function WithFlags({ text, flags }: { text: string; flags: Flag[] }) {
    const marked = flags.filter((flag) => flag.type !== "toFill" && wholeWords(flag.words).test(text));
    if (marked.length === 0) return <WithPlaceholders text={text} />;

    const [flag, ...rest] = marked;
    const isLegal = flag.type === "legal";

    return (
        <>
            {text.split(wholeWords(flag.words)).map((piece, index) => (
                <Fragment key={index}>
                    {index > 0 && (
                        <>
                            <span className={styles.hidden}>{isLegal ? "Needs proof: " : "Reword: "}</span>
                            <mark className={isLegal ? styles.legal : styles.brand}>{flag.words}</mark>
                        </>
                    )}
                    <WithFlags text={piece} flags={rest} />
                </Fragment>
            ))}
        </>
    );
}

const kindClass: Record<StoryPart["kind"], string> = {
    headline: styles.headline,
    subhead: styles.subhead,
    opening: styles.opening,
    paragraph: styles.paragraph,
    quote: styles.paragraph,
    image: styles.image,
    section: styles.section,
    about: styles.about,
    contact: styles.contact,
};

function textOf(part: StoryPart) {
    return part.kind === "quote" ? quoteText(part.text, part.attribution ?? "") : part.text;
}

function isEmpty(part: StoryPart) {
    return !`${part.heading ?? ""}${part.dateline ?? ""}${textOf(part)}`.trim();
}

function ImageBox() {
    return <span className={styles.imageBox}>Image placeholder</span>;
}

function ReadPart({ part }: { part: StoryPart }) {
    const classes = [styles.part, styles.read, kindClass[part.kind]].join(" ");
    const text = textOf(part);

    if (part.kind === "headline") return <h1 className={classes}>{text}</h1>;

    return (
        <div className={classes}>
            {part.kind === "image" && <ImageBox />}
            {part.heading && <h2 className={styles.partHeading}>{part.heading}</h2>}
            {(text || part.dateline) && <p className={styles.partText}>
                {part.dateline && <strong className={styles.dateline}>{part.dateline} </strong>}
                {text}
            </p>}
        </div>
    );
}

function emptyLabel(part: StoryPart) {
    return part.kind === "image" ? "Empty caption" : `Empty ${part.name.toLowerCase()}`;
}

function kindName(part: StoryPart) {
    return part.heading === undefined ? part.name : "Section";
}

function labelFor(part: StoryPart, parts: StoryPart[]) {
    const name = kindName(part);
    const alike = parts.filter((other) => kindName(other) === name);
    const label = alike.length > 1 ? `${name} ${alike.indexOf(part) + 1}` : name;
    return part.suggestion ? `${label}, AI suggestion` : label;
}

function PartBlock({
    part,
    label,
    flags,
    selected,
    canEdit,
    onSelect,
}: {
    part: StoryPart;
    label: string;
    flags: Flag[];
    selected: boolean;
    canEdit: boolean;
    onSelect: () => void;
}) {
    const classes = [styles.part, kindClass[part.kind], part.suggestion && styles.suggestion, selected && styles.selected]
        .filter(Boolean)
        .join(" ");
    const text = textOf(part);

    return (
        <button type="button" className={classes} aria-pressed={selected} disabled={!canEdit} onClick={onSelect}>
            <span className={styles.hidden}>{label}: </span>
            {part.kind === "image" && <ImageBox />}
            {part.heading && <span className={styles.partHeading}><WithFlags text={part.heading} flags={flags} /></span>}
            {(text || part.dateline) && <span className={styles.partText}>
                {part.dateline && <strong className={styles.dateline}><WithFlags text={part.dateline} flags={flags} /> </strong>}
                <WithFlags text={text} flags={flags} />
            </span>}
            {isEmpty(part) && canEdit && <span className={styles.empty}>{emptyLabel(part)}</span>}
        </button>
    );
}

export default function StoryCard({
    kindLabel,
    date,
    banner,
    bannerRef,
    action,
    parts,
    flags,
    selectedPartId,
    canEdit,
    isBusy = false,
    readMode = false,
    onSelectPart,
    onAdd,
}: StoryCardProps) {
    const shownParts = readMode ? parts.filter((part) => !isEmpty(part)) : parts;

    return (
        <article className={styles.card} aria-busy={isBusy}>
            {!readMode && <h1 className={styles.hidden}>{kindLabel} draft</h1>}
            <p className={styles.eyebrow}>
                <span>{kindLabel}</span>
                <time dateTime={date.iso}>{date.label}</time>
            </p>
            <div className={action ? `${styles.status} ${styles.pinned}` : styles.status}>
                <Banner ref={bannerRef} tabIndex={-1} variant={banner.variant} className={styles.banner}>
                    {banner.text}
                </Banner>
                {action && (
                    <Button variant="quiet" className={styles.action} onClick={action.onClick}>
                        {action.label}
                    </Button>
                )}
            </div>
            {shownParts.map((part) => (
                <Fragment key={part.id}>
                    {part.kind === "about" && <hr className={styles.divider} />}
                    {readMode ? (
                        <ReadPart part={part} />
                    ) : (
                        <PartBlock
                            part={part}
                            label={labelFor(part, parts)}
                            flags={flags.filter((flag) => flag.partId === part.id)}
                            selected={part.id === selectedPartId}
                            canEdit={canEdit}
                            onSelect={() => onSelectPart(part.id)}
                        />
                    )}
                </Fragment>
            ))}
            {!readMode && (
                <>
                    <hr className={styles.endDivider} />
                    <div className={styles.addRow}>
                        <span className={styles.addLabel}>Add</span>
                        <Button variant="quiet" className={styles.chip} disabled={!canEdit} onClick={() => onAdd("paragraph")}>Paragraph</Button>
                        <Button variant="quiet" className={styles.chip} disabled={!canEdit} onClick={() => onAdd("quote")}>Quote</Button>
                        <Button variant="quiet" className={styles.chip} disabled={!canEdit} onClick={() => onAdd("image")}>Image</Button>
                    </div>
                </>
            )}
        </article>
    );
}
