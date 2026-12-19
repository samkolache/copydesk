import { readFileSync } from "node:fs";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import ProgressSteps from "./ProgressSteps";
import styles from "./ProgressSteps.module.css";

const css = readFileSync("src/components/progress-steps/ProgressSteps.module.css", "utf8");
const source = readFileSync("src/components/progress-steps/ProgressSteps.tsx", "utf8");

const steps = ["One", "Two", "Three", "Four"];

function words() {
  return screen.getAllByRole("listitem").map((item) => item.querySelector(`.${styles.spoken}`)?.textContent);
}

describe("ProgressSteps", () => {
  it("is an ordered list named by its label, with one item per step", () => {
    render(<ProgressSteps label="Approval progress" steps={steps} current={0} />);
    const list = screen.getByRole("list", { name: "Approval progress" });
    expect(list.tagName).toBe("OL");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("marks steps before current as done and steps after it as not started", () => {
    render(<ProgressSteps label="Progress" steps={steps} current={2} />);
    expect(words()).toEqual(["done", "done", "current step", "not started"]);
    const items = screen.getAllByRole("listitem");
    expect(items[1]).toHaveClass(styles.done);
    expect(items[2]).toHaveClass(styles.current);
    expect(items[3]).toHaveClass(styles.notStarted);
  });

  it("separates the label from the spoken state", () => {
    render(<ProgressSteps label="Progress" steps={["One"]} current={0} />);
    expect(screen.getByRole("listitem").lastElementChild?.previousSibling?.textContent).toBe(" ");
  });

  it("puts aria-current on the current step only, and moves it when the step changes", () => {
    const { rerender } = render(<ProgressSteps label="Progress" steps={steps} current={0} />);
    const marked = () => screen.getAllByRole("listitem").map((item) => item.getAttribute("aria-current"));
    expect(marked()).toEqual(["step", null, null, null]);
    rerender(<ProgressSteps label="Progress" steps={steps} current={1} />);
    expect(marked()).toEqual([null, "step", null, null]);
  });

  it("complete marks every step done and none current", () => {
    const { container } = render(<ProgressSteps label="Progress" steps={steps} current={3} complete />);
    expect(words()).toEqual(["done", "done", "done", "done"]);
    expect(container.querySelector("[aria-current]")).toBeNull();
  });

  it("shows a check when done and a number when not, so color is never the only clue", () => {
    render(<ProgressSteps label="Progress" steps={steps} current={1} />);
    const circles = screen.getAllByRole("listitem").map((item) => item.querySelector(`.${styles.circle}`));
    expect(circles[0]?.querySelector("svg")).toBeInTheDocument();
    expect(circles[0]).toHaveTextContent("");
    expect(circles.slice(1).map((circle) => circle?.textContent)).toEqual(["2", "3", "4"]);
    expect(circles.slice(1).every((circle) => !circle?.querySelector("svg"))).toBe(true);
    circles.forEach((circle) => expect(circle).toHaveAttribute("aria-hidden", "true"));
  });

  it.each([
    [-1, "not started"],
    [4, "done"],
  ])("does not break when current is %i", (current, word) => {
    render(<ProgressSteps label="Progress" steps={steps} current={current} />);
    expect(words()).toEqual([word, word, word, word]);
  });

  it("renders nothing without steps", () => {
    const { container } = render(<ProgressSteps label="Progress" steps={[]} current={0} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("takes ol attributes and className", () => {
    render(<ProgressSteps label="Progress" steps={steps} current={0} id="one" className="extra" />);
    const list = screen.getByRole("list");
    expect(list).toHaveAttribute("id", "one");
    expect(list).toHaveClass(styles.steps, "extra");
  });

  it("has no controls and takes no focus", () => {
    const { container } = render(<ProgressSteps label="Progress" steps={steps} current={1} />);
    expect(container.querySelector("a, button, input, [tabindex]")).toBeNull();
  });

  it("does not know about drafts, editors or legal", () => {
    expect(source).not.toMatch(/draft|editor|legal|approv/i);
  });
});

describe("ProgressSteps styles", () => {
  it("makes the current label bold", () => {
    expect(css).toMatch(/\.current \.label \{\s*font-weight: var\(--font-weight-title\)/);
  });

  it("saves room for the bold label, so nothing moves when the step changes", () => {
    render(<ProgressSteps label="Progress" steps={["One"]} current={3} />);
    expect(screen.getByText("One")).toHaveAttribute("data-label", "One");
    expect(css).toMatch(/\.label::after \{\s*content: attr\(data-label\);[^}]*font-weight: var\(--font-weight-title\)/);
  });

  it("fades with the duration tokens, which are zero when reduced motion is on", () => {
    const transitions = css.match(/transition:[^;]+;/g) ?? [];
    expect(transitions).toHaveLength(3);
    transitions.forEach((rule) => expect(rule).toContain("var(--duration-slow)"));
    expect(css).not.toMatch(/\d+m?s\b/);
  });

  it("has no hover, pointer or outside margin", () => {
    expect(css).not.toMatch(/:hover|cursor|margin(?!: 0;)/);
  });

  it("uses tokens for every color", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
});

describe("accessibility", () => {
  it.each([false, true])("has no axe violations (complete: %s)", async (complete) => {
    const { container } = render(
      <ProgressSteps label="Progress" steps={steps} current={1} complete={complete} />,
    );
    // jsdom has no layout, so contrast is checked in a real browser instead
    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});
