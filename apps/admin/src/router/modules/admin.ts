const routes = [
  {
    path: '/admin/pages',
    name: 'pages',
    component: () => import('@/views/pages'),
  },
  {
    path: '/admin/templates',
    name: 'templates',
    component: () => import('@/views/templates'),
  },
  {
    path: '/admin/settings',
    name: 'settings',
    component: () => import('@/views/settings'),
  },
  {
    path: '/admin',
    redirect: '/admin/pages',
  },
];

export default routes;
