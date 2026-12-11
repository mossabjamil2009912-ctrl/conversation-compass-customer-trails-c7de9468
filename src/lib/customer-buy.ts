// «متابعة الشراء» on the customer link — same steps and wording as the WhatsApp bot.
export type PayMethod = "network" | "wallet" | "cod";
export const PAY_METHODS: { k: PayMethod; label: string }[] = [
  { k: "network", label: "حوالة شبكة محلية" },
  { k: "wallet", label: "محفظة إلكترونية" },
  { k: "cod", label: "الدفع عند الاستلام" },
];
export const BUY_TEXT = {
  name: "يرجى كتابة اسم العميل لإصدار الفاتورة وتثبيت الطلب.",
  pay: "نشكرك على ثقتك بشركة أكتس لأنظمة الطاقة وحلولها. اختر طريقة الدفع:",
  network: "اكتب اسم الشبكة التي ستحوّل من خلالها — مثال: النجم العمقي",
  wallet: "اكتب اسم المحفظة التي ستحوّل من خلالها — مثال: جيب",
  phone: "اكتب رقم جوالك ليتواصل معك قسم المبيعات",
  done: "تم اعتماد طلبك، وسيتواصل معك قسم المبيعات خلال لحظات لتأكيد العنوان وموعد التسليم.",
};
/** Text stored in the order's «الطريقة» column. */
export function methodText(m: PayMethod, detail: string): string {
  const label = PAY_METHODS.find((x) => x.k === m)?.label ?? m;
  return m === "cod" || !detail.trim() ? label : `${label} — ${detail.trim()}`;
}
