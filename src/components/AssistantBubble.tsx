import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import logoClean from "@/assets/actes-logo-clean.png";
import { useCustomerMode } from "@/lib/customer-mode";
import { CatalogAssistant, OPEN_ASSISTANT_EVENT } from "@/components/catalogs/CatalogAssistant";

// Spinning ACTES circle on every screen; opens the in-app catalog assistant as a small window.
// On /customer it stays hidden until the assistant is opened once, then slides into the corner.
export function AssistantBubble() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [used, setUsed] = useState(false);
  useEffect(() => {
    const on = () => setUsed(true);
    window.addEventListener(OPEN_ASSISTANT_EVENT, on);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, on);
  }, []);
  const customerMode = useCustomerMode();
  const isCustomer = path.startsWith("/customer") || customerMode;
  useEffect(() => { if (!isCustomer) setUsed(false); }, [isCustomer]);
  const lift = path.startsWith("/acts") ? "bottom-20" : "bottom-4";
  return (
    <CatalogAssistant
      side="right"
      launcher={(open) => isCustomer && !used ? null : (
        <button
          type="button"
          aria-label="المساعد الذكي"
          onClick={open}
          className={`fixed ${lift} right-4 z-40 flex h-16 w-16 items-center justify-center rounded-full p-[3px] shadow-2xl transition-transform hover:scale-105 ${isCustomer ? "actes-orb-dock" : ""}`}
        >
          <span className="actes-orb-ring absolute inset-0 rounded-full" aria-hidden="true" />
          <span className="actes-orb-shine relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-background">
            <img src={logoClean} alt="" className="actes-orb-logo w-[68%] object-contain" />
          </span>
        </button>
      )}
    />
  );
}
