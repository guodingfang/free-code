import { computed, defineComponent, inject, ref, type PropType } from 'vue';
import { css } from '@emotion/css';
import { ElButton, ElDialog, ElDrawer } from 'element-plus';
import { get, set } from 'lodash-es';
import { FreeRender, buildEventHandlers } from '@free-code/components/core';
import type { ComponentLoader, ComponentConfig } from '@free-code/components/core';
import { useDataStore, useVariableStore } from '@free-code/store';
import { THEME_POPPER_CLASS_KEY, type PageOverlay } from '@free-code/types';

const footerCss = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '8px',
  borderTop: '1px solid var(--border-color-light)',
  paddingTop: '20px',
});

/**
 * 弹框外观：与 `@free-code/ui` 的 Dialog（源自 sichuan 项目的 common/Dialog）保持同一套视觉，
 * 但颜色全部走主题 token —— 渲染器要同时支持深浅色，照抄那套浅色渐变会在深色下变成白底。
 */
const dialogCss = css({
  /**
   * 所有规则都挂在 `&.el-dialog` 下：EP 的 `.el-dialog` 与本组件类名权重相同，
   * 而 EP 样式表在 Emotion 之后加载，平权重会输给它（圆角被打回 4px）。
   * 加一层元素类把权重提到 0,2,0 才稳定。
   */
  '&.el-dialog': {
    background: 'var(--background-color)',
    // 圆角与内边距走 EP 自己的变量，和上面的权重问题一起解决
    '--el-dialog-border-radius': '10px',
    '--el-dialog-padding-primary': '20px',
    borderRadius: '10px',
    border: '1px solid var(--border-color)',
    boxShadow: 'var(--shadow-lg)',
    padding: '20px !important',
    // 长表格不能把弹框顶出视口：超出由正文滚动
    display: 'flex',
    flexDirection: 'column',
    maxHeight: '85dvh',
  },
  '&.el-dialog .el-dialog__header': {
    flexShrink: '0',
    padding: '0',
    marginRight: '0',
  },
  '&.el-dialog .el-dialog__title': {
    fontSize: '18px',
    color: 'var(--foreground-color-emphasis)',
    fontWeight: 600,
  },
  '&.el-dialog .el-dialog__headerbtn': {
    top: '16px',
    right: '16px',
  },
  '&.el-dialog .el-dialog__headerbtn .el-dialog__close': {
    fontSize: '24px',
    color: 'var(--foreground-color-secondary)',
  },
  '&.el-dialog .el-dialog__headerbtn:hover .el-dialog__close': {
    color: 'var(--primary-color)',
  },
  '&.el-dialog .el-dialog__body': {
    flex: '1 1 auto',
    minHeight: '0',
    overflow: 'auto',
    padding: '16px 0 0 0',
    color: 'var(--foreground-color)',
  },
  '&.el-dialog .el-dialog__footer': {
    flexShrink: '0',
    padding: '0',
  },
});

const OverlayItem = defineComponent({
  name: 'OverlayItem',
  props: {
    overlay: { type: Object as PropType<PageOverlay>, required: true },
    registry: {
      type: Object as PropType<
        Partial<{ components: Record<string, ComponentLoader>; configs: Record<string, ComponentConfig> }>
      >,
      default: () => ({}),
    },
    effectsEnabled: { type: Boolean, default: true },
    renderThemeScope: { type: Function as PropType<any>, default: null },
  },
  setup(props) {
    const variableStore = useVariableStore();
    const dataStore = useDataStore();
    /**
     * 弹框 / 抽屉是 appendToBody：脱离 `[data-theme-scope]` 后读不到主题变量，
     * 背景、边框与内部表格颜色会丢（面板直接透明）。挂上 Provider 下发的弹层作用域 class 补回变量。
     */
    const themePopperClass = inject(THEME_POPPER_CLASS_KEY, '');
    const closeReason = ref('close');
    const visible = computed({
      get: () => (props.overlay.visibleVar ? Boolean(get(variableStore.values, props.overlay.visibleVar)) : false),
      set: (value: boolean) => {
        if (props.overlay.visibleVar) set(variableStore.values, props.overlay.visibleVar, value);
      },
    });
    const handlers = buildEventHandlers(props.overlay.config?.events, dataStore);
    const config = computed(() => props.overlay.config || {});

    const close = (reason: string) => {
      closeReason.value = reason;
      visible.value = false;
    };
    const cancel = () => {
      handlers.onCancel?.({ overlayId: props.overlay.id, kind: props.overlay.kind });
      close('cancel');
    };
    const confirm = async () => {
      await handlers.onConfirm?.({ overlayId: props.overlay.id, kind: props.overlay.kind });
      if (config.value.closeOnConfirm !== false) close('confirm');
    };
    const onClosed = () => {
      handlers.onClose?.({ overlayId: props.overlay.id, kind: props.overlay.kind, reason: closeReason.value });
    };
    const onOpened = () => {
      handlers.onOpen?.({ overlayId: props.overlay.id, kind: props.overlay.kind });
    };

    return () => {
      const overlay = props.overlay;
      const showFooter = config.value.showFooter !== false;
      // 内容只在打开时挂载：关着的弹框不触发内部接口 autoLoad，也避免首屏渲染所有弹层
      const content = visible.value ? (
        <FreeRender
          elements={overlay.elements}
          elementsMap={overlay.elementsMap}
          registry={props.registry}
          effectsEnabled={props.effectsEnabled}
          renderThemeScope={props.renderThemeScope}
        />
      ) : null;
      const footer = showFooter ? (
        <div style={footerCss}>
          <ElButton onClick={cancel}>{config.value.cancelText || '取消'}</ElButton>
          <ElButton type="primary" onClick={confirm}>
            {config.value.confirmText || '确定'}
          </ElButton>
        </div>
      ) : null;

      if (overlay.kind === 'drawer') {
        return (
          <ElDrawer
            class={themePopperClass || undefined}
            modelValue={visible.value}
            title={overlay.title}
            direction={overlay.direction || 'rtl'}
            size={overlay.height || '40%'}
            zIndex={overlay.zIndex}
            closeOnClickModal={config.value.closeOnClickModal === true}
            closeOnPressEscape={config.value.closeOnPressEscape !== false}
            destroyOnClose={config.value.destroyOnClose === true}
            appendToBody
            onUpdate:modelValue={(value: boolean) => (visible.value = value)}
            onOpen={onOpened}
            onClosed={onClosed}
          >
            {{
              default: () => content,
              footer: showFooter ? () => footer : undefined,
            }}
          </ElDrawer>
        );
      }

      return (
        <ElDialog
          class={themePopperClass ? `${dialogCss} ${themePopperClass}` : dialogCss}
          modelValue={visible.value}
          title={overlay.title}
          width={overlay.width || '640px'}
          top="10vh"
          zIndex={overlay.zIndex}
          modal
          closeOnClickModal={config.value.closeOnClickModal === true}
          closeOnPressEscape={config.value.closeOnPressEscape !== false}
          destroyOnClose={config.value.destroyOnClose === true}
          appendToBody
          onUpdate:modelValue={(value: boolean) => (visible.value = value)}
          onOpen={onOpened}
          onClosed={onClosed}
        >
          {{
            default: () => content,
            footer: showFooter ? () => footer : undefined,
          }}
        </ElDialog>
      );
    };
  },
});

/** 页面级弹框/抽屉宿主：按变量挂载独立 overlay 树，和主页面结构隔离。 */
export default defineComponent({
  name: 'OverlayHost',
  props: {
    overlays: { type: Array as PropType<PageOverlay[]>, default: () => [] },
    registry: {
      type: Object as PropType<
        Partial<{ components: Record<string, ComponentLoader>; configs: Record<string, ComponentConfig> }>
      >,
      default: () => ({}),
    },
    effectsEnabled: { type: Boolean, default: true },
    renderThemeScope: { type: Function as PropType<any>, default: null },
  },
  setup(props) {
    return () => (
      <>
        {(props.overlays || []).map((overlay) => (
          <OverlayItem
            key={overlay.id}
            overlay={overlay}
            registry={props.registry}
            effectsEnabled={props.effectsEnabled}
            renderThemeScope={props.renderThemeScope}
          />
        ))}
      </>
    );
  },
});
