import type { RouteRecordRaw } from 'vue-router';
import MicroView from '@/views/micro';

const routes: RouteRecordRaw[] = [
  { path: '/:pageId(\\d+)', component: MicroView },
  { path: '/:pathMatch(.*)*', component: MicroView },
];

export default routes;
