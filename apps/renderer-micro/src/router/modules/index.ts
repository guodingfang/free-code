import type { RouteRecordRaw } from 'vue-router';
import MicroView from '@/views/micro';

/**
 * 页面地址三种形态，按匹配优先级排列：
 *
 * 1. `/<pageId>`：纯数字，历史链接，必须优先（否则会被当成模块段）
 * 2. `/<moduleSlug>/<path>`：模块 + 路径，契约见 docs/后端配合清单-页面路径访问.md
 * 3. 兜底：交给视图给出可读提示，不白屏
 */
const routes: RouteRecordRaw[] = [
  { path: '/:pageId(\\d+)', component: MicroView },
  { path: '/:moduleSlug/:pagePath(.*)', component: MicroView },
  { path: '/:pathMatch(.*)*', component: MicroView },
];

export default routes;
