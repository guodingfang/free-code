import { computed, onMounted, reactive, ref, type CSSProperties } from 'vue';
import { responsiveStorageNameSpace } from '@/config';
import { useSettingStoreHook } from '@/store/modules/settings';
import { useMultiTagsStoreHook } from '@/store/modules/multiTags';
import { storageLocal } from '@pureadmin/utils';
import type { tagsViewsType } from '../../types';
import Fullscreen from '~icons/ri/fullscreen-fill';
import CloseAllTags from '~icons/ri/subtract-line';
import CloseOtherTags from '~icons/ri/text-spacing';
import CloseRightTags from '~icons/ri/text-direction-l';
import CloseLeftTags from '~icons/ri/text-direction-r';
import RefreshRight from '~icons/ep/refresh-right';
import Close from '~icons/ep/close';

/** 标签页面板的状态：位置、滚动、显示模式与右键菜单项 */
export function useTagState() {
  const pureSetting = useSettingStoreHook();

  const buttonTop = ref(0);
  const buttonLeft = ref(0);
  const translateX = ref(0);
  const visible = ref(false);
  const activeIndex = ref(-1);
  // 当前右键选中的路由信息
  const currentSelect = ref({});
  const isScrolling = ref(false);

  /** 显示模式，默认灵动模式 */
  const showModel = ref(
    storageLocal().getItem<StorageConfigs>(`${responsiveStorageNameSpace()}configure`)?.showModel || 'smart',
  );
  /** 是否隐藏标签页，默认显示 */
  const showTags =
    ref(storageLocal().getItem<StorageConfigs>(`${responsiveStorageNameSpace()}configure`).hideTabs) ?? ref('false');
  const multiTags: any = computed(() => {
    return useMultiTagsStoreHook().multiTags;
  });

  const tagsViews = reactive<Array<tagsViewsType>>([
    {
      icon: RefreshRight,
      text: '重新加载',
      divided: false,
      disabled: false,
      show: true,
    },
    {
      icon: Close,
      text: '关闭当前标签页',
      divided: false,
      disabled: multiTags.value.length > 1 ? false : true,
      show: true,
    },
    {
      icon: CloseLeftTags,
      text: '关闭左侧标签页',
      divided: true,
      disabled: multiTags.value.length > 1 ? false : true,
      show: true,
    },
    {
      icon: CloseRightTags,
      text: '关闭右侧标签页',
      divided: false,
      disabled: multiTags.value.length > 1 ? false : true,
      show: true,
    },
    {
      icon: CloseOtherTags,
      text: '关闭其他标签页',
      divided: true,
      disabled: multiTags.value.length > 2 ? false : true,
      show: true,
    },
    {
      icon: CloseAllTags,
      text: '关闭全部标签页',
      divided: false,
      disabled: multiTags.value.length > 1 ? false : true,
      show: true,
    },
    {
      icon: Fullscreen,
      text: '内容区全屏',
      divided: true,
      disabled: false,
      show: true,
    },
  ]);

  const getTabStyle = computed((): CSSProperties => {
    return {
      transform: `translateX(${translateX.value}px)`,
      transition: isScrolling.value ? 'none' : 'transform 0.5s ease-in-out',
    };
  });

  const getContextMenuStyle = computed((): CSSProperties => {
    return { left: buttonLeft.value + 'px', top: buttonTop.value + 'px' };
  });

  onMounted(() => {
    if (!showModel.value) {
      const configure = storageLocal().getItem<StorageConfigs>(`${responsiveStorageNameSpace()}configure`);
      configure.showModel = 'card';
      storageLocal().setItem(`${responsiveStorageNameSpace()}configure`, configure);
    }
  });

  return {
    pureSetting,
    buttonTop,
    buttonLeft,
    translateX,
    visible,
    activeIndex,
    currentSelect,
    isScrolling,
    showModel,
    showTags,
    multiTags,
    tagsViews,
    getTabStyle,
    getContextMenuStyle,
  };
}
