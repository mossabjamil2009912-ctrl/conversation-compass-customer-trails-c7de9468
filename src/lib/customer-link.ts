// Pure rules for the customer link: which screen parts are hidden, and the bot phone token format.
export type Visibility = { hidden: string[] };

export function parseVisibility(raw: string | null | undefined): Visibility {
  try { const v = JSON.parse(raw ?? ""); if (Array.isArray(v?.hidden)) return { hidden: v.hidden.filter((x: unknown) => typeof x === "string").slice(0, 2000) }; } catch { /* default */ }
  return { hidden: [] };
}

/** Stable id for a button or a page heading from its visible label. */
export function visId(kind: "b" | "p", label: string): string {
  return `${kind}:${label.replace(/\s+/g, " ").trim().slice(0, 80)}`;
}

export function toggleHidden(v: Visibility, id: string, show: boolean): Visibility {
  const set = new Set(v.hidden);
  if (show) set.delete(id); else set.add(id);
  return { hidden: [...set] };
}
