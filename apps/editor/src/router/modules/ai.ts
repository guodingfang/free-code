const routes = [
  {
    path: '/ai',
    name: 'ai',
    component: () => import('@/views/ai'),
  },
  {
    path: '/ai/preview',
    name: 'ai-preview',
    component: () => import('@/views/ai/preview'),
  },
];

export default routes;
