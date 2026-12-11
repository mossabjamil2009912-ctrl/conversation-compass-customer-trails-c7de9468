// Pure: decides what one sync run does with each catalog from the catalog site.
export type LocalRef = { id: string; source_id: string | null; source_rev: string | null };
export type Action = { kind: "import" | "update"; sourceId: string; localId?: string };

export function planSync(
  remote: { id: string; rev: string }[],
  local: LocalRef[],
  skipped: Map<string, string | null>,
  max: number,
): Action[] {
  const bySource = new Map(local.filter((l) => l.source_id).map((l) => [l.source_id as string, l]));
  const out: Action[] = [];
  for (const r of remote) {
    if (out.length >= max) break;
    const l = bySource.get(r.id);
    if (l) { if (l.source_rev !== r.rev) out.push({ kind: "update", sourceId: r.id, localId: l.id }); continue; }
    if (skipped.has(r.id) && skipped.get(r.id) === r.rev) continue;
    out.push({ kind: "import", sourceId: r.id });
  }
  return out;
}
