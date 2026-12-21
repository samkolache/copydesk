import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { placeholderPages } from "../placeholderPages";
import PageList from "./PageList";

afterEach(() => vi.restoreAllMocks());

describe("PageList", () => {
    it("shows one row per page in a list", () => {
        render(<PageList pages={placeholderPages} />);
        expect(screen.getByRole("heading", { level: 2, name: "Your pages" })).toBeInTheDocument();
        expect(screen.getAllByRole("listitem")).toHaveLength(2);
        expect(screen.getByRole("button", { name: /Northfold Buds/ })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Aura Lamp/ })).toBeInTheDocument();
    });

    it("logs the page id when a row is clicked", () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        render(<PageList pages={placeholderPages} />);
        fireEvent.click(screen.getByRole("button", { name: /Aura Lamp/ }));
        expect(log).toHaveBeenCalledWith("p1");
    });

    it("shows No pages yet when there are none", () => {
        render(<PageList pages={[]} />);
        expect(screen.getByText("No pages yet")).toBeInTheDocument();
        expect(screen.queryByRole("list")).not.toBeInTheDocument();
    });
});
