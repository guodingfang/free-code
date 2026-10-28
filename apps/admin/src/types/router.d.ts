import type { RouteComponent, RouteLocationNormalized } from "vue-router";
import type { FunctionalComponent } from "vue";

declare global {
  interface ToRouteType extends RouteLocationNormalized {
    meta: CustomizeRouteMeta;
  }

  interface CustomizeRouteMeta {
    title: string;
    icon?: string | FunctionalComponent;
    extraIcon?: string | FunctionalComponent;
    showLink?: boolean;
    showParent?: boolean;
    roles?: Array<string>;
    auths?: Array<string>;
    keepAlive?: boolean;
    frameSrc?: string;
    frameLoading?: boolean;
    /** name 可用 vue transitions 或 animate.css（推荐）动画名 */
    transition?: {
      name?: string;
      enterTransition?: string;
      leaveTransition?: string;
    };
    hiddenTag?: boolean;
    fixedTag?: boolean;
    dynamicLevel?: number;
    /** 菜单不显示时指定激活项，值取目标菜单的 path */
    activePath?: string;
    loaded?: boolean;
    /** 权限 code（useUserStore.hasPermission 校验；点分前缀支持子级，如 pages 覆盖 pages.trash） */
    menuCode?: string;
  }

  interface RouteChildrenConfigsTable {
    path: string;
    name?: string;
    redirect?: string;
    component?: RouteComponent;
    meta?: CustomizeRouteMeta;
    children?: Array<RouteChildrenConfigsTable>;
  }

  interface RouteConfigsTable {
    path: string;
    name?: string;
    component?: RouteComponent;
    redirect?: string;
    meta?: CustomizeRouteMeta & {
      rank?: number;
    };
    children?: Array<RouteChildrenConfigsTable>;
  }
}

declare module "vue-router" {
  // eslint-disable-next-line
  interface RouteMeta extends CustomizeRouteMeta {}
}
