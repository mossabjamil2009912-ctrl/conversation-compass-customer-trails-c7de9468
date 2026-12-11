export type Brand = "deye" | "solis";
export const BRANDS: { id: Brand; label: string }[] = [
  { id: "deye", label: "Deye (Deye Cloud)" },
  { id: "solis", label: "Solis (Soliscloud)" },
];
/** One live reading in a brand-neutral shape (kW, %, V). */
export type Reading = {
  ts: string;
  pvKw: number | null;
  loadKw: number | null;
  gridKw: number | null;
  soc: number | null;
  batteryV: number | null;
  dayPvKwh: number | null;
  faults: string[];
};
