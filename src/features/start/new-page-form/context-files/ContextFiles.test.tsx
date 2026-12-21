import { describe, expect, it } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ContextFiles from "./ContextFiles";

function Harness({ start = [] }: { start?: File[] }) {
    const [files, setFiles] = useState<File[]>(start);
    return <ContextFiles files={files} onChange={setFiles} />;
}

const input = () => document.querySelector<HTMLInputElement>('input[type="file"]')!;
const pick = (files: File[]) => fireEvent.change(input(), { target: { files } });
const textFile = (name: string) => new File(["a"], name);

describe("ContextFiles", () => {
    it("starts empty and marked optional", () => {
        render(<Harness />);
        expect(screen.getByText("Optional")).toBeInTheDocument();
        expect(screen.queryByRole("list")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Add context/ })).toHaveAccessibleDescription(/Up to 6 files/);
    });

    it("lists picked files with their badge and size", () => {
        render(<Harness />);
        pick([textFile("facts.txt"), new File(["a"], "shot.png")]);
        expect(screen.getByText("2 of 6")).toBeInTheDocument();
        expect(screen.getByText("facts.txt")).toBeInTheDocument();
        expect(screen.getByText("TXT")).toBeInTheDocument();
        expect(screen.getByText("IMG")).toBeInTheDocument();
    });

    it("rejects a type it can't read and adds nothing", () => {
        render(<Harness />);
        pick([textFile("brief.pdf")]);
        expect(screen.getByRole("alert")).toHaveTextContent("brief.pdf can't be used.");
        expect(screen.getByText("Optional")).toBeInTheDocument();
    });

    it("rejects a pick that goes over 6 files", () => {
        render(<Harness start={[1, 2, 3, 4, 5].map((i) => textFile(`${i}.txt`))} />);
        pick([textFile("6.txt"), textFile("7.txt")]);
        expect(screen.getByRole("alert")).toHaveTextContent("You can add up to 6 files.");
        expect(screen.getByText("5 of 6")).toBeInTheDocument();
    });

    it("skips a file that's already added", () => {
        const file = textFile("facts.txt");
        render(<Harness start={[file]} />);
        pick([file]);
        expect(screen.getByText("1 of 6")).toBeInTheDocument();
    });

    it("disables Add context when full", () => {
        render(<Harness start={[1, 2, 3, 4, 5, 6].map((i) => textFile(`${i}.txt`))} />);
        expect(screen.getByRole("button", { name: /Add context/ })).toBeDisabled();
    });

    it("removes a file and clears the error", () => {
        render(<Harness start={[textFile("facts.txt")]} />);
        pick([textFile("brief.pdf")]);
        fireEvent.click(screen.getByRole("button", { name: "Remove facts.txt" }));
        expect(screen.queryByText("facts.txt")).not.toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(screen.getByText("Optional")).toBeInTheDocument();
    });
});
