import { takeTicketFromHash } from './authTicket';

/**
 * 必须是入口第一条 import：createWebHistory 会先捕获 `#ticket=`，晚抹等于没抹。
 */
export const bootTicket: string = typeof window === 'undefined' ? '' : takeTicketFromHash();
