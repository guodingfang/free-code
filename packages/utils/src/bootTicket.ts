import { takeTicketFromHash } from './authTicket';

/**
 * 应用入口的**第一条 import**：本模块求值时就把 URL 里的票据读走并抹掉。
 *
 * 必须早于 vue-router：`createWebHistory()` 在模块求值时就捕获了含 `#ticket=` 的 initial location，
 * 首跳 finalize 时再把它整条 replaceState 回地址栏。晚于它抹 hash 等于没抹——票据会跟着刷新回到
 * URL，而票据一次性，第二次兑换必然 1002。
 */
export const bootTicket: string = typeof window === 'undefined' ? '' : takeTicketFromHash();
