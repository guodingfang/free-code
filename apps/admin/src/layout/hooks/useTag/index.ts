import { getCurrentInstance, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Close from '~icons/ep/close';
import { createContentFullScreen, createTagActiveChecks, createTagInteractions } from './actions';
import { useTagState } from './state';

export function useTags() {
  const route = useRoute();
  const router = useRouter();
  const instance = getCurrentInstance();
  const tagState = useTagState();
  const tagActiveChecks = createTagActiveChecks(route);
  const tagInteractions = createTagInteractions({
    instance,
    showModel: tagState.showModel,
    activeIndex: tagState.activeIndex,
  });
  const onContentFullScreen = createContentFullScreen(tagState.pureSetting);

  const closeMenu = () => {
    tagState.visible.value = false;
  };

  return {
    Close,
    route,
    router,
    visible: tagState.visible,
    showTags: tagState.showTags,
    instance,
    multiTags: tagState.multiTags,
    showModel: tagState.showModel,
    tagsViews: tagState.tagsViews,
    buttonTop: tagState.buttonTop,
    buttonLeft: tagState.buttonLeft,
    translateX: tagState.translateX,
    isFixedTag: tagActiveChecks.isFixedTag,
    pureSetting: tagState.pureSetting,
    activeIndex: tagState.activeIndex,
    getTabStyle: tagState.getTabStyle,
    isScrolling: tagState.isScrolling,
    iconIsActive: tagActiveChecks.iconIsActive,
    linkIsActive: tagActiveChecks.linkIsActive,
    currentSelect: tagState.currentSelect,
    scheduleIsActive: tagActiveChecks.scheduleIsActive,
    getContextMenuStyle: tagState.getContextMenuStyle,
    closeMenu,
    onMounted,
    ...tagInteractions,
    onContentFullScreen,
  };
}
