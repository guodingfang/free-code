import { computed, defineComponent, onBeforeUnmount, onMounted, ref, type PropType } from 'vue';
import { cx } from '@emotion/css';
import type { RuntimeSortScope } from '@free-code/types';
import { SlidersHorizontal, Undo2, X } from '@free-code/icons';
import type { RuntimeSortSaveStatus } from './useRuntimeSort';
import type { RuntimeSortMoveTarget, SortOutline } from './layout';
import SiblingSortView from './SiblingSortView';
import FlexibleSortView from './FlexibleSortView';
import {
  bodyClass,
  drawerClass,
  fabClass,
  fabLabelClass,
  footerClass,
  footerGroupClass,
  headerClass,
  iconButtonClass,
  primaryButtonClass,
  scopeHintClass,
  statusClass,
  statusWarningClass,
  textButtonClass,
  titleClass,
} from './styles';

/**
 * 访客侧入口：右下角悬浮按钮 + 右侧抽屉。
 *
 * 抽屉刻意不加遮罩也不 Teleport：拖动时要能看到页面实时变化，
 * 且 micro 下 applyThemeToRoot=false 的 token 只作用在树内。
 */
export default defineComponent({
  name: 'RuntimeSortDock',
  props: {
    scope: { type: String as PropType<RuntimeSortScope>, required: true },
    outline: { type: Object as PropType<SortOutline>, required: true },
    status: { type: String as PropType<RuntimeSortSaveStatus>, required: true },
    canUndo: { type: Boolean, default: false },
    hasOverride: { type: Boolean, default: false },
    moveElement: {
      type: Function as PropType<(id: string, target: RuntimeSortMoveTarget) => boolean>,
      required: true,
    },
    moveByOffset: { type: Function as PropType<(id: string, direction: -1 | 1) => boolean>, required: true },
    undo: { type: Function as PropType<() => void>, required: true },
    reset: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const open = ref(false);

    const scopeHint = computed(() =>
      props.scope === 'flexible'
        ? '自由调整：可以把组件拖到其他容器或插槽'
        : '同层级调整：只改变同一容器内组件的先后顺序',
    );

    const statusText = computed(() => {
      if (props.status === 'memory') return '存储不可用，本次调整仅当前页面有效';
      if (props.status === 'saved') return '已保存到本机';
      return props.hasOverride ? '' : '当前为页面原始顺序';
    });

    const close = () => {
      open.value = false;
    };

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open.value) close();
    };

    onMounted(() => window.addEventListener('keydown', onKeydown));
    onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

    return () => (
      <>
        {open.value ? null : (
          <button
            type="button"
            class={fabClass}
            title="调整布局"
            aria-label="调整布局"
            aria-expanded="false"
            onClick={() => (open.value = true)}
          >
            <SlidersHorizontal size={16} />
            <span class={fabLabelClass}>调整布局</span>
          </button>
        )}

        {open.value ? (
          <aside class={drawerClass} role="dialog" aria-modal="false" aria-label="调整布局">
            <header class={headerClass}>
              <div>
                <span class={titleClass}>调整布局</span>
                <span class={scopeHintClass}>{scopeHint.value}</span>
              </div>
              <button type="button" class={iconButtonClass} title="关闭" aria-label="关闭" onClick={close}>
                <X size={16} />
              </button>
            </header>

            <div class={bodyClass}>
              {props.scope === 'flexible' ? (
                <FlexibleSortView
                  outline={props.outline}
                  moveElement={props.moveElement}
                  moveByOffset={props.moveByOffset}
                />
              ) : (
                <SiblingSortView
                  outline={props.outline}
                  moveElement={props.moveElement}
                  moveByOffset={props.moveByOffset}
                />
              )}
            </div>

            <footer class={footerClass}>
              <div class={footerGroupClass}>
                <button type="button" class={textButtonClass} disabled={!props.canUndo} onClick={props.undo}>
                  <Undo2 size={13} />
                  撤销
                </button>
                <button type="button" class={textButtonClass} disabled={!props.hasOverride} onClick={props.reset}>
                  恢复默认
                </button>
              </div>
              <div class={footerGroupClass}>
                <span class={cx(statusClass, props.status === 'memory' ? statusWarningClass : '')}>
                  {statusText.value}
                </span>
                <button type="button" class={primaryButtonClass} onClick={close}>
                  完成
                </button>
              </div>
            </footer>
          </aside>
        ) : null}
      </>
    );
  },
});
