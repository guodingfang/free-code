import { ref } from 'vue';
import { getConfig } from '@/config';
import { useLayout } from './useLayout';
import { removeToken } from '@/utils/auth';
import { routerArrays } from '@/layout/types';
import { router, resetRouter } from '@/router';
import { useAppStoreHook } from '@/store/modules/app';
import { useMultiTagsStoreHook } from '@/store/modules/multiTags';
import { useGlobal, storageLocal } from '@pureadmin/utils';

export function useDataThemeChange() {
  const { layoutTheme, layout } = useLayout();
  const { $storage } = useGlobal<GlobalPropertiesApi>();
  const dataTheme = ref<boolean>($storage?.layout?.darkMode);
  const overallStyle = ref<string>($storage?.layout?.overallStyle);
  const body = document.documentElement as HTMLElement;

  function toggleClass(flag: boolean, clsName: string, target?: HTMLElement) {
    const targetEl = target || document.body;
    let { className } = targetEl;
    className = className.replace(clsName, '').trim();
    targetEl.className = flag ? `${className} ${clsName}` : className;
  }

  /**
   * 侧栏只保留一套语义 token 皮肤（data-theme="light"）。
   *
   * pure-admin 原来的 8 套配色会在选色时同时改写 `--el-color-primary`，
   * 与 @free-code/ui 的 tokenCatalog 抢同一个变量，导致按钮主色跟着侧栏变。
   * 现在主色只由 themeState 从 catalog 注入，侧栏跟随 `--background-color` /
   * `--foreground-color-*` 自动适配明暗。
   */
  function setLayoutThemeColor(_isClick = true) {
    layoutTheme.value.theme = 'light';
    document.documentElement.setAttribute('data-theme', 'light');
    $storage.layout = {
      layout: layout.value,
      theme: 'light',
      darkMode: dataTheme.value,
      sidebarStatus: $storage.layout?.sidebarStatus,
      epThemeColor: $storage.layout?.epThemeColor,
      themeColor: 'light',
      overallStyle: overallStyle.value,
    };
  }

  /** 浅色、深色整体风格切换 */
  function dataThemeChange(overall?: string) {
    overallStyle.value = overall;
    setLayoutThemeColor(false);
    document.documentElement.classList.toggle('dark', dataTheme.value);
  }

  /** 清空缓存并返回登录页 */
  function onReset() {
    removeToken();
    storageLocal().clear();
    const { Grey, Weak, MultiTagsCache, Layout } = getConfig();
    useAppStoreHook().setLayout(Layout);
    useMultiTagsStoreHook().multiTagsCacheChange(MultiTagsCache);
    toggleClass(Grey, 'html-grey', document.querySelector('html'));
    toggleClass(Weak, 'html-weakness', document.querySelector('html'));
    document.documentElement.setAttribute('data-theme', 'light');
    router.push('/login');
    useMultiTagsStoreHook().handleTags('equal', [...routerArrays]);
    resetRouter();
  }

  return {
    body,
    dataTheme,
    overallStyle,
    layoutTheme,
    onReset,
    toggleClass,
    dataThemeChange,
    setLayoutThemeColor,
  };
}
