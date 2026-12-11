import { describe, expect, it, vi } from "vitest";
import { createQuoteAutosaver } from "@/lib/quote-autosave";

describe("team quote automatic saving", () => {
  it("saves team results automatically and returns the stored quote number", async () => {
    const autosave = createQuoteAutosaver<{ id: string; quote_no: string }>();
    const save = vi.fn(async () => ({ id: "quote-1", quote_no: "ACTES-Q-123" }));
    expect(await autosave.ensure(true, "system-1", save)).toEqual({ id: "quote-1", quote_no: "ACTES-Q-123" });
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("does not duplicate a quote when reopened or requested concurrently", async () => {
    const autosave = createQuoteAutosaver<string>();
    const save = vi.fn(async () => "quote-1");
    await Promise.all([autosave.ensure(true, "same", save), autosave.ensure(true, "same", save)]);
    await autosave.ensure(true, "same", save);
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("keeps customer and administrator paths out of team autosaving", async () => {
    const autosave = createQuoteAutosaver<string>();
    const save = vi.fn(async () => "quote-1");
    expect(await autosave.ensure(false, "same", save)).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });
  it("retries failed saves instead of treating them as saved", async () => {
    const autosave = createQuoteAutosaver<string>();
    const save = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValue("quote-1");
    await expect(autosave.ensure(true, "same", save)).rejects.toThrow("offline");
    expect(await autosave.ensure(true, "same", save)).toBe("quote-1");
    expect(save).toHaveBeenCalledTimes(2);
  });
  it("saves changed results and permits a fresh quote after starting over", async () => {
    const autosave = createQuoteAutosaver<string>();
    const save = vi.fn(async () => "quote");
    await autosave.ensure(true, "original", save);
    await autosave.ensure(true, "changed", save);
    autosave.reset();
    await autosave.ensure(true, "original", save);
    expect(save).toHaveBeenCalledTimes(3);
  });
});