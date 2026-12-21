import { readFileSync } from "node:fs";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import Banner from "./Banner";
import styles from "./Banner.module.css";

const css = readFileSync("src/components/banner/Banner.module.css", "utf8");

const variants = [
  ["primary", "status", "AI is writing this draft."],
  ["success", "status", "The story was approved."],
  ["warning", "status", "Facts still need filling in."],
  ["error", "alert", "The draft couldn't be finished."],
] as const;

describe("Banner", () => {
  it.each(variants)("%s is a <p> with role %s", (variant, role, text) => {
    render(<Banner variant={variant}>{text}</Banner>);
    const banner = screen.getByRole(role);
    expect(banner.tagName).toBe("P");
    expect(banner).toHaveTextContent(text);
    expect(styles[variant]).toBeTruthy();
    expect(banner).toHaveClass(styles.banner, styles[variant]);
  });

  it("defaults to primary", () => {
    render(<Banner>AI is writing this draft.</Banner>);
    expect(screen.getByRole("status")).toHaveClass(styles.primary);
  });

  it("only error interrupts the screen reader", () => {
    render(
      <>
        <Banner variant="primary">One</Banner>
        <Banner variant="success">Two</Banner>
        <Banner variant="warning">Three</Banner>
        <Banner variant="error">Four</Banner>
      </>,
    );
    expect(screen.getAllByRole("status")).toHaveLength(3);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("announces a text change in the same live region", () => {
    const { rerender } = render(<Banner variant="primary">{""}</Banner>);
    const region = screen.getByRole("status");
    rerender(<Banner variant="primary">AI is writing this draft.</Banner>);
    expect(screen.getByRole("status")).toBe(region);
    expect(region).toHaveTextContent("AI is writing this draft.");
  });

  it("takes p attributes and className, and keeps variant off the element", () => {
    render(<Banner variant="success" id="one" className="extra" data-testid="banner">Approved.</Banner>);
    const banner = screen.getByTestId("banner");
    expect(banner).toHaveAttribute("id", "one");
    expect(banner).toHaveClass(styles.banner, styles.success, "extra");
    expect(banner).not.toHaveAttribute("variant");
  });

  it("is not a control and never takes focus", () => {
    render(<Banner variant="error">The draft couldn&apos;t be finished.</Banner>);
    const banner = screen.getByRole("alert");
    expect(banner).not.toHaveAttribute("tabindex");
    banner.focus();
    expect(banner).not.toHaveFocus();
  });

  it("holds only text, with no close button, icon or link", () => {
    render(<Banner>The story was approved.</Banner>);
    const banner = screen.getByRole("status");
    expect(banner.childElementCount).toBe(0);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("never cuts long text off", () => {
    expect(css).not.toMatch(/text-overflow|line-clamp|white-space:\s*nowrap|overflow:\s*hidden/);
    expect(css).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("drops its padding when empty, so a waiting live region shows no box", () => {
    expect(css).toMatch(/\.banner:empty\s*{\s*padding:\s*0;?\s*}/);
  });

  // Never runs. `tsc` fails if any line stops being an error.
  it("only takes the four variants, a string message, and no role", () => {
    const wrong = () => [
      // @ts-expect-error not one of the four variants
      <Banner key="unknown" variant="info">Hi</Banner>,
      // @ts-expect-error the message is required
      <Banner key="missing" />,
      // @ts-expect-error only text, no icons or links
      <Banner key="node"><strong>Bold</strong></Banner>,
      // @ts-expect-error the role comes from the variant
      <Banner key="role" role="alert">Hi</Banner>,
    ];
    expect(wrong).toBeTypeOf("function");
  });
});

describe("Banner styles", () => {
  it("sets no outside margin, and has no border, shadow, icon or animation", () => {
    expect(css).toMatch(/margin:\s*0;/);
    expect(css).not.toMatch(/margin-|margin:(?!\s*0;)|border(?!-radius|-box)|shadow|::|background-image|animation|transition/);
  });

  it("uses tokens for every color, size and space", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|\d+px|\d+rem/i);
  });

  it("uses only the four token pairs for colour", () => {
    const colours = css.match(/var\(--color-[a-z-]+\)/g) ?? [];
    expect(new Set(colours)).toEqual(new Set([
      "var(--color-brand-tint)", "var(--color-action-text)",
      "var(--color-approved-tint)", "var(--color-approved-text)",
      "var(--color-legal-tint)", "var(--color-legal-text)",
      "var(--color-error-tint)", "var(--color-error-text)",
    ]));
  });
});

describe("accessibility", () => {
  it("has no axe violations", async () => {
    const { container } = render(
      <>{variants.map(([variant, , text]) => <Banner key={variant} variant={variant}>{text}</Banner>)}</>,
    );
    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});
