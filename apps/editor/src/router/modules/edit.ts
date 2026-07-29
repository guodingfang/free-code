const routes = [
  {
    path: '/editor',
    name: 'editorLayout',
    component: () => import('@/layout/editor'),
    redirect: '/editor/index',
    children: [
      {
        path: '/editor/index',
        name: 'editor',
        component: () => import('@/views/editor'),
      },
    ],
  },
];

export default routes;
