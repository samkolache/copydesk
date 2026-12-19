import type { FormEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Button from "./Button";

describe("Button", () => {
  it("defaults type to button", () => {
    render(<Button>Undo</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });

  it("lets the caller set type to submit", () => {
    render(<Button type="submit">Send for review</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "submit");
  });

  it("calls onClick when it is not loading", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Undo</Button>);
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("Button while loading", () => {
  it("ignores clicks", () => {
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>Undo</Button>);
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("does not submit its form", () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    const form = (loading: boolean) => (
      <form onSubmit={onSubmit}>
        <Button type="submit" loading={loading}>Send for review</Button>
      </form>
    );

    // Submits normally first, so we know the form is wired up
    const { rerender } = render(form(false));
    fireEvent.click(screen.getByRole("button"));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    rerender(form(true));
    fireEvent.click(screen.getByRole("button"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("keeps focus when loading starts", () => {
    const { rerender } = render(<Button>Send for review</Button>);
    const button = screen.getByRole("button");
    button.focus();

    rerender(<Button loading>Send for review</Button>);
    expect(button).toHaveFocus();
    // jsdom can keep focus on a disabled button, so check this too
    expect(button).not.toHaveAttribute("disabled");
  });

  it("tells screen readers it is busy and unavailable", () => {
    render(<Button loading>Send for review</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
  });

  it("shows loadingLabel, or the normal label without one", () => {
    const { rerender } = render(
      <Button loading loadingLabel="Sending…">Send for review</Button>,
    );
    expect(screen.getByText("Sending…")).toBeInTheDocument();

    rerender(<Button loading>Send for review</Button>);
    // One hidden copy holds the width, one sits next to the spinner
    expect(screen.getAllByText("Send for review")).toHaveLength(2);
  });
});
