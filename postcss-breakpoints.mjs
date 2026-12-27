import { readFileSync } from "node:fs";
import { join } from "node:path";

const tokensFile = join(process.cwd(), "src/styles/tokens.css");
const definition = /@custom-media\s+(--[\w-]+)\s+([^;]+);/g;

function readBreakpoints() {
    return Object.fromEntries(
        Array.from(readFileSync(tokensFile, "utf8").matchAll(definition), ([, name, query]) => [name, query.trim()]),
    );
}

const breakpoints = () => ({
    postcssPlugin: "breakpoints",
    Once(root, { result }) {
        const breakpoints = readBreakpoints();
        result.messages.push({ type: "dependency", plugin: "breakpoints", file: tokensFile, parent: result.opts.from });

        root.walkAtRules("custom-media", (rule) => {
            rule.remove();
        });
        root.walkAtRules("media", (rule) => {
            rule.params = rule.params.replace(/\((--[\w-]+)\)/g, (_, name) => {
                if (!breakpoints[name]) throw rule.error(`${name} is not a breakpoint in tokens.css`);
                return breakpoints[name];
            });
        });
    },
});
breakpoints.postcss = true;

export default breakpoints;
