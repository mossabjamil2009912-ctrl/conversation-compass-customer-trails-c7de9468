/** Team replies go back where the customer last wrote: the customer app chat, or WhatsApp. */
export function replyChannel(c: { app_chat?: boolean | null }): "app" | "whatsapp" {
  return c.app_chat ? "app" : "whatsapp";
}

/** Customer phones are stored as digits only (967…). */
export function storedPhone(normalized: string): string {
  return normalized.replace(/\D/g, "");
}
