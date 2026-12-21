import { Card } from "@/components/card/Card";
import type { Part } from "@/lib/draft/parseDraft";
import { toBlocks, type Block } from "./toBlocks";
import styles from "./DraftCard.module.css";

type DraftCardProps = {
    parts: Part[];
};

const placeholderPattern = /(\[\[[^\]]*\]\])/;

function WithPlaceholders({ text }: { text: string }) {
    return text.split(placeholderPattern).map((piece, index) => {
        const match = piece.match(/^\[\[([^:\]]+):\s*([^\]]*)\]\]$/);
        if (!match) return piece;

        return (
            <mark key={index} className={styles.placeholder} title={match[1]}>
                {match[2]}
            </mark>
        );
    });
}

function BlockView({ block }: { block: Block }) {
    if (block.kind === "bullets") {
        return (
            <ul className={styles.bullets}>
                {block.items.map((item, index) => (
                    <li key={index}><WithPlaceholders text={item} /></li>
                ))}
            </ul>
        );
    }

    if (block.kind === "quote") {
        return (
            <figure className={styles.quote}>
                <blockquote>
                    <p><WithPlaceholders text={block.text} /></p>
                </blockquote>
                {block.who && (
                    <figcaption className={styles.who}>
                        <WithPlaceholders text={block.who} />
                    </figcaption>
                )}
            </figure>
        );
    }

    const { part } = block;
    const text = <WithPlaceholders text={part.text} />;

    switch (part.type) {
        case "dateline":
            return <p className={styles.dateline}>{text}</p>;
        case "section":
            return <h2 className={styles.section}>{text}</h2>;
        case "caption":
            return <p className={styles.caption}>{text}</p>;
        case "attribution":
            return <p className={styles.who}>{text}</p>;
        case "unknown":
            return <p className={styles.unknown}>{text}</p>;
        default:
            return <p className={styles.paragraph}>{text}</p>;
    }
}

export default function DraftCard({ parts }: DraftCardProps) {
    const headline = parts.find((part) => part.type === "headline");
    const subhead = parts.find((part) => part.type === "subhead");
    const body = parts.filter((part) => part.type !== "headline" && part.type !== "subhead");

    return (
        <Card className={styles.card}>
            <p className={styles.meta}>
                <span>Press release</span>
                <time dateTime="2026-12-21">December 21, 2026</time>
            </p>
            <p>banner</p>
            <hgroup className={styles.titles}>
                {headline && <h1 className={styles.headline}><WithPlaceholders text={headline.text} /></h1>}
                {subhead && <p className={styles.subhead}><WithPlaceholders text={subhead.text} /></p>}
            </hgroup>
            {toBlocks(body).map((block, index) => (
                <BlockView key={index} block={block} />
            ))}
        </Card>
    );
}
