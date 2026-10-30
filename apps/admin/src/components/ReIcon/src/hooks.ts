import type { iconType } from "./types";
import { h, defineComponent, type Component } from "vue";
import { FontIcon, IconifyIconOnline, IconifyIconOffline } from "../index";
import { resolveMenuIcon } from "./menuIcons";

/** 渲染图标：支持 iconfont、自定义 svg 与 iconify。@see https://pure-admin.cn/pages/icon/ */
export function useRenderIcon(icon: any, attrs?: iconType): Component {
  // 菜单图标优先查本地 lucide 表（见 menuIcons.ts），解析不出来再走下面的老逻辑
  if (typeof icon === "string") {
    const localIcon = resolveMenuIcon(icon);
    if (localIcon) {
      return defineComponent({
        name: "LocalIcon",
        render() {
          return h(localIcon, { ...attrs });
        }
      });
    }
  }

  const ifReg = /^IF-/;
  if (ifReg.test(icon)) {
    const name = icon.split(ifReg)[1];
    const iconName = name.slice(
      0,
      name.indexOf(" ") == -1 ? name.length : name.indexOf(" ")
    );
    const iconType = name.slice(name.indexOf(" ") + 1, name.length);
    return defineComponent({
      name: "FontIcon",
      render() {
        return h(FontIcon, {
          icon: iconName,
          iconType,
          ...attrs
        });
      }
    });
  } else if (typeof icon === "function" || typeof icon?.render === "function") {
    return attrs ? h(icon, { ...attrs }) : icon;
  } else if (typeof icon === "object") {
    return defineComponent({
      name: "OfflineIcon",
      render() {
        return h(IconifyIconOffline, {
          icon: icon,
          ...attrs
        });
      }
    });
  } else {
    // 含 `:` 走在线图标，否则走本地
    return defineComponent({
      name: "Icon",
      render() {
        if (!icon) return;
        const IconifyIcon = icon.includes(":")
          ? IconifyIconOnline
          : IconifyIconOffline;
        return h(IconifyIcon, {
          icon,
          ...attrs
        });
      }
    });
  }
}
