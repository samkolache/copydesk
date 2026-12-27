import Badge from "@/components/badge/Badge";
import Banner from "@/components/banner/Banner";
import Button from "@/components/button/Button";
import { Card, CardActions, CardBody, CardInset } from "@/components/card/Card";
import type { StoryPart } from "../placeholderStory";
import { canAcceptRewrite, isOutOfDate, rewriteProblems, type Rewrite } from "../storyReducer";
import styles from "./RewriteSuggestion.module.css";

type RewriteSuggestionProps = {
    rewrite: Rewrite;
    part: StoryPart;
    onAccept: () => void;
    onReject: () => void;
    onTryAnother?: () => void;
    onStop?: () => void;
};

const labels = { rewrite: "Rewrite", shorten: "Shorter version", chat: "Suggested edit" } as const;

function messageFor(rewrite: Rewrite, outOfDate: boolean, hasProblems: boolean) {
    if (rewrite.status === "error") return { variant: "error", text: rewrite.message } as const;
    if (outOfDate) {
        return { variant: "warning", text: "Out of date. You changed this part after asking." } as const;
    }
    if (rewrite.status === "writing") return { variant: "primary", text: "AI is writing a suggestion..." } as const;
    if (rewrite.status === "stopped") {
        return { variant: "warning", text: "Stopped. An unfinished suggestion can’t be accepted." } as const;
    }
    if (hasProblems) return { variant: "warning", text: "This suggestion didn’t pass the checks." } as const;
    return { variant: "primary", text: "Suggestion ready. Your text changes only if you accept." } as const;
}

export default function RewriteSuggestion({
    rewrite,
    part,
    onAccept,
    onReject,
    onTryAnother,
    onStop,
}: RewriteSuggestionProps) {
    const label = labels[rewrite.task];
    const writing = rewrite.status === "writing";
    const outOfDate = isOutOfDate(rewrite, part);
    const problems = rewriteProblems(rewrite);
    const message = messageFor(rewrite, outOfDate, problems.length > 0);

    return (
        <Card role="group" aria-label={`AI suggestion: ${label}`}>
            <CardBody className={styles.body}>
                <Badge type="draft">{outOfDate ? "Out of date" : "AI suggestion"}</Badge>
                <Banner variant={message.variant}>{message.text}</Banner>
                {rewrite.text && (
                    <CardInset label={label} className={styles.inset}>
                        <p className={styles.text}>{rewrite.text}</p>
                    </CardInset>
                )}
                {rewrite.reason && <p className={styles.text}>{rewrite.reason}</p>}
                {problems.length > 0 && (
                    <ul className={styles.problems}>
                        {problems.map((problem) => (
                            <li key={problem}>{problem}</li>
                        ))}
                    </ul>
                )}
                <CardActions className={styles.actions}>
                    <Button variant="main" disabled={!canAcceptRewrite(rewrite, part)} onClick={onAccept}>Accept</Button>
                    <Button variant="secondary" onClick={onReject}>Reject</Button>
                    {onTryAnother && (
                        <Button variant="quiet" disabled={!writing && !part.text.trim()} onClick={writing ? onStop : onTryAnother}>
                            {writing ? "Stop" : "Try another"}
                        </Button>
                    )}
                </CardActions>
            </CardBody>
        </Card>
    );
}
