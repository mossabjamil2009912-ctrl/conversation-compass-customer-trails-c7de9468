import { SYS_PICK, isSoon } from './quote-systems';
import { sectionLabels, serviceAreas } from './crm-sections';
import { validCustomerSettingsPassword } from './customer-link.server';
import { quoteSession } from './quote-access.server';
import { storedPhone } from './support-channel';

export type AssistantAccess = { admin: boolean; phone: string | null; teamId: string | null };

/** Caller text, claimed roles and typed phones are never authorization. */
export async function assistantAccess(request: Request): Promise<AssistantAccess> {
  if (validCustomerSettingsPassword(request.headers.get('x-actes-assistant-password') ?? '', process.env['DASHBOARD_PASSWORD'])) {
    return { admin: true, phone: null, teamId: null };
  }
  const session = await quoteSession(process.env['QUOTE_SESSION_SECRET']);
  if (session.data.mode === 'user' && session.data.customer && session.data.phone) {
    return { admin: false, phone: storedPhone(session.data.phone), teamId: null };
  }
  if (session.data.mode === 'user' && session.data.teamId) {
    const { teamMemberActive } = await import('./user-team.server');
    if (await teamMemberActive(session.data.teamId)) return { admin: false, phone: null, teamId: session.data.teamId };
  }
  return { admin: false, phone: null, teamId: null };
}

export const APP_KNOWLEDGE = `دليل التطبيق المعتمد:
الأقسام: ${Object.values(sectionLabels).join('، ')}. الخدمات: ${serviceAreas.map(s => s.label).join('، ')}.
إدارة المسارات تجمع مسار الإدارة ومسار العملاء وأرشيف العروض وإعدادات مسار العملاء وفريق المستخدم؛ الإعدادات الخاصة محمية بكلمة مرور المسؤول والضغط المطول ثلاث ثوان.
المبيعات تبدأ باختيار المحادثات والطلبات والعروض أو الكتالوج. الدعم الفني يعرض المحادثات والتذاكر؛ بوابة المهندسين تعرض المهندسين والطلبات.
الأنظمة: ${SYS_PICK.map(s => `${s.label}: ${isSoon(s.k) ? 'قريباً تحت الإعداد، لا يبني عروضاً' : 'متاح'}`).join('؛ ')}.
عروض الأسعار ودراسات PVsyst والجدوى وSLD وملف المنظومة تُجهز من بنود العرض؛ أزرار تحميل ومشاركة ترسل ملف PDF نفسه. استخدم محرك التسعير في إنشاء عرض السعر للحصول على تكلفة منظومة كاملة، لا تستبدله بتقدير من عندك.
المتابعة: SolisCloud لسوليس باللون البرتقالي وDeye Cloud لدايا باللون الأزرق، نفس ترتيب الشاشات. الحسابان تتم مزامنتهما كل 15 دقيقة وعند فتح المتابعة؛ المحطات الجديدة تظهر تلقائياً، وغير المتصلة في آخر القائمة. بيانات الفشل تظهر عند اختيار تنبيه.
ربط رقم العميل: دخول مسؤول متحقق، افتح المحطة ثم زر الهاتف «ربط رقم العميل»، أدخل الجوال اليمني واحفظ. يمكن تفعيل SMS للأعطال والانقطاع وتقرير أسبوعي الجمعة 08:11 بتوقيت اليمن، برسالة فيها رابط التقرير. التنبيهات تتبع الفحص كل 15 دقيقة وليست لحظية بالثواني.
المحطات تعرض المقيس فقط؛ القيمة غير المتاحة ليست صفراً. مخطط التدفق، الرسوم، الأجهزة، البطارية، التنبيهات، المعلومات، والمحاكاة تبويبات التفاصيل؛ تفاصيل أجهزة دايا قد لا تتوفر من الربط الحالي. المحاكاة ليست قياساً حقيقياً.
دعم العملاء داخل /customer؛ تسجيل الاسم والرقم مرة للجهاز، المحادثة تصل للدعم الفني. /engineers دليل قراءة عامة؛ إدارة التسجيلات خاصة بالمسؤول.
لا تنفذ تعديلاً أو إرسال SMS أو عرضاً من المحادثة؛ أنت للشرح والاستعلام فقط. لا تطلب كلمات المرور في المحادثة.`;

export async function assistantKnowledge(access: AssistantAccess, question: string): Promise<string> {
  const { supabaseAdmin: db } = await import('./db.server');
  const parts = [APP_KNOWLEDGE, `وقت الاستعلام: ${new Date().toISOString()}. صلاحية المتحدث: ${access.admin ? 'مسؤول متحقق' : access.phone ? 'عميل متحقق لمحطته فقط' : access.teamId ? 'عضو فريق لعروضه فقط' : 'زائر، لا تعرض بيانات محطات أو سجلات خاصة'}.`];
  // Exact catalog values, freshly read on every question (no price cache).
  const { data: prices, error: priceError } = await db.from('catalog_items').select('name,unit,price,category,specs,updated_at').eq('active', true).eq('kind', 'item').order('sort').limit(1000);
  parts.push(priceError ? 'تعذر قراءة الأسعار الحالية؛ لا تخمنها.' : `أسعار الأصناف المعتمدة بالدولار، السعر للوحدة المحددة؛ null غير مسعر، و0 سعر مسجل وليس قيمة مفقودة:\n${JSON.stringify(prices ?? [])}`);
  if (access.admin) {
    const { data, error } = await db.from('app_settings').select('key,value,text_value,updated_at').in('key', ['formulas', 'kwh_price']).limit(2);
    parts.push(error ? 'تعذر قراءة المعادلات.' : `المعادلات والإعدادات الحالية (لا تستخدم تعرفة kWh لحساب جدوى الديزل): ${JSON.stringify(data ?? [])}`);
  }
  if (access.admin || access.phone) {
    let query = db.from('monitored_systems').select('id,brand,station_id,customer_name,last_seen_at').eq('active', true).order('created_at', { ascending: false }).limit(500);
    if (!access.admin && access.phone) query = query.eq('customer_phone', access.phone);
    const { data: systems, error } = await query;
    if (error) parts.push('تعذر تحميل المحطات؛ لا تقل إنه لا توجد محطات.');
    else {
      parts.push(`المحطات المصرح بها (حتى 500): ${JSON.stringify(systems ?? [])}`);
      if (/محط|منظوم|انتاج|إنتاج|بطاري|تنبيه|عطل|متصل|توقف|station|power|alarm|energy|battery/i.test(question)) {
        const named = (systems ?? []).filter(s => s.customer_name && question.includes(s.customer_name));
        const selected = (named.length ? named : systems ?? []).slice(0, 8);
        const snapshots = await Promise.all(selected.map(async s => {
          const [daily, alerts, live] = await Promise.all([
            db.from('system_daily').select('day,pv_kwh').eq('system_id', s.id).order('day', { ascending: false }).limit(31),
            db.from('system_alerts').select('kind,detail,opened_at,resolved_at').eq('system_id', s.id).order('opened_at', { ascending: false }).limit(30),
            (async () => {
              try {
                const overview = s.brand === 'solis' ? await (await import('./telemetry/solis.server')).solisOverview(s.station_id) : (await (await import('./telemetry/deye-view.server')).deyeView(s.id, s.station_id, 'overview', 'day', '')).overview;
                if (!overview) return { error: 'القراءة الحية غير متاحة' };
                // Never include precise location or customer contact fields in model input.
                const { powerKw, loadKw, gridKw, batteryKw, soc, dayKwh, monthKwh, yearKwh, totalKwh, updatedAt, state } = overview;
                return { powerKw, loadKw, gridKw, batteryKw, soc, dayKwh, monthKwh, yearKwh, totalKwh, updatedAt, state };
              } catch { return { error: 'تعذر جلب القراءة الحية؛ لا تستنتج انقطاع المحطة من فشل الطلب' }; }
            })(),
          ]);
          return { name: s.customer_name, brand: s.brand, live, daily: daily.error ? { error: 'تعذر قراءة السجل' } : daily.data, alerts: alerts.error ? { error: 'تعذر قراءة التنبيهات' } : alerts.data };
        }));
        parts.push(`قراءات وتاريخ فعلي للمحطات المحددة، حتى 8؛ اطلب اسم المحطة عند تجاوزها. state: 1 تعمل،2 غير متصلة،3 تنبيه:\n${JSON.stringify(snapshots)}`);
      }
    }
  }
  if ((access.admin || access.phone || access.teamId) && /عرض|عروض|طلب|تذكر|تذاكر|quote|order|ticket/i.test(question)) {
    let q = db.from('quotes').select('quote_no,total,items,created_at').order('created_at', { ascending: false }).limit(30);
    if (!access.admin) q = access.phone ? q.eq('phone', access.phone) : q.eq('created_by_team_id', access.teamId ?? '');
    const { data, error } = await q;
    parts.push(error ? 'تعذر قراءة عروض الأسعار.' : `عروض الأسعار المصرح بها، أحدث 30: ${JSON.stringify(data ?? [])}`);
    if (access.admin || access.phone) {
      for (const table of ['orders', 'support_tickets'] as const) {
        let q = db.from(table).select(table === 'orders' ? 'invoice_no,status,created_at' : 'ticket_no,status,created_at').order('created_at', { ascending: false }).limit(30);
        if (!access.admin && access.phone) q = q.eq('phone', access.phone);
        const { data, error } = await q;
        parts.push(`${table}: ${error ? 'تعذر قراءة السجلات' : JSON.stringify(data ?? [])}`);
      }
    }
  }
  return parts.join('\n\n');
}
