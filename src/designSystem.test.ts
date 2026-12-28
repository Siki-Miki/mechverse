// @ts-expect-error Node built-ins are available at test time; the app tsconfig has no Node types.
import { readFileSync } from "node:fs";
// @ts-expect-error Node built-ins are available at test time; the app tsconfig has no Node types.
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (relativePath: string) =>
  readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), "utf8");

const css = read("./styles.css");
const design = read("../DESIGN.md");
const en = read("./i18n/en.json");
const ar = read("./i18n/ar.json");
const ltrComponent = read("./features/mechlab/components/Ltr.tsx");

const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import\s+[^;]+;/g, "");

interface CssRule {
  selector: string;
  body: string;
}

function parseRules(source: string): CssRule[] {
  const rules: CssRule[] = [];
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    const selector = match[1].trim().replace(/\s+/g, " ").replace(/\s*,\s*/g, ",");
    if (!selector || selector.startsWith("@")) continue;
    rules.push({ selector, body: match[2] });
  }
  return rules;
}

const rules = parseRules(cssNoComments);

function declarations(body: string, property: string): string[] {
  const values: string[] = [];
  for (const part of body.split(";")) {
    const [rawProperty, ...rest] = part.split(":");
    if (rawProperty?.trim().toLowerCase() === property) {
      values.push(rest.join(":").trim());
    }
  }
  return values;
}

function balancedBlock(source: string, marker: string): string {
  const markerIndex = source.indexOf(marker);
  if (markerIndex < 0) return "";
  const open = source.indexOf("{", markerIndex + marker.length);
  if (open < 0) return "";
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, index);
    }
  }
  return "";
}

function rootTokens(): Map<string, string> {
  const declarationsText = cssNoComments.match(/:root\{([\s\S]*?)\}/)?.[1] ?? "";
  const tokens = new Map<string, string>();
  for (const match of declarationsText.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+)/gi)) {
    tokens.set(match[1].trim(), match[2].trim());
  }
  return tokens;
}

const tokens = rootTokens();

function hexToRgb(hex: string): [number, number, number] {
  let value = hex.replace("#", "");
  if (value.length === 3) {
    value = value
      .split("")
      .map((character) => character + character)
      .join("");
  }
  if (value.length === 8) value = value.slice(0, 6);
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function luminance(hex: string): number {
  const channels = hexToRgb(hex).map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : Math.pow((normalized + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

describe("type floor", () => {
  const resolveFontSize = (value: string): number | null => {
    const trimmed = value.trim();
    const direct = /^(\d+(?:\.\d+)?)px$/.exec(trimmed);
    if (direct) return Number(direct[1]);
    if (trimmed === "0") return 0;
    const token = /^var\((--font-size-[a-z0-9-]+)\)$/i.exec(trimmed);
    if (token) {
      const resolved = tokens.get(token[1]);
      return resolved === undefined ? null : resolveFontSize(resolved);
    }
    return null;
  };

  it("keeps every functional CSS font-size at 12px or larger", () => {
    const allowlist = new Map<string, number>([
      [".coordinate", 8],
      [".project-toolbar .outline-btn", 0],
    ]);
    const violations: string[] = [];
    for (const rule of rules) {
      for (const value of declarations(rule.body, "font-size")) {
        const trimmed = value.trim();
        if (/calc\(|clamp\(/i.test(trimmed)) {
          violations.push(`${rule.selector} => ${value} (dynamic font-size)`);
          continue;
        }
        if (/inherit/i.test(trimmed)) continue;
        const size = resolveFontSize(trimmed);
        if (size === null) {
          violations.push(`${rule.selector} => ${value} (unresolved)`);
          continue;
        }
        if (size >= 12) continue;
        const allowed = allowlist.get(rule.selector);
        if (allowed === undefined || Math.abs(size - allowed) > 0.001) {
          violations.push(`${rule.selector} => ${value}`);
        }
      }
    }
    expect(violations).toEqual([]);
    expect(css).not.toContain(".ml-legend-item sub");
  });

  it("defines the shared typography, radius and spacing tokens", () => {
    expect(tokens.get("--font-size-display")).toBe("33px");
    expect(tokens.get("--font-size-headline")).toBe("30px");
    expect(tokens.get("--font-size-title")).toBe("18px");
    expect(tokens.get("--font-size-body")).toBe("14px");
    expect(tokens.get("--font-size-caption")).toBe("13px");
    expect(tokens.get("--font-size-label")).toBe("12px");
    expect(tokens.get("--font-size-micro")).toBe("12px");
    expect(tokens.get("--font-size-mono")).toBe("12px");
    expect(tokens.get("--tracking-display")).toBe("-1px");
    expect(tokens.get("--tracking-headline")).toBe("-.8px");
    expect(tokens.get("--tracking-title")).toBe("-.2px");
    expect(tokens.get("--tracking-caps")).toBe(".6px");
    expect(tokens.get("--tracking-eyebrow")).toBe("1.2px");
    expect(tokens.get("--tracking-body")).toBe("0em");
    expect(tokens.get("--tracking-brand")).toBe("1.6px");
    expect(tokens.get("--radius-tag")).toBe("5px");
    expect(tokens.get("--radius-wide")).toBe("10px");
    expect(tokens.get("--radius-pill")).toBe("999px");
    expect(tokens.get("--space-3xs")).toBe("2px");
    expect(tokens.get("--space-2xl")).toBe("38px");
  });

  it("raises the small-type tokens for Arabic and resets tracking under RTL", () => {
    const arabic = cssNoComments.match(/html\[lang="ar"\]\{([^}]*)\}/)?.[1] ?? "";
    expect(arabic).toContain("--font-size-label:13px");
    expect(arabic).toContain("--font-size-micro:13px");
    expect(arabic).toContain("--font-size-caption:14px");

    const rtl = cssNoComments.match(/html\[dir="rtl"\]\{([^}]*)\}/)?.[1] ?? "";
    for (const token of [
      "--tracking-display",
      "--tracking-headline",
      "--tracking-title",
      "--tracking-caps",
      "--tracking-eyebrow",
      "--tracking-body",
      "--tracking-brand",
    ]) {
      expect(rtl).toMatch(new RegExp(`${token}:0\\b`));
    }
  });
});

describe("color tokens", () => {
  const tokenColor = (name: string): string => {
    const value = tokens.get(`--color-${name}`);
    expect(value, `--color-${name}`).toMatch(/^#[0-9a-fA-F]{3,8}$/);
    return (value as string).toLowerCase();
  };

  it("pins the retuned surface and ink tokens", () => {
    expect(tokenColor("ink-500")).toBe("#8095ad");
    expect(tokenColor("action-blue-strong")).toBe("#1b76c4");
    expect(tokenColor("action-blue-deep")).toBe("#1766ba");
    expect(tokenColor("grid-tick")).toBe("#7891ac");
    expect(tokenColor("legend-ink")).toBe("#93a8be");
    expect(tokenColor("coords-ink")).toBe("#8ea6bf");
    expect(tokenColor("readout-label")).toBe("#7fa5c8");
    expect(tokenColor("readout-sub")).toBe("#93aac2");
    expect(tokenColor("readout-note")).toBe("#8fa7c0");
  });

  it("does not keep the unused low-contrast base action-blue token", () => {
    expect(tokens.has("--color-action-blue")).toBe(false);
    expect(design).not.toContain('action-blue: "#218de0"');
  });

  it("keeps muted ink at 4.5:1 or better on every panel ground", () => {
    const ink = tokenColor("ink-500");
    for (const ground of [
      "lab-ink",
      "sidebar-ink",
      "topbar-ink",
      "panel-ink",
      "raised-ink",
      "panel-top",
      "panel-head-top",
      "well-ink",
      "stage-core",
    ]) {
      expect(contrast(ink, tokenColor(ground)), `ink-500 on ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps button, state, moment-sense and overlay ink pairs at 4.5:1 or better", () => {
    const pairs: [string, string][] = [
      ["on-accent", "action-blue-strong"],
      ["on-accent", "action-blue-deep"],
      ["toggle-active-text", "toggle-active"],
      ["active-blue", "active-surface"],
      ["verified-mint", "verified-bg"],
      ["caution-amber", "caution-bg"],
      ["fault-rose", "fault-bg"],
      ["idle-ink", "idle-bg"],
      ["resultant-chip-ink", "resultant-chip-bg"],
      ["ccw-ink", "ccw-bg"],
      ["cw-ink", "cw-bg"],
      ["zero-ink", "zero-bg"],
      ["callout-ink", "callout-bg"],
      ["toast-ink", "toast-bg"],
      ["toast-action-ink", "toast-action-bg"],
    ];
    for (const [foreground, background] of pairs) {
      expect(
        contrast(tokenColor(foreground), tokenColor(background)),
        `${foreground} on ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps readout, legend, grid and coordinate inks legible on stage grounds", () => {
    for (const ink of ["readout-label", "readout-sub", "readout-note"]) {
      for (const ground of ["panel-ink", "raised-ink", "panel-top", "stage-core"]) {
        expect(
          contrast(tokenColor(ink), tokenColor(ground)),
          `${ink} on ${ground}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const ink of ["legend-ink", "coords-ink", "grid-tick"]) {
      expect(contrast(tokenColor(ink), tokenColor("stage-core")), ink).toBeGreaterThanOrEqual(4.5);
      expect(contrast(tokenColor(ink), tokenColor("well-ink")), ink).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("technical unit casing", () => {
  it("exempts technical fragments inside uppercase containers and formula chips", () => {
    const exemption = rules.find(
      (rule) =>
        rule.selector.includes(".ml-table th") &&
        rule.selector.includes(':is([dir="ltr"],.unit)'),
    );
    expect(exemption).toBeDefined();
    if (!exemption) return;
    const [containerSelector, fragmentSelector] = exemption.selector.split(" :is(");
    expect(containerSelector).toContain(":is(");
    for (const target of [".ml-badge", ".ml-status", ".ml-loa-title", ".ml-table th"]) {
      expect(containerSelector).toContain(target);
    }
    expect(containerSelector).not.toMatch(/^\s*(?:th|td|span|div)\./);
    expect(fragmentSelector).toBe('[dir="ltr"],.unit)');
    expect(declarations(exemption.body, "text-transform")).toEqual(["none"]);
    expect(declarations(exemption.body, "letter-spacing")).toEqual(["0"]);

    const formula = rules.find((rule) => rule.selector === ".ml-loa-formula");
    expect(formula).toBeDefined();
    expect(declarations(formula?.body ?? "", "text-transform")).toEqual(["none"]);

    // [[...]] markers become <Ltr>, which renders the [dir="ltr"] target of the exemption.
    expect(ltrComponent).toContain('<span dir="ltr"');
    expect(ltrComponent).toContain("part.slice(2, -2)");
  });

  it("authors moment units as N·m and never N·M in both languages", () => {
    for (const [language, locale] of [
      ["en", en],
      ["ar", ar],
    ] as const) {
      expect(locale, language).toContain("Mz (N·m)");
      expect(locale, language).not.toContain("N·M");
      expect(locale, language).toMatch(/"columnMz"\s*:\s*"\[\[Mz \(N·m\)\]\]"/);
    }
  });
});

describe("M4 shell invariants", () => {
  it("pins the sizing tokens and the mobile topbar override", () => {
    expect(tokens.get("--touch-target-min")).toBe("44px");
    expect(tokens.get("--topbar-height")).toBe("67px");
    const mobileShell = balancedBlock(cssNoComments, "@media(max-width:760px)");
    const mobileRoot = mobileShell.match(/:root\{([^}]*)\}/)?.[1] ?? "";
    expect(declarations(mobileRoot, "--topbar-height")).toEqual(["58px"]);
  });

  it("keeps the shell z-index ladder ordered", () => {
    const zIndexes = (selector: string) =>
      rules
        .filter((rule) => rule.selector === selector)
        .flatMap((rule) => declarations(rule.body, "z-index"));
    expect(zIndexes(".topbar")).toEqual(["10"]);
    expect(zIndexes(".mobile-scrim")).toEqual(["19"]);
    expect(zIndexes(".sidebar")).toEqual(["20"]);
    expect(zIndexes(".modal-backdrop")).toEqual(["40"]);
    expect(zIndexes(".toast")).toEqual(["60"]);
  });

  it("keeps fixed touch targets from shrinking inside flex layouts", () => {
    const touchBlock = balancedBlock(cssNoComments, "@media (max-width:760px), (pointer:coarse)");
    expect(touchBlock).not.toBe("");
    const touchRules = parseRules(touchBlock);
    const fixedRule = touchRules.find((rule) => rule.selector.split(",").includes(".icon-btn"));
    expect(fixedRule).toBeDefined();
    for (const selector of [
      ".row-action",
      ".icon-btn",
      ".ml-icon-action",
      ".ml-zoom-group .ml-icon-action",
      ".toast button",
    ]) {
      expect(fixedRule?.selector.split(","), selector).toContain(selector);
    }
    expect(declarations(fixedRule?.body ?? "", "flex-shrink")).toEqual(["0"]);

    const toastAction = touchRules.find((rule) => rule.selector === ".toast .toast-action");
    expect(declarations(toastAction?.body ?? "", "width")).toEqual(["auto"]);
    expect(declarations(toastAction?.body ?? "", "min-width")).toEqual(["var(--touch-target-min)"]);
  });

  it("documents the M4 tokens, layering and non-shrinking targets in DESIGN.md", () => {
    expect(design).toContain("--touch-target-min: 44px");
    expect(design).toContain("--topbar-height: 67px");
    expect(design).toContain("`58px` at ≤760px");
    expect(design).toContain("topbar `10` < scrim `19` < sidebar `20` < modal `40` < toast `60`");
    expect(design).toContain("flex-shrink: 0");
  });
});

describe("M5 danger and toast tone invariants", () => {
  const ruleBody = (selector: string): string =>
    rules
      .filter((rule) => rule.selector === selector)
      .map((rule) => rule.body)
      .join(";");

  it("styles destructive controls with fault tokens instead of the blue primary", () => {
    const danger = ruleBody(".danger-btn");
    expect(danger).toContain("var(--color-fault-border)");
    expect(danger).toContain("var(--color-fault-bg)");
    expect(danger).toContain("var(--color-fault-rose)");
    expect(danger).not.toContain("--color-action-blue");
    expect(danger).not.toContain("gradient");
  });

  it("keeps danger controls on the shared focus and touch-target treatment", () => {
    const focusRule = rules.find((rule) =>
      rule.selector.split(",").includes(".danger-btn:focus-visible"),
    );
    expect(focusRule).toBeDefined();
    expect(declarations(focusRule?.body ?? "", "outline")).toEqual([
      "2px solid var(--color-focus-blue)",
    ]);

    const touchBlock = balancedBlock(cssNoComments, "@media (max-width:760px), (pointer:coarse)");
    const touchRules = parseRules(touchBlock);
    const touchRule = touchRules.find((rule) => rule.selector.split(",").includes(".danger-btn"));
    expect(touchRule).toBeDefined();
    expect(declarations(touchRule?.body ?? "", "min-height")).toEqual(["var(--touch-target-min)"]);
  });

  it("defines every toast tone and matching action buttons with token colours", () => {
    const tones = {
      info: ["--color-active-surface", "--color-toggle-active-border", "--color-active-blue"],
      neutral: ["--color-raised-ink", "--color-strong-border", "--color-ink-200"],
      success: ["--color-toast-bg", "--color-toast-border", "--color-toast-ink"],
      danger: ["--color-fault-bg", "--color-fault-border", "--color-fault-rose"],
    } as const;
    for (const [tone, tokenList] of Object.entries(tones)) {
      const body = ruleBody(`.toast.toast-${tone}`);
      expect(body, tone).not.toBe("");
      for (const token of tokenList) {
        expect(body, `${tone} ${token}`).toContain(`var(${token})`);
      }
      expect(ruleBody(`.toast.toast-${tone} .toast-action`), tone).not.toBe("");
    }
    expect(ruleBody(".toast.toast-danger .toast-action")).toContain("var(--color-fault-rose)");
    expect(ruleBody(".toast.toast-info .toast-action")).toContain("var(--color-toggle-active)");
  });
});

describe("DESIGN.md front matter", () => {
  const normalizedDesign = design.replace(/\r\n/g, "\n");
  const frontMatter = normalizedDesign.slice(
    normalizedDesign.indexOf("---") + 3,
    normalizedDesign.indexOf("---", 3),
  );
  const block = (name: string): string =>
    frontMatter.match(new RegExp(`^  ${name}:\\n((?:    .+\\n?)*)`, "m"))?.[1] ?? "";

  it("keeps label, micro-label and mono at the CSS 12px floor", () => {
    const pairs: [string, string, string][] = [
      ["label", "font-size-label", "fontSize"],
      ["micro-label", "font-size-micro", "fontSize"],
      ["mono", "font-size-mono", "fontSize"],
    ];
    for (const [blockName, tokenName, property] of pairs) {
      const declared = block(blockName).match(new RegExp(`^\\s+${property}:\\s*"([^"]+)"`, "m"))?.[1];
      expect(declared, `${blockName}.${property}`).toBeDefined();
      expect(parseFloat(declared as string), blockName).toBeGreaterThanOrEqual(12);
      expect(declared, blockName).toBe(tokens.get(`--${tokenName}`));
    }
  });

  it("keeps every front-matter color and radius in sync with CSS tokens", () => {
    const colorLines = frontMatter.match(/^colors:\n([\s\S]*?)^[a-z]/m)?.[1] ?? "";
    const designColors = [...colorLines.matchAll(/^  ([a-z0-9-]+):\s*"([^"]+)"/gm)];
    expect(designColors.length).toBeGreaterThan(50);
    for (const [, name, value] of designColors) {
      expect(tokens.get(`--color-${name}`)?.toLowerCase(), name).toBe(value.toLowerCase());
    }
    const rounded = frontMatter.match(/^rounded:\n([\s\S]*?)^[a-z]/m)?.[1] ?? "";
    const designRadii = [...rounded.matchAll(/^  ([a-z0-9-]+):\s*"([^"]+)"/gm)];
    expect(designRadii.length).toBeGreaterThanOrEqual(10);
    for (const [, name, value] of designRadii) {
      expect(tokens.get(`--radius-${name}`), `radius.${name}`).toBe(value);
    }
  });

  it("documents the token map, locale overrides, literal illustration rule and unit casing", () => {
    expect(design).toContain("### Token Map");
    expect(design).toContain('html[lang="ar"]');
    expect(design).toContain('html[dir="rtl"]');
    expect(design).toContain("Literal-only illustration rule");
    expect(design).toContain("The Unit-Casing Rule");
    expect(design).toContain("Mz (N·m)");
  });
});
