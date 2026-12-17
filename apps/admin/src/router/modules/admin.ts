const Layout = () => import('@/layout/index.vue');

export default [
  {
    path: '/',
    name: 'Home',
    component: Layout,
    redirect: '/admin/dashboard',
    meta: {
      icon: 'lucide:layout-dashboard',
      title: '工作台',
      rank: 0,
    },
    children: [
      {
        path: '/admin/dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard'),
        meta: {
          title: '数据看板',
          menuCode: 'dashboard',
          icon: 'lucide:layout-dashboard',
          keepAlive: true,
        },
      },
    ],
  },
  {
    path: '/admin/pages',
    name: 'PageManage',
    component: () => import('@/views/pages'),
    meta: {
      title: '页面管理',
      menuCode: 'pages',
      icon: 'lucide:file-text',
      rank: 1,
      keepAlive: true,
    },
  },
  {
    path: '/admin/pages/trash',
    name: 'PageTrash',
    component: () => import('@/views/pages/Trash'),
    meta: {
      title: '回收站',
      menuCode: 'pages.trash',
      icon: 'lucide:trash-2',
      rank: 2,
      showLink: false,
      keepAlive: true,
    },
  },
  {
    path: '/admin/pages/:id',
    name: 'PageDetail',
    component: () => import('@/views/pages/detail'),
    meta: {
      title: '页面详情',
      menuCode: 'pages',
      showLink: false,
      keepAlive: true,
    },
  },
  {
    path: '/admin/components',
    name: 'ComponentManage',
    component: () => import('@/views/components'),
    meta: {
      title: '组件管理',
      menuCode: 'components',
      icon: 'lucide:blocks',
      rank: 2,
      keepAlive: true,
    },
  },
  {
    path: '/admin/modules',
    name: 'ModuleManage',
    component: () => import('@/views/modules'),
    meta: {
      title: '模块管理',
      menuCode: 'modules',
      icon: 'lucide:package',
      rank: 3,
      keepAlive: true,
    },
  },
  {
    path: '/admin/modules/:id',
    name: 'ModuleDetail',
    component: () => import('@/views/modules/detail'),
    meta: {
      title: '模块详情',
      menuCode: 'modules',
      showLink: false,
      keepAlive: true,
    },
  },
  {
    path: '/admin/templates',
    name: 'TemplateManage',
    component: () => import('@/views/templates'),
    meta: {
      title: '模板管理',
      menuCode: 'templates',
      icon: 'lucide:layout-template',
      rank: 4,
      keepAlive: true,
    },
  },
  {
    path: '/admin/knowledge',
    name: 'KnowledgeManage',
    redirect: '/admin/knowledge/documents',
    // 暂不写 menuCode：后端菜单表还没有 knowledge 权限码，写上会让整组菜单被过滤掉。
    meta: {
      icon: 'lucide:book-marked',
      title: '资料库',
      rank: 5,
    },
    children: [
      {
        path: '/admin/knowledge/documents',
        name: 'KnowledgeDocuments',
        component: () => import('@/views/knowledge/documents'),
        meta: {
          title: '文档管理',
          icon: 'lucide:file-text',
          keepAlive: true,
        },
      },
      {
        path: '/admin/knowledge/metrics',
        name: 'KnowledgeMetrics',
        component: () => import('@/views/knowledge/metrics'),
        meta: {
          title: '指标管理',
          icon: 'lucide:gauge',
          keepAlive: true,
        },
      },
      {
        path: '/admin/knowledge/search',
        name: 'KnowledgeSearch',
        component: () => import('@/views/knowledge/search'),
        meta: {
          title: '知识检索',
          icon: 'lucide:search',
          keepAlive: true,
        },
      },
      {
        path: '/admin/knowledge/page-index',
        name: 'KnowledgePageIndex',
        component: () => import('@/views/knowledge/page-index'),
        meta: {
          title: '页面索引',
          icon: 'lucide:layout-list',
          keepAlive: true,
        },
      },
      {
        path: '/admin/knowledge/components',
        name: 'KnowledgeComponents',
        component: () => import('@/views/knowledge/components'),
        meta: {
          title: '组件能力',
          icon: 'lucide:blocks',
          keepAlive: true,
        },
      },
      {
        path: '/admin/knowledge/jobs',
        name: 'KnowledgeJobs',
        component: () => import('@/views/knowledge/jobs'),
        meta: {
          title: '任务记录',
          icon: 'lucide:history',
          keepAlive: true,
        },
      },
      {
        path: '/admin/knowledge/tasks',
        name: 'KnowledgeTasks',
        component: () => import('@/views/knowledge/tasks'),
        meta: {
          title: '任务中心',
          icon: 'lucide:list-todo',
          keepAlive: true,
        },
      },
      {
        path: '/admin/knowledge/embedding',
        name: 'KnowledgeEmbedding',
        component: () => import('@/views/knowledge/embedding'),
        meta: {
          title: '向量运维',
          icon: 'lucide:database-zap',
          keepAlive: true,
        },
      },
    ],
  },
  {
    path: '/admin/ai-quality',
    name: 'AiQuality',
    component: () => import('@/views/ai-quality'),
    // 暂不写 menuCode：后端菜单表还没有生成质量的权限码，写上会让整条菜单被过滤掉。
    meta: {
      title: 'Agent 记忆',
      icon: 'lucide:activity',
      rank: 6,
      keepAlive: true,
    },
  },
  {
    path: '/admin/assets',
    name: 'AssetManage',
    redirect: '/admin/assets/dicts',
    meta: {
      icon: 'lucide:folder-open',
      title: '资产管理',
      rank: 7,
    },
    children: [
      {
        // 子路由必须写绝对路径：相对路径会让侧边栏 index 解析到顶层路径，formatTwoStageRoutes 拍平后
        // dynamicRouteTag 按 route.path 找不到记录，标签页 / 面包屑因此不显示。
        path: '/admin/assets/dicts',
        name: 'DictManage',
        component: () => import('@/views/dicts'),
        meta: {
          title: '字典管理',
          menuCode: 'dicts',
          icon: 'lucide:book-open',
          keepAlive: true,
        },
      },
      {
        path: '/admin/assets/stylesets',
        name: 'StyleSetManage',
        component: () => import('@/views/stylesets'),
        meta: {
          title: '样式集管理',
          menuCode: 'styleSets',
          icon: 'lucide:palette',
          keepAlive: true,
        },
      },
      {
        path: '/admin/assets/datasources',
        name: 'DataSourceManage',
        component: () => import('@/views/datasources'),
        meta: {
          title: '数据源管理',
          menuCode: 'dataSources',
          icon: 'lucide:database',
          keepAlive: true,
        },
      },
      {
        path: '/admin/assets/variables',
        name: 'VariableManage',
        component: () => import('@/views/variables'),
        meta: {
          title: '变量管理',
          menuCode: 'variables',
          icon: 'lucide:variable',
          keepAlive: true,
        },
      },
      {
        // 暂不写 menuCode：后端菜单表还没有 materials 权限码，写上会让这条菜单被过滤掉。
        path: '/admin/assets/materials',
        name: 'MaterialManage',
        component: () => import('@/views/materials'),
        meta: {
          title: '物料管理',
          icon: 'lucide:images',
          keepAlive: true,
        },
      },
    ],
  },
  {
    path: '/admin/system',
    name: 'SystemManage',
    redirect: '/admin/system/users',
    meta: {
      icon: 'lucide:settings-2',
      title: '系统管理',
      rank: 8,
    },
    children: [
      // 子路由同样用绝对路径，原因见「资产管理」分组
      {
        path: '/admin/system/users',
        name: 'UserManage',
        component: () => import('@/views/users'),
        meta: {
          title: '用户管理',
          menuCode: 'users',
          icon: 'lucide:users',
          keepAlive: true,
        },
      },
      {
        path: '/admin/system/roles',
        name: 'RoleManage',
        component: () => import('@/views/roles'),
        meta: {
          title: '角色管理',
          menuCode: 'roles',
          icon: 'lucide:shield-check',
          keepAlive: true,
        },
      },
      {
        path: '/admin/system/menus',
        name: 'MenuManage',
        component: () => import('@/views/menus'),
        meta: {
          title: '菜单管理',
          menuCode: 'menus',
          icon: 'lucide:menu',
          keepAlive: true,
        },
      },
      {
        path: '/admin/system/logs',
        name: 'LogManage',
        component: () => import('@/views/logs'),
        meta: {
          title: '操作日志',
          menuCode: 'logs',
          icon: 'lucide:scroll-text',
          keepAlive: true,
        },
      },
      {
        path: '/admin/system/settings',
        name: 'SystemSettings',
        component: () => import('@/views/settings'),
        meta: {
          title: '系统设置',
          menuCode: 'settings',
          icon: 'lucide:sliders-horizontal',
          keepAlive: true,
        },
      },
    ],
  },
] satisfies Array<RouteConfigsTable>;
