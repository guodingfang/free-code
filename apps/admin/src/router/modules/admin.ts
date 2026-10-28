const Layout = () => import("@/layout/index.vue");

/**
 * 管理端静态路由（pure-admin 格式）。
 * 分组：工作台 → 页面管理 → 模块管理 → 模板管理 → 资产管理 → 系统管理
 */
export default [
  // ========== 工作台 ==========
  {
    path: "/",
    name: "Home",
    component: Layout,
    redirect: "/admin/dashboard",
    meta: {
      icon: "lucide:layout-dashboard",
      title: "工作台",
      rank: 0,
    },
    children: [
      {
        path: "/admin/dashboard",
        name: "Dashboard",
        component: () => import("@/views/dashboard"),
        meta: {
          title: "数据看板",
          menuCode: "dashboard",
          icon: "lucide:layout-dashboard",
          keepAlive: true,
        },
      },
    ],
  },
  // ========== 页面管理 ==========
  {
    path: "/admin/pages",
    name: "PageManage",
    component: () => import("@/views/pages"),
    meta: {
      title: "页面管理",
      menuCode: "pages",
      icon: "lucide:file-text",
      rank: 1,
      keepAlive: true,
    },
  },
  {
    path: "/admin/pages/trash",
    name: "PageTrash",
    component: () => import("@/views/pages/Trash"),
    meta: {
      title: "回收站",
      menuCode: "pages.trash",
      icon: "lucide:trash-2",
      rank: 2,
      showLink: false,
      keepAlive: true,
    },
  },
  // ========== 组件管理 ==========
  {
    path: "/admin/components",
    name: "ComponentManage",
    component: () => import("@/views/components"),
    meta: {
      title: "组件管理",
      menuCode: "components",
      icon: "lucide:blocks",
      rank: 2,
      keepAlive: true,
    },
  },
  // ========== 模块管理 ==========
  {
    path: "/admin/modules",
    name: "ModuleManage",
    component: () => import("@/views/modules"),
    meta: {
      title: "模块管理",
      menuCode: "modules",
      icon: "lucide:package",
      rank: 3,
      keepAlive: true,
    },
  },
  {
    path: "/admin/modules/:id",
    name: "ModuleDetail",
    component: () => import("@/views/modules/detail"),
    meta: {
      title: "模块详情",
      menuCode: "modules",
      showLink: false,
      keepAlive: true,
    },
  },
  // ========== 模板管理 ==========
  {
    path: "/admin/templates",
    name: "TemplateManage",
    component: () => import("@/views/templates"),
    meta: {
      title: "模板管理",
      menuCode: "templates",
      icon: "lucide:layout-template",
      rank: 4,
      keepAlive: true,
    },
  },
  // ========== 资产管理 ==========
  {
    path: "/admin/assets",
    name: "AssetManage",
    redirect: "/admin/assets/dicts",
    meta: {
      icon: "lucide:folder-open",
      title: "资产管理",
      rank: 5,
    },
    children: [
      {
        // 子路由必须写**绝对路径**（与 Home 下 /admin/dashboard 一致）：
        // 侧边栏的菜单 index 走 posix.resolve(basePath, child.path)，写成相对路径时
        // 会解析成 /datasources 这类顶层路径；而 formatTwoStageRoutes 拍平后路由记录里的
        // path 仍是相对写法，`dynamicRouteTag` 按 route.path（/datasources）就找不到记录，
        // 标签页 / 面包屑因此不显示。
        path: "/admin/assets/dicts",
        name: "DictManage",
        component: () => import("@/views/dicts"),
        meta: {
          title: "字典管理",
          menuCode: "dicts",
          icon: "lucide:book-open",
          keepAlive: true,
        },
      },
      {
        path: "/admin/assets/stylesets",
        name: "StyleSetManage",
        component: () => import("@/views/stylesets"),
        meta: {
          title: "样式集管理",
          menuCode: "styleSets",
          icon: "lucide:palette",
          keepAlive: true,
        },
      },
      {
        path: "/admin/assets/datasources",
        name: "DataSourceManage",
        component: () => import("@/views/datasources"),
        meta: {
          title: "数据源管理",
          menuCode: "dataSources",
          icon: "lucide:database",
          keepAlive: true,
        },
      },
      {
        path: "/admin/assets/variables",
        name: "VariableManage",
        component: () => import("@/views/variables"),
        meta: {
          title: "变量管理",
          menuCode: "variables",
          icon: "lucide:variable",
          keepAlive: true,
        },
      },
    ],
  },
  // ========== 系统管理 ==========
  {
    path: "/admin/system",
    name: "SystemManage",
    redirect: "/admin/system/users",
    meta: {
      icon: "lucide:settings-2",
      title: "系统管理",
      rank: 6,
    },
    children: [
      // 子路由同样用绝对路径，原因见「资产管理」分组上的注释
      {
        path: "/admin/system/users",
        name: "UserManage",
        component: () => import("@/views/users"),
        meta: {
          title: "用户管理",
          menuCode: "users",
          icon: "lucide:users",
          keepAlive: true,
        },
      },
      {
        path: "/admin/system/roles",
        name: "RoleManage",
        component: () => import("@/views/roles"),
        meta: {
          title: "角色管理",
          menuCode: "roles",
          icon: "lucide:shield-check",
          keepAlive: true,
        },
      },
      {
        path: "/admin/system/menus",
        name: "MenuManage",
        component: () => import("@/views/menus"),
        meta: {
          title: "菜单管理",
          menuCode: "menus",
          icon: "lucide:menu",
          keepAlive: true,
        },
      },
      {
        path: "/admin/system/logs",
        name: "LogManage",
        component: () => import("@/views/logs"),
        meta: {
          title: "操作日志",
          menuCode: "logs",
          icon: "lucide:scroll-text",
          keepAlive: true,
        },
      },
      {
        path: "/admin/system/settings",
        name: "SystemSettings",
        component: () => import("@/views/settings"),
        meta: {
          title: "系统设置",
          menuCode: "settings",
          icon: "lucide:sliders-horizontal",
          keepAlive: true,
        },
      },
    ],
  },
] satisfies Array<RouteConfigsTable>;
