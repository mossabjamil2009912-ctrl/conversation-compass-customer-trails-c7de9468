import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const readStationReport = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ code: z.string().regex(/^[a-f0-9]{32}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "no-store");
    const { supabaseAdmin: db } = await import("./db.server");
    const { data: report } = await db.from("station_reports").select("snapshot,expires_at").eq("code", data.code).maybeSingle();
    if (!report || Date.parse(report.expires_at) <= Date.now()) return null;
    const parsed = z.object({ name: z.string(), start: z.string(), end: z.string(), totalKwh: z.number().nullable(), peakKw: z.number().nullable(), measuredDays: z.number(), days: z.array(z.object({ day: z.string(), kwh: z.number() })), alerts: z.array(z.object({ kind: z.string(), detail: z.string(), opened_at: z.string(), resolved_at: z.string().nullable() })) }).safeParse(report.snapshot);
    return parsed.success ? parsed.data : null;
  });
