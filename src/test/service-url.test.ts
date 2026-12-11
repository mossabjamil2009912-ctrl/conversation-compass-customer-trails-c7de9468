import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_FRONTEND_URL, LEGACY_FRONTEND_HOSTS } from "../lib/server-url-rules";
import { DEFAULT_SERVICE_URL, getServiceUrl, SERVICE_URL_KEY } from "../lib/manual-update";

describe("Published service address", () => {
  beforeEach(() => localStorage.clear());
  it("uses the current published host for the app and updates", () => {
    expect(DEFAULT_FRONTEND_URL).toBe("https://conversation-compass-customer-trails.lovable.app");
    expect(DEFAULT_SERVICE_URL).toBe(DEFAULT_FRONTEND_URL);
    expect(getServiceUrl()).toBe(DEFAULT_FRONTEND_URL);
  });
  it("moves saved old app addresses to the current address", () => {
    for (const host of LEGACY_FRONTEND_HOSTS) {
      localStorage.setItem(SERVICE_URL_KEY, `https://${host}`);
      expect(getServiceUrl()).toBe(DEFAULT_FRONTEND_URL);
      expect(localStorage.getItem(SERVICE_URL_KEY)).toBe(DEFAULT_FRONTEND_URL);
    }
  });
  it("preserves a separately configured service", () => {
    localStorage.setItem(SERVICE_URL_KEY, "https://custom.example.org");
    expect(getServiceUrl()).toBe("https://custom.example.org");
  });
});