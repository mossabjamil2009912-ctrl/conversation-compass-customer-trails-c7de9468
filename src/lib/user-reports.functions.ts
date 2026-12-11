import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SiteData } from "@/lib/pvsyst-calc";

/** Site weather for a user-mode PVsyst study (PVGIS), falling back to the Sanaa reference data. */
export const getStudySite = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ city: z.string().max(20), tilt: z.number().min(0).max(60), dir: z.enum(["s", "n", "e", "w", "ns", "ew"]) }).parse(d))
  .handler(async ({ data }): Promise<SiteData> => {
    const { quoteSession } = await import("./quote-access.server");
    const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
    if (!session.data.mode) throw new Error("سجّل الدخول أولاً");
    const { CITIES, SANAA_SITE } = await import("@/lib/pvsyst-calc");
    try {
      if (!CITIES[data.city]) throw new Error("unknown city");
      const { fetchSite } = await import("@/lib/pvgis.server");
      return await fetchSite({ ...CITIES[data.city]!, tilt: data.tilt, dir: data.dir });
    } catch (e) {
      console.error("PVGIS failed, using Sanaa reference data", e);
      return { ...SANAA_SITE, tilt: data.tilt, dir: data.dir };
    }
  });
