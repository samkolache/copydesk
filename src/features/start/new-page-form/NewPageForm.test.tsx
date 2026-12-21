import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import NewPageForm from "./NewPageForm";

const nameField = () => screen.getByRole("textbox", { name: /Product name/ });
const ideaField = () => screen.queryByRole("textbox", { name: /What is great about it/ });
const submit = () => fireEvent.submit(nameField().closest("form")!);

// jsdom has no ResizeObserver, which SegmentedControl uses to place its pill
beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class {
        observe() {}
        disconnect() {}
    });
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("NewPageForm", () => {
    it("starts with AI writes a draft picked", () => {
        render(<NewPageForm />);
        expect(screen.getByRole("radio", { name: "AI writes a draft" })).toBeChecked();
        expect(ideaField()).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Write my draft" })).toBeInTheDocument();
    });

    it("hides the idea field and changes the button for I'll write it", () => {
        render(<NewPageForm />);
        fireEvent.click(screen.getByRole("radio", { name: "I'll write it" }));
        expect(ideaField()).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Open a blank page" })).toBeInTheDocument();
    });

    it("is disabled until the fields it needs are filled", () => {
        render(<NewPageForm />);
        const button = screen.getByRole("button", { name: "Write my draft" });
        expect(button).toBeDisabled();

        fireEvent.change(nameField(), { target: { value: "Aura Lamp" } });
        expect(button).toBeDisabled();

        fireEvent.change(ideaField()!, { target: { value: "Wakes you up gently" } });
        expect(button).toBeEnabled();
    });

    it("stays disabled when fields only have spaces", () => {
        render(<NewPageForm />);
        fireEvent.change(nameField(), { target: { value: "   " } });
        fireEvent.change(ideaField()!, { target: { value: "   " } });
        expect(screen.getByRole("button", { name: "Write my draft" })).toBeDisabled();
    });

    it("stays disabled when a field is over its limit", () => {
        render(<NewPageForm />);
        fireEvent.change(nameField(), { target: { value: "x".repeat(31) } });
        fireEvent.change(ideaField()!, { target: { value: "Wakes you up gently" } });
        expect(screen.getByRole("button", { name: "Write my draft" })).toBeDisabled();
    });

    it("only needs the name for I'll write it", () => {
        render(<NewPageForm />);
        fireEvent.click(screen.getByRole("radio", { name: "I'll write it" }));
        fireEvent.change(nameField(), { target: { value: "Aura Lamp" } });
        expect(screen.getByRole("button", { name: "Open a blank page" })).toBeEnabled();
    });

    it("logs what was typed, trimmed, on submit", () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        render(<NewPageForm />);
        fireEvent.change(nameField(), { target: { value: " Aura Lamp " } });
        fireEvent.change(ideaField()!, { target: { value: "Wakes you up gently" } });
        submit();
        expect(log).toHaveBeenCalledWith({ mode: "ai", name: "Aura Lamp", idea: "Wakes you up gently" });
    });

    it("does not log the hidden idea field for I'll write it", () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        render(<NewPageForm />);
        fireEvent.change(ideaField()!, { target: { value: "Left over" } });
        fireEvent.click(screen.getByRole("radio", { name: "I'll write it" }));
        fireEvent.change(nameField(), { target: { value: "Aura Lamp" } });
        submit();
        expect(log).toHaveBeenCalledWith({ mode: "self", name: "Aura Lamp" });
    });

    it("does nothing on submit when not ready", () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        render(<NewPageForm />);
        submit();
        expect(log).not.toHaveBeenCalled();
    });
});
