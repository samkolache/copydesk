type Viewport = Pick<VisualViewport, "height" | "offsetTop" | "scale">;

export function keyboardHeight(windowHeight: number, { height, offsetTop, scale }: Viewport) {
    if (scale !== 1) return 0;
    return Math.max(0, Math.round(windowHeight - height - offsetTop));
}
