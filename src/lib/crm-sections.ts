export type CrmSection = 'sales' | 'service' | 'user' | 'admin';
export type ServiceArea = 'support' | 'engineers' | 'maintenance';
export type SalesArea = 'conversations' | 'catalog';
export type CrmView = 'chats' | 'orders' | 'tickets' | 'catalog' | 'quote' | 'flow' | 'acts' | 'user' | 'customerSettings' | 'customers';
export const sectionLabels: Record<CrmSection, string> = { sales: 'المبيعات والتسويق', service: 'الخدمات والدعم الفني', user: 'إدارة المسارات', admin: 'مسؤول النظام' };
/** The only entries under «الخدمات والدعم الفني»; customer-service screens live in «إدارة المسارات» as «مسار العملاء». */
export const serviceAreas: { key: ServiceArea; label: string }[] = [
  { key: 'support', label: 'الدعم الفني' },
  { key: 'engineers', label: 'بوابة المهندسين' },
  { key: 'maintenance', label: 'الصيانة' },
];
export function sectionViews(section: CrmSection, area?: ServiceArea, salesArea?: SalesArea): CrmView[] {
  if (section === 'user') return [];
  if (section === 'sales') return salesArea === 'catalog' ? ['catalog'] : salesArea === 'conversations' ? ['chats', 'orders', 'quote'] : [];
  if (section === 'admin') return ['flow'];
  if (area === 'support') return ['chats', 'tickets'];
  if (area === 'engineers') return ['acts'];
  return [];
}
export function isSupportCustomer(phone: string, tickets: { phone: string; status?: string | null }[]): boolean {
  const key = phone.replace(/\D/g, '').slice(-9);
  return key.length === 9 && tickets.some(t => t.status !== 'resolved' && t.phone.replace(/\D/g, '').slice(-9) === key);
}
export function validSection(value: string | null): CrmSection | null {
  return value === 'sales' || value === 'service' || value === 'user' || value === 'admin' ? value : null;
}
/** A chat belongs to technical support while the customer is in support mode, wrote from the app, or has a ticket; otherwise sales. */
export function isSupportChat(c: { phone: string; app_chat?: boolean | null; support_mode?: boolean | null }, tickets: { phone: string; status?: string | null }[]): boolean {
  return !!c.support_mode || !!c.app_chat || isSupportCustomer(c.phone, tickets);
}
