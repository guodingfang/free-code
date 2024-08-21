const routes = [
  {
    path: '/home',
    name: 'home',
    component: () => import('@/views/home'),
  },
  {
    path: '/demo',
    name: 'demo',
    component: () => import('@/views/demo'),
  },
];

export default routes;
