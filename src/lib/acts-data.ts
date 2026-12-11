export const SPECIALTIES = ["هندسة كهربائية", "هندسة ميكانيكية", "هندسة اتصالات وشبكات", "هندسة تكنولوجيا المعلومات", "هندسة طاقة متجددة", "هندسة تحكم وأتمتة", "هندسة إلكترونيات", "هندسة صناعية", "هندسة ميكاترونكس", "هندسة مدنية"];
export const SERVICES = ["قياس الأحمال", "تركيب منظومات الطاقة", "الصيانة", "الاستشارات الهندسية", "التصميم والحسابات الهندسية", "برمجة أنظمة التحكم", "الإشراف الهندسي", "خدمات هندسية أخرى"];
export const REG_SERVICES = ["تصميم", "تنفيذ", "صيانة", "برمجة", "استشارات", "إشراف"];
export const SERVICE_GROUPS: [string, string[]][] = [
  ["التركيب", ["تركيب منظومات High Voltage", "تركيب منظومات Low Voltage", "تركيب منظومات ضخ المياه بالطاقة الشمسية", "التأريض والحماية من الصواعق"]],
  ["البرمجة والتحديث", ["برمجة الانفرترات", "تحديث الكنترولات", "تحديث سوفتوير البطاريات", "برمجة أنظمة التحكم"]],
  ["دعم العلامات التجارية", ["دعم Pylontech", "دعم Hithium", "دعم Li Power", "دعم Deye", "دعم Solis", "دعم Growatt", "دعم Huawei"]],
  ["الصيانة", ["صيانة الانفرترات", "صيانة البطاريات", "صيانة الألواح وتنظيفها", "فحص الأعطال وتشخيصها", "صيانة دورية"]],
  ["الربط والاتصالات", ["إعداد شبكات الاتصال للمنظومات (Ethernet/4G)", "ربط أنظمة المراقبة والعدادات الذكية (Smart Meter)", "المراقبة عن بُعد (Wi-Fi/تطبيقات)"]],
  ["الدراسات والإشراف", ["قياس الأحمال", "التصميم والحسابات الهندسية", "تقارير PVsyst", "المخططات الكهربائية (SLD)", "الاستشارات الهندسية", "الإشراف الهندسي"]],
];
export const GOVERNORATES = ["أمانة العاصمة", "صنعاء", "عدن", "تعز", "الحديدة", "إب", "ذمار", "حضرموت", "مأرب", "حجة", "عمران", "البيضاء", "لحج", "أبين", "شبوة", "المهرة", "الجوف", "صعدة", "المحويت", "ريمة", "الضالع", "سقطرى"];
export const REQ_STATUS: Record<string, string> = { new: "جديد", accepted: "مقبول", in_progress: "قيد التنفيذ", done: "مكتمل", cancelled: "ملغي" };
export const ENG_STATUS: Record<string, string> = { pending: "بانتظار الاعتماد", approved: "معتمد", rejected: "مرفوض", suspended: "موقوف" };
export const fileToB64 = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] ?? ""); r.onerror = rej; r.readAsDataURL(f); });

// Every service an engineer may carry: grouped list plus the older short labels already saved on engineers.
export const ALL_SERVICES = [...new Set([...SERVICE_GROUPS.flatMap(([, x]) => x), ...REG_SERVICES])];
