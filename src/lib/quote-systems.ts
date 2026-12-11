// Systems offered on the quote-creation screen, in the order they are listed.
// Residential and commercial are live; industrial and agricultural are announced but not built yet.
export type SysKey = "res" | "com" | "ind" | "agr" | "med";

export const SYS_PICK: { k: SysKey; label: string }[] = [
  { k: "res", label: "النظام السكني" },
  { k: "com", label: "النظام التجاري" },
  { k: "ind", label: "النظام الصناعي" },
  { k: "agr", label: "النظام الزراعي" },
  { k: "med", label: "النظام الصحي" },
];

/** True for the systems that are still under preparation and open only a notice. */
export function isSoon(k: SysKey): k is "ind" | "agr" {
  return k === "ind" || k === "agr";
}

/** The formal notice shown instead of a quote flow for a system that is not ready yet. */
export function soonNotice(k: SysKey): { title: string; status: string; body: string } {
  const title = SYS_PICK.find((s) => s.k === k)?.label ?? "النظام";
  return {
    title,
    status: "قريباً — ما زال تحت الإعداد والتجهيز",
    body: `نعمل حالياً على إعداد ${title} ليقدّم لكم حلولاً ودراسات مخصّصة لمشاريعكم، وسيكون متاحاً قريباً. وللاستفسار الآن، يرجى التواصل مع فريق أكتس على 770229994.`,
  };
}
