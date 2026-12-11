import { describe, expect, it } from "vitest";
import { sendAfterFor, studySmsBody } from "@/lib/study-sms";
import { groupCustomerQuotes } from "@/lib/customer-quotes";
import { methodText } from "@/lib/customer-buy";

describe("customer service path", () => {
  it("texts a customer study request 3 minutes after the request", () => {
    expect(sendAfterFor(Date.UTC(2026, 0, 1, 10, 0, 0))).toBe("2026-01-01T10:03:00.000Z");
  });
  it("names the requested study in a one-segment SMS", () => {
    const b = studySmsBody("https://acte.lovable.app/s/abcdefgh", "sld");
    expect(b).toBe("شركة أكتس: مخطط SLD جاهز\nhttps://acte.lovable.app/s/abcdefgh");
    expect(studySmsBody("https://acte.lovable.app/s/abcdefgh", "feas").length).toBeLessThanOrEqual(70);
  });
  it("groups customer quotes by phone across formats, else by name", () => {
    const g = groupCustomerQuotes([
      { id: "1", customer_name: "أحمد", phone: "+967773903901", created_at: "2026-01-02" },
      { id: "2", customer_name: "احمد", phone: "0773903901", created_at: "2026-01-01" },
      { id: "3", customer_name: "سالم", phone: null, created_at: "2026-01-03" },
    ]);
    expect(g.map((x) => [x.name, x.quotes.length])).toEqual([["سالم", 1], ["أحمد", 2]]);
  });
  it("stores the payment method with the network or wallet name", () => {
    expect(methodText("wallet", "جيب")).toBe("محفظة إلكترونية — جيب");
    expect(methodText("cod", "x")).toBe("الدفع عند الاستلام");
  });
});
