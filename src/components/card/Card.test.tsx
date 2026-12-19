import { readFileSync } from "node:fs";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Button from "@/components/button/Button";
import { Card, CardActions, CardBody, CardHeader, CardInset } from "./Card";
import styles from "./Card.module.css";

const css = readFileSync("src/components/card/Card.module.css", "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");

describe("every piece", () => {
  it.each([
    ["Card", Card],
    ["CardBody", CardBody],
    ["CardInset", CardInset],
    ["CardActions", CardActions],
  ])("%s is a div that takes div attributes, className and children", (_, Piece) => {
    render(<Piece data-testid="piece" id="one" className="extra">Hello</Piece>);
    const piece = screen.getByTestId("piece");
    expect(piece.tagName).toBe("DIV");
    expect(piece).toHaveAttribute("id", "one");
    expect(piece).toHaveClass("extra");
    expect(piece.classList.length).toBe(2);
    expect(piece).toHaveTextContent("Hello");
  });

  it("CardHeader is a div that takes div attributes, className and children", () => {
    render(
      <CardHeader title="Headline" data-testid="piece" id="one" className="extra">
        <span>Draft 2</span>
      </CardHeader>,
    );
    const piece = screen.getByTestId("piece");
    expect(piece.tagName).toBe("DIV");
    expect(piece).toHaveAttribute("id", "one");
    expect(piece).toHaveClass(styles.header, "extra");
    expect(piece.lastElementChild).toHaveTextContent("Draft 2");
  });
});

describe("Card", () => {
  it("is not selected by default, and selected only changes its class", () => {
    const { rerender } = render(<Card data-testid="card" />);
    const card = screen.getByTestId("card");
    expect(card).not.toHaveClass(styles.selected);

    rerender(<Card data-testid="card" selected />);
    expect(card).toHaveClass(styles.selected);
    expect(card).not.toHaveAttribute("selected");
  });

  it("lets the parent announce the selection", () => {
    render(<Card data-testid="card" selected aria-current="true" />);
    expect(screen.getByTestId("card")).toHaveAttribute("aria-current", "true");
  });

  it("is not clickable or focusable", () => {
    render(<Card data-testid="card" selected />);
    const card = screen.getByTestId("card");
    expect(card).not.toHaveAttribute("role");
    expect(card).not.toHaveAttribute("tabindex");
  });

  it("leaves buttons inside it working", () => {
    const onClick = vi.fn();
    render(
      <Card>
        <CardBody>
          <CardActions><Button onClick={onClick}>Accept</Button></CardActions>
        </CardBody>
      </Card>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("CardHeader", () => {
  it("uses a level 3 heading by default", () => {
    render(<CardHeader title="Headline" />);
    expect(screen.getByRole("heading", { level: 3, name: "Headline" })).toBeInTheDocument();
  });

  it.each([2, 3, 4] as const)("can use heading level %i", (level) => {
    render(<CardHeader title="Headline" headingLevel={level} />);
    expect(screen.getByRole("heading", { level })).toBeInTheDocument();
  });

  it("does not turn its title into a browser tooltip", () => {
    render(<CardHeader title="Headline" />);
    expect(screen.queryByTitle("Headline")).not.toBeInTheDocument();
  });
});

describe("CardInset", () => {
  it("shows a label only when it has one", () => {
    const { container, rerender } = render(<CardInset label="Suggestion" />);
    expect(screen.getByText("Suggestion")).toHaveClass(styles.label);

    rerender(<CardInset />);
    expect(container.querySelector("p")).toBeNull();
  });
});

describe("Card styles", () => {
  it("never clips, adds shadows or sets a max width", () => {
    expect(css).not.toMatch(/overflow\s*:|overflow-[xy]\s*:|box-shadow|drop-shadow|max-width/);
  });

  it("sets no outside margin", () => {
    const margins = css.match(/margin[^;]*;/g) ?? [];
    expect(margins.every((rule) => rule === "margin: 0;")).toBe(true);
  });

  it("uses tokens for every color", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
});

describe("accessibility", () => {
  it("has no axe violations", async () => {
    const { container } = render(
      <Card selected aria-current="true">
        <CardHeader title="Headline" headingLevel={2}><span>Draft 2</span></CardHeader>
        <CardBody>
          <p>Check this claim.</p>
          <CardInset label="Suggestion">
            <p>Try this line.</p>
            <CardActions><Button>Accept</Button></CardActions>
          </CardInset>
        </CardBody>
      </Card>,
    );
    // jsdom has no layout, so contrast is checked in a real browser instead
    const results = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});
