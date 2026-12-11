import { describe, expect, it } from "vitest";
import { parseVisibility, toggleHidden, visId } from "@/lib/customer-link";
import { makeCustomerToken, readCustomerToken, validCustomerSettingsPassword } from "@/lib/customer-link.server";

describe("customer link", () => {
  it("unticking hides an item and ticking shows it again", () => {
    const id = visId("b", "مخطط SLD");
    const off = toggleHidden({ hidden: [] }, id, false);
    expect(off.hidden).toContain(id);
    expect(toggleHidden(off, id, true).hidden).not.toContain(id);
  });
  it("shows everything when nothing was saved yet", () => {
    expect(parseVisibility(null).hidden).toEqual([]);
  });
  it("customer settings use the system administrator password", () => {
    expect(validCustomerSettingsPassword("admin-test", "admin-test")).toBe(true);
    expect(validCustomerSettingsPassword("123", "admin-test")).toBe(false);
    expect(validCustomerSettingsPassword("", undefined)).toBe(false);
  });
  it("a bot link carries the customer's phone and cannot be forged", () => {
    const t = makeCustomerToken("967773903901", "s3cret");
    expect(readCustomerToken(t, "s3cret")).toBe("967773903901");
    expect(readCustomerToken(t.replace("967773903901", "967711111111"), "s3cret")).toBeNull();
  });
});
