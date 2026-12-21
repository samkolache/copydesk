export const MAX_FILES = 6;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 4 * 1024 * 1024;

export const ACCEPT = ".txt,.md,.png,.jpg,.jpeg,.gif,.webp";

const imageMediaTypes = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
} as const;

export type ImageMediaType = (typeof imageMediaTypes)[keyof typeof imageMediaTypes];

export type ContextFile =
    | { kind: "text"; name: string; text: string }
    | { kind: "image"; name: string; mediaType: ImageMediaType; data: string };

function extension(name: string) {
    return name.toLowerCase().split(".").pop() ?? "";
}

export function fileKind(name: string): "text" | "image" | null {
    const ext = extension(name);
    if (ext === "txt" || ext === "md") return "text";
    if (ext in imageMediaTypes) return "image";
    return null;
}

export function imageMediaType(name: string): ImageMediaType {
    return imageMediaTypes[extension(name) as keyof typeof imageMediaTypes];
}

export function fileBadge(name: string) {
    return fileKind(name) === "image" ? "IMG" : extension(name).toUpperCase();
}

export function formatSize(bytes: number) {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${Number((bytes / (1024 * 1024)).toFixed(1))} MB`;
}

export function checkFiles(files: { name: string; size: number }[]): string | null {
    if (files.length > MAX_FILES) {
        return `You can add up to ${MAX_FILES} files.`;
    }

    for (const file of files) {
        if (!fileKind(file.name)) {
            return `${file.name} can't be used. Add a .txt, .md or image file.`;
        }
        if (file.size > MAX_FILE_BYTES) {
            return `${file.name} is over ${formatSize(MAX_FILE_BYTES)}. Try a smaller file.`;
        }
    }

    const total = files.reduce((sum, file) => sum + file.size, 0);
    if (total > MAX_TOTAL_BYTES) {
        return `These files add up to more than ${formatSize(MAX_TOTAL_BYTES)}. Remove one to add more.`;
    }

    return null;
}
