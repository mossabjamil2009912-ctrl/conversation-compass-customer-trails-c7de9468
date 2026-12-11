import { describe, expect, it } from "vitest";
import { engineersForPortal } from "@/lib/engineers-portal";

const rows = [
  { id: "approved", status: "approved", kind: "engineer" },
  { id: "pending", status: "pending", kind: "engineer" },
  { id: "student", status: "pending", kind: "student" },
  { id: "approved-student", status: "approved", kind: "student" },
  { id: "suspended", status: "suspended", kind: "engineer" },
  { id: "rejected", status: "rejected", kind: "engineer" },
];
describe("engineers portal lists", () => {
  it("opens with approved engineers only", () => {
    expect(engineersForPortal(rows, "approved").map((r) => r.id)).toEqual(["approved"]);
  });
  it("keeps pending engineer and student registrations separate", () => {
    expect(engineersForPortal(rows, "pending").map((r) => r.id)).toEqual(["pending", "student"]);
  });
});