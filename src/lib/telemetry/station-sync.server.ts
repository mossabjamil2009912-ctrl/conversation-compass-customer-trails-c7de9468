// Adds every account station (Solis / Deye) not yet in monitored_systems; existing rows keep their customer.
import type { Brand } from "./types";

type Station = { id: string; name: string; capacityKwp: number | null };

export async function syncAccountStations(brand: Brand): Promise<{ total: number; added: number }> {
  const stations: Station[] = brand === "solis"
    ? await (await import("./solis.server")).solisStations()
    : await (await import("./deye.server")).deyeStations();
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const { data: have } = await db.from("monitored_systems").select("station_id").eq("brand", brand);
  const known = new Set((have ?? []).map((r) => r.station_id));
  const fresh = stations.filter((s) => !known.has(s.id));
  if (fresh.length) {
    const { error } = await db.from("monitored_systems").insert(fresh.map((s) => ({
      customer_phone: "", customer_name: s.name, brand, station_id: s.id, serial: "",
      expected_daily_kwh: s.capacityKwp ? Math.round(s.capacityKwp * 5) : null, tariff_per_kwh: 0, active: true,
    })));
    if (error) throw new Error(error.message);
  }
  return { total: stations.length, added: fresh.length };
}
