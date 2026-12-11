import { describe, it, expect } from "vitest";
import { isSupportChat } from "@/lib/crm-sections";
describe("support vs sales routing", () => {
  it("support mode chat shows in support", () => expect(isSupportChat({ phone: "967771111111", support_mode: true }, [])).toBe(true));
  it("quote-path WhatsApp chat stays in sales", () => expect(isSupportChat({ phone: "967771111111" }, [])).toBe(false));
  it("app chat shows in support", () => expect(isSupportChat({ phone: "967771111111", app_chat: true }, [])).toBe(true));
  it("resolved ticket returns chat to sales", () => expect(isSupportChat({ phone: "967771111111" }, [{ phone: "771111111", status: "resolved" }])).toBe(false));
  it("open ticket keeps chat in support", () => expect(isSupportChat({ phone: "967771111111" }, [{ phone: "771111111", status: "open" }])).toBe(true));
});
