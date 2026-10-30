const routes = [
  {
    path: '/',
    name: 'overview',
    component: () => import('@/views/OverviewPage'),
  },
  {
    path: '/component/:type',
    name: 'component',
    component: () => import('@/views/ComponentPage'),
    props: true,
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];

export default routes;
