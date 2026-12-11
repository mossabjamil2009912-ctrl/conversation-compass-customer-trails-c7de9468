/** The staff portal starts with approved engineers; registration requests include students. */
export function engineersForPortal<T extends { status: string; kind: string }>(rows: T[], status: "approved" | "pending"): T[] {
  return rows.filter((row) => row.status === status && (status === "pending" || row.kind === "engineer"));
}