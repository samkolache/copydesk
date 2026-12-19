import { readFileSync } from "node:fs";
import { createRef, useState } from "react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import TextArea from "./TextArea";
import TextField from "./TextField";
import styles from "./Field.module.css";

const css = readFileSync("src/components/text-field/Field.module.css", "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");

const noop = () => {};

describe.each([
  ["TextField", TextField, "INPUT"],
  ["TextArea", TextArea, "TEXTAREA"],
] as const)("%s", (_, Component, tag) => {
  // The two components share these props, so one type covers both here
  const Control = Component as typeof TextField;
  const control = () => screen.getByRole<HTMLInputElement>("textbox");

  function Controlled(props: { characterLimit?: number }) {
    const [value, setValue] = useState("");
    return <Control label="Headline" value={value} onChange={(e) => setValue(e.target.value)} {...props} />;
  }
  const type = (length: number) =>
    fireEvent.change(control(), { target: { value: "a".repeat(length) } });

  it("is a real control with a real label", () => {
    render(<Control label="Headline" value="" onChange={noop} />);
    expect(control().tagName).toBe(tag);
    expect(control()).toHaveAccessibleName("Headline");
    expect(control().labels).toHaveLength(1);
  });

  it("gives each field its own id, or uses the one it is given", () => {
    render(
      <>
        <Control label="One" value="" onChange={noop} />
        <Control label="Two" value="" onChange={noop} />
        <Control label="Three" id="three" value="" onChange={noop} />
      </>,
    );
    const ids = screen.getAllByRole("textbox").map((element) => element.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids[2]).toBe("three");
  });

  it("passes attributes and ref to the control, and className to the wrapper", () => {
    const ref = createRef<HTMLInputElement>();
    const { container } = render(
      <Control ref={ref} label="Headline" value="" onChange={noop} name="headline" className="extra" />,
    );
    expect(control()).toHaveAttribute("name", "headline");
    expect(ref.current).toBe(control());
    expect(container.firstElementChild).toHaveClass(styles.field, "extra");
  });

  it("lets the parent own the value", () => {
    const onChange = vi.fn();
    render(<Control label="Headline" value="Old" onChange={onChange} />);
    fireEvent.change(control(), { target: { value: "New" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(control()).toHaveValue("Old");
  });

  it("marks the box as filled only when there is text", () => {
    const { container, rerender } = render(<Control label="Headline" value="" onChange={noop} />);
    const box = container.querySelector(`.${styles.box}`);
    expect(box).toHaveAttribute("data-filled", "false");
    rerender(<Control label="Headline" value="Hi" onChange={noop} />);
    expect(box).toHaveAttribute("data-filled", "true");
  });

  it("shows * when required, without reading it out", () => {
    render(<Control label="Headline" required value="" onChange={noop} />);
    expect(screen.getByText("*")).toHaveAttribute("aria-hidden", "true");
    expect(control()).toBeRequired();
    expect(control()).toHaveAccessibleName("Headline");
  });

  it("reads help text with the field, and keeps the caller's description", () => {
    render(
      <>
        <p id="outside">Shown on the home page.</p>
        <Control label="Headline" helpText="Keep it short." aria-describedby="outside" value="" onChange={noop} />
      </>,
    );
    expect(control()).toHaveAccessibleDescription("Shown on the home page. Keep it short.");
    expect(control()).not.toHaveAttribute("aria-invalid");
  });

  it("replaces the help text with the error, announced politely", () => {
    const { rerender } = render(<Control label="Headline" helpText="Keep it short." value="" onChange={noop} />);
    rerender(<Control label="Headline" helpText="Keep it short." error="Add a headline." value="" onChange={noop} />);
    expect(screen.queryByText("Keep it short.")).not.toBeInTheDocument();
    expect(screen.getByText("Add a headline.")).toHaveAttribute("aria-live", "polite");
    expect(control()).toHaveAccessibleDescription("Add a headline.");
    expect(control()).toBeInvalid();
  });

  it("shows the count, turns it red when over, and never blocks typing", () => {
    render(<Controlled characterLimit={60} />);
    type(12);
    expect(screen.getByText("12 / 60")).not.toHaveClass(styles.over);
    type(60);
    expect(screen.getByText("60 / 60")).not.toHaveClass(styles.over);
    type(61);
    expect(screen.getByText("61 / 60")).toHaveClass(styles.over);
    expect(control().value).toHaveLength(61);
    expect(control()).not.toHaveAttribute("maxlength");
  });

  it("has no count without a limit", () => {
    const { container } = render(<Controlled />);
    expect(container.querySelector(`.${styles.count}`)).toBeNull();
  });

  it("announces the limit once when near and once when over, not on every letter", () => {
    const { container } = render(<Controlled characterLimit={60} />);
    const status = container.querySelector(`.${styles.status}`);
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText("0 / 60").closest("[aria-live]")).toBeNull();

    const heard = [53, 54, 55, 60, 61, 62].map((length) => {
      type(length);
      return status?.textContent;
    });
    const near = "Near the 60 character limit";
    const over = "Over the 60 character limit";
    expect(heard).toEqual(["", near, near, near, over, over]);
  });

  it("does not decide by itself that something is an error", () => {
    const { container } = render(<Control label="Headline" required characterLimit={1} value="Too long" onChange={noop} />);
    expect(container.firstElementChild).toHaveAttribute("data-error", "false");
    expect(control()).not.toHaveAttribute("aria-invalid");
  });

  it("can be disabled", () => {
    render(<Control label="Headline" disabled value="" onChange={noop} />);
    expect(control()).toBeDisabled();
  });

  it("has no placeholder and no icons", () => {
    const { container } = render(<Control label="Headline" value="" onChange={noop} />);
    expect(control()).not.toHaveAttribute("placeholder");
    expect(container.querySelector("svg, img")).toBeNull();
    // @ts-expect-error placeholder is not allowed
    expect(<TextField label="Headline" value="" onChange={noop} placeholder="No" />).toBeTruthy();
    // @ts-expect-error placeholder is not allowed
    expect(<TextArea label="Headline" value="" onChange={noop} placeholder="No" />).toBeTruthy();
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <>
        <Control label="Plain" value="" onChange={noop} />
        <Control label="Help" required helpText="Keep it short." characterLimit={5} value="Too long" onChange={noop} />
        <Control label="Error" error="Add a headline." value="" onChange={noop} />
        <Control label="Disabled" disabled value="" onChange={noop} />
      </>,
    );
    // jsdom has no layout, so contrast is checked in a real browser instead
    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});

describe("Field styles", () => {
  it("sets no max width, outside margin or shadow", () => {
    expect(css).not.toMatch(/max-width|box-shadow|drop-shadow/);
    const margins = css.match(/margin[^;]*;/g) ?? [];
    expect(margins.every((rule) => rule === "margin: 0;")).toBe(true);
  });

  it("uses tokens for every color", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
});
