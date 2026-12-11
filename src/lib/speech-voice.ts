// Spoken form of assistant answers: units/brands as vocalized Arabic, every Arabic word ends with sukun (waqf).
const TERMS: [RegExp, string][] = [
  [/(\d)\s*kWh\b/gi, "$1 كِيلُووَاطْ سَاعَةْ"], [/(\d)\s*kWp\b/gi, "$1 كِيلُووَاطْ"],
  [/(\d)\s*kW\b/gi, "$1 كِيلُووَاطْ"], [/(\d)\s*W\b/g, "$1 وَاطْ"], [/(\d)\s*Ah\b/gi, "$1 أَمْبِيرْ سَاعَةْ"],
  [/(\d)\s*A\b/g, "$1 أَمْبِيرْ"], [/(\d)\s*V\b/g, "$1 فُولْتْ"], [/\bMPPT\b/gi, "إِمْ بِي بِي تِي"],
  [/\bIP\s*(\d+)/gi, "آي بِي $1"], [/\bPV\b/g, "بِي فِي"], [/\$/g, " دُولَارْ"],
  [/دايا|دِيِه|Deye/gi, "دَايَا"], [/سوليس|Solis/gi, "سُولِيسْ"], [/بايلونتك|Pylontech/gi, "بَايْلُونْتِكْ"],
  [/هيثيوم|Hithium/gi, "هِيثْيُومْ"], [/سانتك|سنتك|Suntech/gi, "سَانْتِكْ"], [/فيدوس|Fidus/gi, "فِيدُوسْ"],
  [/إنفرتر|انفرتر/g, "إِنْفِرْتَرْ"], [/بطارية/g, "بَطَّارِيَّةْ"], [/ألواح/g, "أَلْوَاحْ"],
];
/** Ends each Arabic word with sukun so the voice stops on it instead of guessing case endings. */
export function waqf(text: string): string {
  return text.replace(/[\u0621-\u064A\u064B-\u0652\u0670]+/g, (w) => {
    const base = w.replace(/[\u064B-\u0652]+$/, "");
    if (!base || /[اىآ]$/.test(base)) return base;
    return base + "\u0652";
  });
}
export function spokenText(raw: string): string {
  let t = raw.split("\n").filter((l) => !l.trim().startsWith("|")).join(" ").replace(/[*#_`>|]+/g, " ");
  for (const [r, v] of TERMS) t = t.replace(r, v);
  return waqf(t).replace(/\s+/g, " ").trim().slice(0, 300);
}
const MALE = /tariq|maged|majed|naayf|naif|hamed|shakir|fahed|omar|hamdan|\bmale\b/i;
const FEMALE = /laila|layla|mariam|maryam|salma|zariyah|hoda|amira|female|zeina|sana|fatima/i;
/** Prefers a male Arabic voice; lowers the pitch when only an unknown or female voice exists. */
export function pickMaleVoice<T extends { name: string; lang: string; voiceURI?: string }>(voices: T[]): { voice?: T | undefined; pitch: number } {
  const ar = voices.filter((v) => v.lang.toLowerCase().startsWith("ar"));
  const id = (v: T) => `${v.name} ${v.voiceURI ?? ""}`;
  const male = ar.find((v) => MALE.test(id(v)) && !FEMALE.test(id(v)));
  if (male) return { voice: male, pitch: 0.95 };
  return { voice: ar.find((v) => !FEMALE.test(id(v))) ?? ar[0], pitch: 0.75 };
}
