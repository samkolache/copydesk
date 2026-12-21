import type { ComponentProps } from "react";
import type Badge from "@/components/badge/Badge";

export type Page = {
    id: string;
    name: string;
    line: string;
    status: ComponentProps<typeof Badge>["type"];
};

export const placeholderPages: readonly Page[] = [
    { id: "p0", name: "Northfold Buds", line: "The world’s best quiet.", status: "draft" },
    { id: "p1", name: "Aura Lamp", line: "Good morning, slowly.", status: "approved" },
];
