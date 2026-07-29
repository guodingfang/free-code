const routes = [
  {
    path: '/',
    redirect: '/flex',
  },
  {
    path: '/flex',
    name: 'flex',
    component: () => import('@/views/FlexDemo'),
  },
  {
    path: '/form',
    name: 'form',
    component: () => import('@/views/FormDemo'),
  },
  {
    path: '/input',
    name: 'input',
    component: () => import('@/views/InputDemo'),
  },
  {
    path: '/tabs',
    name: 'tabs',
    component: () => import('@/views/TabsDemo'),
  },
];

export default routes;
