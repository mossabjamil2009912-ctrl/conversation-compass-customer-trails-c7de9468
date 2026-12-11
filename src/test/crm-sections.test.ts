import { describe, expect, it } from 'vitest';
import { sectionViews, sectionLabels, validSection, isSupportCustomer, serviceAreas } from '@/lib/crm-sections';
describe('CRM section navigation', () => {
  it('sales opens its area picker without defaulting to conversations', () => {
    expect(sectionViews('sales')).toEqual([]);
  });
  it('sales conversations keeps orders and quote creation without catalog', () => {
    expect(sectionViews('sales', undefined, 'conversations')).toEqual(['chats', 'orders', 'quote']);
  });
  it('sales catalog is separate from conversations and orders', () => {
    expect(sectionViews('sales', undefined, 'catalog')).toEqual(['catalog']);
  });
  it('user path is a first-screen entry above system administrator', () => {
    expect(validSection('user')).toBe('user');
    expect(sectionLabels.user).toBe('إدارة المسارات');
    expect(sectionViews('user')).toEqual([]);
  });
  it('support has only support conversations and tickets', () => {
    expect(sectionViews('service', 'support')).toEqual(['chats', 'tickets']);
  });
  it('engineers has only the ACTES platform', () => {
    expect(sectionViews('service', 'engineers')).toEqual(['acts']);
  });
  it('maintenance has no CRM lists yet', () => {
    expect(sectionViews('service', 'maintenance')).toEqual([]);
  });
  it('customer service is not offered under services and technical support', () => {
    expect(serviceAreas.map(a => a.key)).toEqual(['support', 'engineers', 'maintenance']);
    expect(serviceAreas.map(a => a.label)).not.toContain('خدمة العملاء');
  });
  it('administrator has flow and customer settings', () => {
    expect(sectionViews('admin')).toEqual(['flow']);
  });
  it('matches support customer numbers across local and international formats', () => {
    expect(isSupportCustomer('+967773903901', [{ phone: '0773903901' }])).toBe(true);
    expect(isSupportCustomer('771111111', [{ phone: '773903901' }])).toBe(false);
  });
});
