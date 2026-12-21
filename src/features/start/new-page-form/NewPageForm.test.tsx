import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import NewPageForm from "./NewPageForm";
import { getPendingFiles, setPendingFiles } from "@/lib/draft/pendingFiles";

const push = vi.fn();
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push }),
}));

const productField = () => screen.getByRole("textbox", { name: /Product name/ });
const detailField = () => screen.queryByRole("textbox", { name: /What is great about it/ });
const submit = () => fireEvent.submit(productField().closest("form")!);

// jsdom has no ResizeObserver, which SegmentedControl uses to place its pill
beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class {
        observe() {}
        disconnect() {}
    });
});

afterEach(() => {
    push.mockClear();
    setPendingFiles([]);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("NewPageForm", () => {
    it("starts with Newsroom post picked and explains it", () => {
        render(<NewPageForm />);
        const newsroom = screen.getByRole("radio", { name: "Newsroom post" });
        expect(newsroom).toBeChecked();
        expect(screen.getByRole("group", { name: "What are you writing?" })).toHaveAccessibleDescription(
            "News about a product. Facts first, a quote, then price and availability.",
        );
        expect(detailField()).toBeInTheDocument();
    });

    it("changes the line and the second field for Story", () => {
        render(<NewPageForm />);
        fireEvent.click(screen.getByRole("radio", { name: "Story" }));
        expect(screen.getByRole("group", { name: "What are you writing?" })).toHaveAccessibleDescription(
            "Told through people. Warm, personal, no prices or sales talk.",
        );
        expect(detailField()).not.toBeInTheDocument();
        expect(screen.getByRole("textbox", { name: /What is the story/ })).toBeInTheDocument();
        expect(productField()).toBeInTheDocument();
    });

    it("goes to the draft page with the kind and what was typed", () => {
        render(<NewPageForm />);
        fireEvent.click(screen.getByRole("radio", { name: "Story" }));
        fireEvent.change(productField(), { target: { value: "Night shift" } });
        fireEvent.change(screen.getByRole("textbox", { name: /What is the story/ }), {
            target: { value: "A nurse and her lamp" },
        });
        submit();
        expect(push).toHaveBeenCalledWith("/draft?kind=story&product=Night+shift&detail=A+nurse+and+her+lamp");
    });

    it("starts with AI writes a draft picked", () => {
        render(<NewPageForm />);
        expect(screen.getByRole("radio", { name: "AI writes a draft" })).toBeChecked();
        expect(detailField()).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Write my draft" })).toBeInTheDocument();
    });

    it("hides the second field and changes the button for I'll write it", () => {
        render(<NewPageForm />);
        fireEvent.click(screen.getByRole("radio", { name: "I'll write it" }));
        expect(detailField()).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Add context/ })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Open a blank page" })).toBeInTheDocument();
    });

    it("is disabled until the fields it needs are filled", () => {
        render(<NewPageForm />);
        const button = screen.getByRole("button", { name: "Write my draft" });
        expect(button).toBeDisabled();

        fireEvent.change(productField(), { target: { value: "Aura Lamp" } });
        expect(button).toBeDisabled();

        fireEvent.change(detailField()!, { target: { value: "Wakes you up gently" } });
        expect(button).toBeEnabled();
    });

    it("stays disabled when fields only have spaces", () => {
        render(<NewPageForm />);
        fireEvent.change(productField(), { target: { value: "   " } });
        fireEvent.change(detailField()!, { target: { value: "   " } });
        expect(screen.getByRole("button", { name: "Write my draft" })).toBeDisabled();
    });

    it("stays disabled when a field is over its limit", () => {
        render(<NewPageForm />);
        fireEvent.change(productField(), { target: { value: "x".repeat(31) } });
        fireEvent.change(detailField()!, { target: { value: "Wakes you up gently" } });
        expect(screen.getByRole("button", { name: "Write my draft" })).toBeDisabled();
    });

    it("only needs the product name for I'll write it", () => {
        render(<NewPageForm />);
        fireEvent.click(screen.getByRole("radio", { name: "I'll write it" }));
        fireEvent.change(productField(), { target: { value: "Aura Lamp" } });
        expect(screen.getByRole("button", { name: "Open a blank page" })).toBeEnabled();
    });

    it("trims what was typed and hands over the files on submit", () => {
        render(<NewPageForm />);
        const file = new File(["Price: $299"], "facts.txt");
        fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
        fireEvent.change(productField(), { target: { value: " Aura Lamp " } });
        fireEvent.change(detailField()!, { target: { value: "Wakes you up gently" } });
        submit();
        expect(push).toHaveBeenCalledWith("/draft?kind=newsroom&product=Aura+Lamp&detail=Wakes+you+up+gently");
        expect(getPendingFiles()).toEqual([file]);
    });

    it("does not log the hidden second field for I'll write it", () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        render(<NewPageForm />);
        fireEvent.change(detailField()!, { target: { value: "Left over" } });
        fireEvent.click(screen.getByRole("radio", { name: "I'll write it" }));
        fireEvent.change(productField(), { target: { value: "Aura Lamp" } });
        submit();
        expect(log).toHaveBeenCalledWith({ kind: "newsroom", mode: "self", product: "Aura Lamp" });
        expect(push).not.toHaveBeenCalled();
    });

    it("does nothing on submit when not ready", () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        render(<NewPageForm />);
        submit();
        expect(log).not.toHaveBeenCalled();
        expect(push).not.toHaveBeenCalled();
    });
});
