import { describe, expect, it } from "vitest";
import { checkFiles, fileBadge, fileKind, formatSize, imageMediaType } from "./contextFiles";

const kb = 1024;
const mb = 1024 * kb;

describe("contextFiles", () => {
    it("accepts up to 6 text or image files", () => {
        const files = ["a.txt", "b.md", "c.png", "d.JPG", "e.webp", "f.gif"].map((name) => ({ name, size: kb }));
        expect(checkFiles(files)).toBeNull();
    });

    it("rejects a 7th file", () => {
        const files = Array.from({ length: 7 }, (_, i) => ({ name: `${i}.txt`, size: kb }));
        expect(checkFiles(files)).toBe("You can add up to 6 files.");
    });

    it("rejects a type it can't read", () => {
        expect(checkFiles([{ name: "brief.pdf", size: kb }])).toBe(
            "brief.pdf can't be used. Add a .txt, .md or image file.",
        );
    });

    it("rejects a file over 2 MB", () => {
        expect(checkFiles([{ name: "big.txt", size: 2 * mb + 1 }])).toBe("big.txt is over 2 MB. Try a smaller file.");
    });

    it("rejects files that add up to more than 4 MB", () => {
        const files = [1, 2, 3].map((i) => ({ name: `${i}.png`, size: 1.5 * mb }));
        expect(checkFiles(files)).toBe("These files add up to more than 4 MB. Remove one to add more.");
    });

    it("works out the kind, media type and badge from the name", () => {
        expect(fileKind("notes.MD")).toBe("text");
        expect(fileKind("photo.jpeg")).toBe("image");
        expect(fileKind("deck.key")).toBeNull();
        expect(imageMediaType("photo.jpg")).toBe("image/jpeg");
        expect(fileBadge("photo.png")).toBe("IMG");
        expect(fileBadge("notes.md")).toBe("MD");
    });

    it("formats sizes", () => {
        expect(formatSize(100)).toBe("1 KB");
        expect(formatSize(35 * kb)).toBe("35 KB");
        expect(formatSize(1.5 * mb)).toBe("1.5 MB");
        expect(formatSize(2 * mb)).toBe("2 MB");
    });
});
