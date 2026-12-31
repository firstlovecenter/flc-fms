import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { beforeAll, describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "..");
const GLOBALS = path.join(SRC, "app/globals.css");

/** Set at runtime by a component library or an inline style, not the theme. */
const RUNTIME_VARS = [
  /^--(anchor|available|transform|popup|positioner|radix|collapsible|accordion)/,
  /^--(sidebar-width|color-bg|color-border|gap|normal-)/,
];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe("theme", () => {
  let css = "";
  let declared: Set<string>;

  beforeAll(async () => {
    const result = await postcss([tailwind()]).process(readFileSync(GLOBALS, "utf8"), {
      from: GLOBALS,
    });
    css = result.css;
    declared = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  }, 60_000);

  it("uses the Commons fonts", () => {
    expect(css).toMatch(/--font-sans:\s*'Inter Variable'/);
    expect(css).toMatch(/--font-heading:\s*'Manrope Variable'/);
  });

  // An undefined variable fails silently: the text or background just vanishes.
  it("defines every CSS variable the components read", () => {
    const missing = new Set<string>();
    for (const file of sources(SRC)) {
      const text = readFileSync(file, "utf8");
      for (const [, name] of text.matchAll(/var\((--[\w-]+)\)/g)) {
        if (declared.has(name) || RUNTIME_VARS.some((re) => re.test(name))) continue;
        missing.add(`${name} (${path.relative(SRC, file)})`);
      }
    }
    expect([...missing]).toEqual([]);
  });
});
