// Navigation helpers for «مسار العملاء».
// The customer path is a full page (/customer), so the app remembers that it was
// opened from inside «إدارة المسارات»; only then does the page offer a Back button,
// and pressing it with no open layer returns to the paths hub instead of the
// section-choice screen. Public customer entry (SMS link, installed app) never
// sets these keys, so that entry keeps no Back button and cannot leave the app.

const ENTRY_KEY = "actes_customer_entry";
const HUB_KEY = "actes_open_hub";

/** Called when the paths hub opens the customer path. */
export function markCustomerPathFromApp(): void {
  try { sessionStorage.setItem(ENTRY_KEY, "app"); } catch { /* storage unavailable */ }
}

/** True when this /customer page was opened from inside the app. */
export function customerPathFromApp(): boolean {
  try { return sessionStorage.getItem(ENTRY_KEY) === "app"; } catch { return false; }
}

/** Ask the app to reopen «إدارة المسارات» the next time the root screen mounts. */
export function requestPathsHub(): void {
  try { sessionStorage.setItem(HUB_KEY, "1"); } catch { /* storage unavailable */ }
}

/** True once, then the request is forgotten. */
export function takePathsHubRequest(): boolean {
  try {
    const wanted = sessionStorage.getItem(HUB_KEY) === "1";
    if (wanted) sessionStorage.removeItem(HUB_KEY);
    return wanted;
  } catch { return false; }
}
