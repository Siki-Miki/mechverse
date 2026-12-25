export type ModuleRoute = { readonly key: string; readonly name: string };

export const DEFAULT_PAGE = "Overview";
export const DEFAULT_HASH = "#/overview";

const STATIC_PAGES: ReadonlyMap<string, string> = new Map([
  ["overview", "Overview"],
  ["projects", "My Projects"],
  ["settings", "Settings"],
]);

function segmentsFromHash(hash: string): string[] {
  let body = hash.startsWith("#") ? hash.slice(1) : hash;
  const queryIndex = body.indexOf("?");
  if (queryIndex >= 0) body = body.slice(0, queryIndex);
  return body
    .split("/")
    .filter(segment => segment.length > 0)
    .map(segment => segment.toLowerCase());
}

/**
 * Resolve a location hash to a page name.
 *
 * `#/overview`, `#/projects`, `#/settings` and `#/labs/<module key>` are
 * accepted case-insensitively (query strings ignored); anything else is `null`
 * so the caller can fall back to the default page.
 */
export function parseHash(hash: string, modules: readonly ModuleRoute[]): string | null {
  const segments = segmentsFromHash(hash);
  if (segments.length === 1) {
    return STATIC_PAGES.get(segments[0]) ?? null;
  }
  if (segments.length === 2 && segments[0] === "labs") {
    return modules.find(m => m.key.toLowerCase() === segments[1])?.name ?? null;
  }
  return null;
}

/** Canonical hash for a page name; unknown pages fall back to the default route. */
export function toHash(page: string, modules: readonly ModuleRoute[]): string {
  for (const [slug, name] of STATIC_PAGES) {
    if (name === page) return `#/${slug}`;
  }
  const module = modules.find(m => m.name === page);
  return module ? `#/labs/${module.key}` : DEFAULT_HASH;
}
