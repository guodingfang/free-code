import { computed, defineComponent, ref, type PropType } from 'vue';
import { ElButton, ElDialog, ElDrawer } from 'element-plus';
import { get, set } from 'lodash-es';
import { FreeRender, buildEventHandlers } from '@free-code/components/core';
import type { ComponentLoader, ComponentConfig } from '@free-code/components/core';
import { useDataStore, useVariableStore } from '@free-code/store';
import type { PageOverlay } from '@free-code/types';

const footerCss = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '8px',
} as const;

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
          modelValue={visible.value}
          title={overlay.title}
          width={overlay.width || '640px'}
          top="15vh"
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
