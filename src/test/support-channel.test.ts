import { describe, expect, it } from "vitest";
import { replyChannel, storedPhone } from "@/lib/support-channel";

describe("support reply routing", () => {
  it("replies inside the app when the customer wrote from the app", () => expect(replyChannel({ app_chat: true })).toBe("app"));
  it("replies on WhatsApp otherwise", () => expect(replyChannel({ app_chat: false })).toBe("whatsapp"));
  it("stores phones as digits", () => expect(storedPhone("+967771234567")).toBe("967771234567"));
});
