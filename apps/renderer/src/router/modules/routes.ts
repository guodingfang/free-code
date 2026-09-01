const routes = [
  {
    path: '/',
    redirect: '/demo',
  },
  {
    path: '/home',
    name: 'home',
    component: () => import('@/views/home/index'),
  },
  {
    path: '/demo',
    name: 'demo',
    component: () => import('@/views/demo/index'),
  },
  {
    path: '/renderer',
    name: 'renderer',
    component: () => import('@/views/demo/index'),
  },
];

export default routes;
