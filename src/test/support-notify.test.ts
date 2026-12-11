import { describe, expect, it } from "vitest";
import { shouldNotify } from "@/lib/support-notify";

const reply = { direction: "agent", created_at: "2026-12-07T10:00:00.000Z" };
describe("support reply alert", () => {
  it("alerts when the customer is outside the chat", () => expect(shouldNotify(reply, "2026-12-07T09:00:00.000Z", false)).toBe(true));
  it("stays quiet while the chat is open", () => expect(shouldNotify(reply, null, true)).toBe(false));
  it("stays quiet for replies already seen", () => expect(shouldNotify(reply, "2026-12-07T11:00:00.000Z", false)).toBe(false));
  it("ignores the customer's own messages", () => expect(shouldNotify({ ...reply, direction: "customer" }, null, false)).toBe(false));
});
