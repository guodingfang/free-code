const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/home'), //路由懒加载
  },
];

export default routes;
