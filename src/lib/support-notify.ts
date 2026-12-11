/** A support reply alerts the customer only when it is new and they are not looking at the chat. */
export function shouldNotify(m: { direction: string; created_at: string } | null | undefined, lastSeen: string | null, chatOpen: boolean): boolean {
  if (!m || chatOpen || m.direction === "customer") return false;
  return !lastSeen || m.created_at > lastSeen;
}

const SEEN = "actes_support_seen";
export const getSupportSeen = () => localStorage.getItem(SEEN);
export const markSupportSeen = () => localStorage.setItem(SEEN, new Date().toISOString());
