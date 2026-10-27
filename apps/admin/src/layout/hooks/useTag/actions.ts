import { computed, unref, type Ref } from 'vue';
import { hasClass, isBoolean, isEqual, toggleClass } from '@pureadmin/utils';

/** 判断标签页应落在 previous / next 哪一个状态 */
export function conditionHandle(route: any, item: any, previous: any, next: any) {
  const currentName = route.name || '';
  const itemName = item.name || '';

  if (isBoolean(route?.meta?.showLink) && route?.meta?.showLink === false) {
    if (Object.keys(route.query).length > 0) {
      return currentName === itemName && isEqual(route.query, item.query) ? previous : next;
    } else {
      return currentName === itemName && isEqual(route.params, item.params) ? previous : next;
    }
  } else {
    return currentName === itemName ? previous : next;
  }
}

/** 标签页的选中态 / 固定态判断 */
export function createTagActiveChecks(route: any) {
  const isFixedTag = computed(() => {
    return (item) => {
      return isBoolean(item?.meta?.fixedTag) && item?.meta?.fixedTag === true;
    };
  });

  const iconIsActive = computed(() => {
    return (item, index) => {
      if (index === 0) return;
      return conditionHandle(route, item, true, false);
    };
  });

  const linkIsActive = computed(() => {
    return (item) => {
      return conditionHandle(route, item, 'is-active', '');
    };
  });

  const scheduleIsActive = computed(() => {
    return (item) => {
      return conditionHandle(route, item, 'schedule-active', '');
    };
  });

  return { isFixedTag, iconIsActive, linkIsActive, scheduleIsActive };
}

interface TagInteractionOptions {
  instance: any;
  showModel: Ref<any>;
  activeIndex: Ref<number>;
}

/** 标签页 hover 动画：进入 / 离开 */
export function createTagInteractions(options: TagInteractionOptions) {
  const { instance, showModel, activeIndex } = options;

  /** 鼠标移入添加激活样式 */
  function onMouseenter(index) {
    if (index) activeIndex.value = index;
    if (unref(showModel) === 'smart') {
      if (hasClass(instance.refs['schedule' + index][0], 'schedule-active')) return;
      toggleClass(true, 'schedule-in', instance.refs['schedule' + index][0]);
      toggleClass(false, 'schedule-out', instance.refs['schedule' + index][0]);
    } else {
      if (hasClass(instance.refs['dynamic' + index][0], 'is-active')) return;
      toggleClass(true, 'card-in', instance.refs['dynamic' + index][0]);
      toggleClass(false, 'card-out', instance.refs['dynamic' + index][0]);
    }
  }

  /** 鼠标移出恢复默认样式 */
  function onMouseleave(index) {
    activeIndex.value = -1;
    if (unref(showModel) === 'smart') {
      if (hasClass(instance.refs['schedule' + index][0], 'schedule-active')) return;
      toggleClass(false, 'schedule-in', instance.refs['schedule' + index][0]);
      toggleClass(true, 'schedule-out', instance.refs['schedule' + index][0]);
    } else {
      if (hasClass(instance.refs['dynamic' + index][0], 'is-active')) return;
      toggleClass(false, 'card-in', instance.refs['dynamic' + index][0]);
      toggleClass(true, 'card-out', instance.refs['dynamic' + index][0]);
    }
  }

  return { onMouseenter, onMouseleave };
}

/** 内容区全屏切换 */
export function createContentFullScreen(pureSetting: any) {
  return () => {
    pureSetting.hiddenSideBar
      ? pureSetting.changeSetting({ key: 'hiddenSideBar', value: false })
      : pureSetting.changeSetting({ key: 'hiddenSideBar', value: true });
  };
}
