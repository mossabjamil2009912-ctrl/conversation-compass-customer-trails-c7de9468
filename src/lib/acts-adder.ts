type O<T> = T | null | undefined;
type EngDraft = { name?: O<string>; phone?: O<string>; email?: O<string>; photo_url?: O<string>; specialty?: O<string>; governorate?: O<string>; city?: O<string>; bio?: O<string>; years_exp?: O<number>; services?: string[] | undefined; skills?: string[] | undefined; tools?: string[] | undefined; extra_locations?: string[] | undefined; projects?: unknown[] | undefined };

/** True when the adder typed nothing at all: every field is optional, but an empty engineer is not saved. */
export function isEmptyEngineer(d: EngDraft) {
  const t = (v: unknown) => typeof v === "string" && v.trim() !== "";
  return ![d.name, d.phone, d.email, d.photo_url, d.specialty, d.governorate, d.city, d.bio].some(t) && !d.years_exp &&
    !(d.services?.length || d.skills?.length || d.tools?.length || d.extra_locations?.length || d.projects?.length);
}

/** Engineers added from the dashboard are approved at once; link/self registrations wait for review. */
export function engineerStatusFor(via: "admin" | "adder" | "self"): "pending" | "approved" {
  return via === "admin" ? "approved" : "pending";
}

/** A new/obsolete local draft must never mask an existing registration or drop its update ID. */
export function restoreEngineerForm<T extends { id: string | null }>(saved: T | null, draft: Partial<T> | null, empty: T): T {
  if (saved) return draft?.id === saved.id ? { ...saved, ...draft, id: saved.id } : saved;
  return { ...empty, ...draft, id: null };
}
