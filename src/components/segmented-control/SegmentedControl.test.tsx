import { readFileSync } from "node:fs";
import { useState } from "react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import SegmentedControl from "./SegmentedControl";
import styles from "./SegmentedControl.module.css";

const css = readFileSync("src/components/segmented-control/SegmentedControl.module.css", "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = readFileSync("src/styles/tokens.css", "utf8");

const roles = [
  { value: "marketer", label: "Marketer" },
  { value: "editor", label: "Editor" },
  { value: "legal", label: "Legal" },
] as const;
type Role = (typeof roles)[number]["value"];

const noop = () => {};
const radio = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name });

// jsdom has no layout or ResizeObserver, so each option is given a made-up size
let scale = 1;
let observers: { callback: () => void; targets: Element[] }[] = [];
const resize = () => act(() => observers.forEach(({ callback }) => callback()));

beforeEach(() => {
  scale = 1;
  observers = [];
  vi.stubGlobal("ResizeObserver", class {
    entry: (typeof observers)[number];
    constructor(callback: () => void) {
      this.entry = { callback, targets: [] };
      observers.push(this.entry);
    }
    observe(target: Element) { this.entry.targets.push(target); }
    disconnect() { observers = observers.filter((entry) => entry !== this.entry); }
  });
  const index = (element: HTMLElement) => [...element.parentElement!.querySelectorAll("label")].indexOf(element as HTMLLabelElement);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
    return this.tagName === "LABEL" ? index(this) * 100 * scale : 0;
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.tagName === "LABEL" ? (80 + index(this)) * scale : 0;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Controlled({ start = "marketer", label = "Act as" }: { start?: Role; label?: string }) {
  const [value, setValue] = useState<Role>(start);
  return <SegmentedControl label={label} options={roles} value={value} onChange={setValue} />;
}

function pillOf(container: HTMLElement) {
  const track = container.querySelector<HTMLElement>(`.${styles.track}`)!;
  return [track.style.getPropertyValue("--pill-x"), track.style.getPropertyValue("--pill-width")];
}

describe("SegmentedControl", () => {
  it("is a fieldset named by its legend, with real radios", () => {
    const { container } = render(<Controlled />);
    const group = screen.getByRole("group", { name: "Act as" });
    expect(group.tagName).toBe("FIELDSET");
    expect(group.querySelector("legend")).toHaveTextContent("Act as");
    expect(screen.getAllByRole("radio").every((element) => element.tagName === "INPUT")).toBe(true);
    expect(container.querySelector("button, [role]")).toBeNull();
  });

  it("hides the label on screen but keeps the name", () => {
    render(<SegmentedControl label="Act as" hideLabel options={roles} value="legal" onChange={noop} />);
    expect(screen.getByRole("group", { name: "Act as" })).toBeInTheDocument();
    expect(screen.getByText("Act as")).toHaveClass(styles.hiddenLabel);
  });

  it("calls onChange once with the picked value", () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="Act as" options={roles} value="marketer" onChange={onChange} />);
    fireEvent.click(radio("Legal"));
    expect(onChange.mock.calls).toEqual([["legal"]]);
  });

  it("does not keep its own value", () => {
    const { container, rerender } = render(
      <SegmentedControl label="Act as" options={roles} value="marketer" onChange={noop} />,
    );
    fireEvent.click(radio("Legal"));
    expect(radio("Marketer")).toBeChecked();
    expect(pillOf(container)).toEqual(["0px", "80px"]);

    rerender(<SegmentedControl label="Act as" options={roles} value="legal" onChange={noop} />);
    expect(radio("Legal")).toBeChecked();
    expect(pillOf(container)).toEqual(["200px", "82px"]);
  });

  it("keeps two controls on one page separate", () => {
    render(<><Controlled label="One" /><Controlled label="Two" /></>);
    const [first, second] = screen.getAllByRole<HTMLInputElement>("radio", { name: "Legal" });
    fireEvent.click(first);
    expect(first).toBeChecked();
    expect(second).not.toBeChecked();
    expect(first.name).not.toBe(second.name);
  });

  it("places one pill behind the picked option and moves it", () => {
    const { container } = render(<Controlled start="editor" />);
    expect(container.querySelectorAll(`.${styles.pill}`)).toHaveLength(1);
    expect(container.querySelector("[data-ready]")).not.toBeNull();
    expect(pillOf(container)).toEqual(["100px", "81px"]);
    fireEvent.click(radio("Legal"));
    expect(pillOf(container)).toEqual(["200px", "82px"]);
  });

  it("lines the pill up again when an option changes size", () => {
    const { container } = render(<Controlled start="editor" />);
    const watched = observers.flatMap(({ targets }) => targets);
    expect(watched).toEqual(expect.arrayContaining([...container.querySelectorAll("label")]));
    scale = 2;
    resize();
    expect(pillOf(container)).toEqual(["200px", "162px"]);
  });

  it("is regular unless told to be small, and accepts fieldset attributes", () => {
    const { rerender } = render(<Controlled />);
    expect(screen.getByRole("group")).toHaveClass(styles.group, styles.regular);
    rerender(
      <SegmentedControl label="Act as" options={roles} value="legal" onChange={noop} size="small" className="extra" id="role" />,
    );
    const group = screen.getByRole("group");
    expect(group).toHaveClass(styles.group, styles.small, "extra");
    expect(group).not.toHaveClass(styles.regular);
    expect(group).toHaveAttribute("id", "role");
  });

  it("rejects a value that is not an option", () => {
    // Checked by tsc: an unused @ts-expect-error fails the typecheck
    // @ts-expect-error "admin" is not one of the roles
    const element = <SegmentedControl label="Act as" options={roles} value="admin" onChange={noop} />;
    expect(element).toBeTruthy();
  });

  it("uses only tokens, sets no outside margin, and keeps blue for the focus ring", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i);
    expect(css.match(/margin[\w-]*:[^;]+/g)?.every((rule) => /:\s*0$/.test(rule))).toBe(true);
    const blue = css.match(/[^;{}]*--color-action[^;{}]*/g);
    expect(blue).toHaveLength(1);
    expect(blue![0]).toContain("outline");
  });

  it.each([
    ["not picked", "--color-track-text", "--color-track"],
    ["hover", "--color-text", "--color-track"],
    ["picked", "--color-surface", "--color-text"],
    ["label on the page", "--color-text-quiet", "--color-page"],
    ["label on a surface", "--color-text-quiet", "--color-surface"],
  ])("has readable text: %s", (_, text, background) => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5]
        .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const colors = (token: string) =>
      tokens.match(new RegExp(`${token}: light-dark\\((#\\w{6}), (#\\w{6})\\)`))!.slice(1).map(luminance);
    const [front, back] = [colors(text), colors(background)];
    for (const mode of [0, 1]) {
      const [dark, light] = [front[mode], back[mode]].sort((a, b) => a - b);
      expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("has no axe problems", async () => {
    const { container } = render(<Controlled />);
    // jsdom has no layout, so contrast is checked from the tokens above and in a real browser
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(results.violations).toEqual([]);
  });
});
