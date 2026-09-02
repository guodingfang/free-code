const Layout = () => import("@/layout/index.vue");

/**
 * 管理端静态路由（pure-admin 格式）。
 * - 根路由 `/` 挂 Layout，唯一子路由「数据看板」被折叠成单链接（redirect 直达 /admin/dashboard）。
 * - 业务路由平铺为一级菜单；用户/角色/日志/设置归入「系统管理」分组（带 children 渲染为子菜单，
 *   父级不挂组件，子路由直接渲染在 Layout 的 router-view 下）。
 * - 菜单权限走 meta.menuCode（@free-code/store hasPermission），回收站 showLink:false 不参与菜单。
 */
export default [
  {
    path: "/",
    name: "Home",
    component: Layout,
    redirect: "/admin/dashboard",
    meta: {
      icon: "ep/data-board",
      title: "数据看板",
      rank: 0
    },
    children: [
      {
        path: "/admin/dashboard",
        name: "Dashboard",
        component: () => import("@/views/dashboard"),
        meta: {
          title: "数据看板",
          menuCode: "dashboard",
          icon: "ep/data-board",
          keepAlive: true
        }
      }
    ]
  },
  {
    path: "/admin/pages",
    name: "PageManage",
    component: () => import("@/views/pages"),
    meta: {
      title: "页面管理",
      menuCode: "pages",
      icon: "ep/document",
      rank: 1,
      keepAlive: true
    }
  },
  {
    path: "/admin/pages/trash",
    name: "PageTrash",
    component: () => import("@/views/pages/Trash"),
    meta: {
      title: "回收站",
      menuCode: "pages.trash",
      icon: "ep/delete",
      rank: 2,
      showLink: false,
      keepAlive: true
    }
  },
  {
    path: "/admin/modules",
    name: "ModuleManage",
    component: () => import("@/views/modules"),
    meta: {
      title: "模块管理",
      menuCode: "modules",
      icon: "ep/box",
      rank: 2,
      keepAlive: true
    }
  },
  {
    path: "/admin/modules/:id",
    name: "ModuleDetail",
    component: () => import("@/views/modules/detail"),
    meta: {
      title: "模块详情",
      menuCode: "modules",
      showLink: false,
      keepAlive: true
    }
  },
  {
    path: "/admin/dicts",
    name: "DictManage",
    component: () => import("@/views/dicts"),
    meta: {
      title: "字典管理",
      menuCode: "dicts",
      icon: "ep/collection",
      rank: 3,
      keepAlive: true
    }
  },
  {
    path: "/admin/stylesets",
    name: "StyleSetManage",
    component: () => import("@/views/stylesets"),
    meta: {
      title: "样式集管理",
      menuCode: "stylesets",
      icon: "ep/brush",
      rank: 4,
      keepAlive: true
    }
  },
  {
    path: "/admin/datasources",
    name: "DataSourceManage",
    component: () => import("@/views/datasources"),
    meta: {
      title: "数据源管理",
      menuCode: "datasources",
      icon: "ep/connection",
      rank: 5,
      keepAlive: true
    }
  },
  {
    path: "/admin/variables",
    name: "VariableManage",
    component: () => import("@/views/variables"),
    meta: {
      title: "变量管理",
      menuCode: "variables",
      icon: "ep/operation",
      rank: 6,
      keepAlive: true
    }
  },
  {
    path: "/admin/components",
    name: "ComponentManage",
    component: () => import("@/views/components"),
    meta: {
      title: "组件管理",
      menuCode: "components",
      icon: "ep/cpu",
      rank: 7,
      keepAlive: true
    }
  },
  {
    path: "/admin/templates",
    name: "TemplateManage",
    component: () => import("@/views/templates"),
    meta: {
      title: "模板管理",
      menuCode: "templates",
      icon: "ep/files",
      rank: 8,
      keepAlive: true
    }
  },
  {
    path: "/admin/system",
    name: "SystemManage",
    redirect: "/admin/system/users",
    meta: {
      icon: "ep/tools",
      title: "系统管理",
      rank: 9
    },
    children: [
      {
        path: "users",
        name: "UserManage",
        component: () => import("@/views/users"),
        meta: {
          title: "用户管理",
          menuCode: "users",
          icon: "ep/user",
          keepAlive: true
        }
      },
      {
        path: "roles",
        name: "RoleManage",
        component: () => import("@/views/roles"),
        meta: {
          title: "角色管理",
          menuCode: "roles",
          icon: "ep/user-filled",
          keepAlive: true
        }
      },
      {
        path: "logs",
        name: "LogManage",
        component: () => import("@/views/logs"),
        meta: {
          title: "操作日志",
          menuCode: "logs",
          icon: "ep/memo",
          keepAlive: true
        }
      },
      {
        path: "settings",
        name: "SystemSettings",
        component: () => import("@/views/settings"),
        meta: {
          title: "系统设置",
          menuCode: "settings",
          icon: "ep/setting",
          keepAlive: true
        }
      }
    ]
  }
] satisfies Array<RouteConfigsTable>;
