import { describe, expect, it } from "vitest";
import { matchMember, normPhone } from "@/lib/user-team";

const team = [
  { id: "a", name: "محمد أحمد", phone: "773903901", active: true },
  { id: "b", name: "علي", phone: "711111111", active: false },
];

describe("فريق المستخدم sign-in", () => {
  it("accepts the same phone written in different formats", () => {
    expect(normPhone("+967 773 903 901")).toBe("773903901");
    expect(normPhone("00967773903901")).toBe("773903901");
    expect(normPhone("0773903901")).toBe("773903901");
  });
  it("lets in a registered name and phone", () => {
    expect(matchMember(team, "محمد احمد", "0773903901")?.id).toBe("a");
  });
  it("refuses a phone that is not on the list", () => {
    expect(matchMember(team, "محمد أحمد", "700000000")).toBeNull();
  });
  it("refuses a registered phone with a different name", () => {
    expect(matchMember(team, "خالد", "773903901")).toBeNull();
  });
  it("refuses a paused member", () => {
    expect(matchMember(team, "علي", "711111111")).toBeNull();
  });
});
