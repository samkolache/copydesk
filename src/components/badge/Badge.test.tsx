import { readFileSync } from "node:fs";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import Badge from "./Badge";
import styles from "./Badge.module.css";

const css = readFileSync("src/components/badge/Badge.module.css", "utf8");

const types = [
  ["draft", "Draft"],
  ["inReview", "In review"],
  ["brand", "Brand"],
  ["legal", "Legal"],
  ["approved", "Approved"],
  ["sentBack", "Sent back"],
] as const;

describe("Badge", () => {
  it.each(types)("%s is a span that says %s", (type, words) => {
    render(<Badge type={type} />);
    const badge = screen.getByText(words);
    expect(badge.tagName).toBe("SPAN");
    expect(styles[type]).toBeTruthy();
    expect(badge).toHaveClass(styles.badge, styles[type]);
  });

  it("lets children replace the default words", () => {
    render(<Badge type="legal">May need proof</Badge>);
    expect(screen.getByText("May need proof")).toBeInTheDocument();
    expect(screen.queryByText("Legal")).not.toBeInTheDocument();
  });

  it.each(["", "   "])("never shows without text (children: '%s')", (text) => {
    render(<Badge type="draft">{text}</Badge>);
    expect(screen.getByText("Draft")).toBeInTheDocument();
  });

  it("takes span attributes and className, and keeps type off the element", () => {
    render(<Badge type="brand" id="one" className="extra" data-testid="badge" />);
    const badge = screen.getByTestId("badge");
    expect(badge).toHaveAttribute("id", "one");
    expect(badge).toHaveClass(styles.badge, styles.brand, "extra");
    expect(badge).not.toHaveAttribute("type");
  });

  it("is not a control and takes no focus", () => {
    render(<Badge type="draft" />);
    const badge = screen.getByText("Draft");
    expect(badge).not.toHaveAttribute("role");
    expect(badge).not.toHaveAttribute("tabindex");
    badge.focus();
    expect(badge).not.toHaveFocus();
  });

  it("holds only text, with no icons or dots", () => {
    render(<Badge type="approved" />);
    expect(screen.getByText("Approved").childElementCount).toBe(0);
  });

  // Never runs. `tsc` fails if either line stops being an error.
  it("must be given one of the six types", () => {
    const wrong = () => [
      // @ts-expect-error type is required
      <Badge key="missing" />,
      // @ts-expect-error not one of the six types
      <Badge key="unknown" type="urgent" />,
    ];
    expect(wrong).toBeTypeOf("function");
  });
});

describe("Badge styles", () => {
  it("has no all caps, margin, border, shadow or drawn dots", () => {
    expect(css).not.toMatch(/text-transform|margin|border(?!-radius)|shadow|::|background-image/);
  });

  it("uses tokens for every color", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
});

describe("accessibility", () => {
  it("has no axe violations", async () => {
    const { container } = render(<>{types.map(([type]) => <Badge key={type} type={type} />)}</>);
    // jsdom has no layout, so contrast is checked in a real browser instead
    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});
