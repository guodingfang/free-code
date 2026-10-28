import type { Directive } from "vue";
import type { CopyEl, OptimizeOptions, RippleOptions } from "@/directives";

declare module "vue" {
  export interface ComponentCustomProperties {
    vLoading: Directive<Element, boolean>;
    /** 按路由 meta.auths 判断 */
    vAuth: Directive<HTMLElement, string | Array<string>>;
    vCopy: Directive<CopyEl, string>;
    vLongpress: Directive<HTMLElement, Function>;
    vOptimize: Directive<HTMLElement, OptimizeOptions>;
    /** 按登录接口返回的 permissions 判断 */
    vPerms: Directive<HTMLElement, string | Array<string>>;
    /** v-ripple / v-ripple="{ class }" / v-ripple.center */
    vRipple: Directive<HTMLElement, RippleOptions>;
  }
}

export {};
