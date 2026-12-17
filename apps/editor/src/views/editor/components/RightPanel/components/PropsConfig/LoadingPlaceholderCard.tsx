import { computed, defineComponent } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import { useEditorStore, usePageStore } from '@free-code/store';
import {
  resolveComponentLoadingPlaceholderConfig,
  resolveLoadingPlaceholderConfig,
  usesNativeLoadingState,
  type ComponentLoadingPlaceholderOverride,
  type LoadingPlaceholderMode,
} from '@free-code/types';
import { isFormFieldComponentType } from '@free-code/components/core';
import { Field, Title } from '../common';

const stackClass = 'flex flex-col gap-2 px-4 mb-3';

const MODE_LABEL: Record<LoadingPlaceholderMode, string> = {
  skeleton: '骨架屏',
  loading: 'loading',
};

/** 组件级加载占位：字段缺省时跟随页面设置 */
export default defineComponent({
  name: 'PropsConfigLoadingPlaceholderCard',
  setup() {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();
    const selectedType = computed(() => editorStore.selectElementMap?.type);
    const override = computed(() => editorStore.selectElementMap?.config?.loadingPlaceholder);
    const pagePlaceholder = computed(() => resolveLoadingPlaceholderConfig(pageStore.config?.props));
    const nativeLoading = computed(() => usesNativeLoadingState(selectedType.value));
    const formField = computed(() => isFormFieldComponentType(selectedType.value));
    const effective = computed(() =>
      resolveComponentLoadingPlaceholderConfig(pageStore.config?.props, override.value, {
        nativeDefaultMode: nativeLoading.value,
        pageDefaultApplies: !formField.value,
      }),
    );
    const defaultMode = computed(
      () =>
        resolveComponentLoadingPlaceholderConfig(pageStore.config?.props, null, {
          nativeDefaultMode: nativeLoading.value,
          pageDefaultApplies: !formField.value,
        }).mode,
    );
    const inheritedEnabled = computed(() => !formField.value && pagePlaceholder.value.enabled);
    const enabledValue = computed<'inherit' | 'on' | 'off'>(() => {
      const enabled = override.value?.enabled;
      if (enabled === undefined) return 'inherit';
      return enabled ? 'on' : 'off';
    });
    const modeValue = computed<'inherit' | LoadingPlaceholderMode>(() => override.value?.mode ?? 'inherit');

    const commit = (next: ComponentLoadingPlaceholderOverride) => {
      const id = editorStore.selectedElement?.id;
      if (!id) return;
      const cleaned: ComponentLoadingPlaceholderOverride = {};
      if (typeof next.enabled === 'boolean') cleaned.enabled = next.enabled;
      if (next.mode === 'skeleton' || next.mode === 'loading') cleaned.mode = next.mode;
      editorStore.setElementLoadingPlaceholder(id, Object.keys(cleaned).length ? cleaned : undefined);
    };

    const changeEnabled = (value: string) => {
      const next = { ...(override.value || {}) };
      if (value === 'on') next.enabled = true;
      else if (value === 'off') next.enabled = false;
      else delete next.enabled;
      commit(next);
    };

    const changeMode = (value: string) => {
      const next = { ...(override.value || {}) };
      if (value === 'skeleton' || value === 'loading') next.mode = value;
      else delete next.mode;
      commit(next);
    };

    return () => {
      return (
        <>
          <Title label="加载占位" />
          <div class={stackClass}>
            <Field
              label="加载时显示"
              note="缺省跟随页面设置"
              hint={
                formField.value
                  ? '表单输入类组件选项加载时不遮挡输入框，默认关闭；选「开启」可强制显示加载占位'
                  : `默认：${inheritedEnabled.value ? '开启' : '关闭'}（${MODE_LABEL[defaultMode.value]}）`
              }
            >
              <ElSelect modelValue={enabledValue.value} onUpdate:modelValue={changeEnabled} style={{ width: '100%' }}>
                <ElOption label={`跟随页面设置（${inheritedEnabled.value ? '开启' : '关闭'}）`} value="inherit" />
                <ElOption label="开启" value="on" />
                <ElOption label="关闭" value="off" />
              </ElSelect>
            </Field>
            {effective.value.enabled ? (
              <Field label="占位样式" note="缺省跟随页面设置">
                <ElSelect modelValue={modeValue.value} onUpdate:modelValue={changeMode} style={{ width: '100%' }}>
                  <ElOption label={`跟随默认（${MODE_LABEL[defaultMode.value]}）`} value="inherit" />
                  <ElOption label="骨架屏" value="skeleton" />
                  <ElOption label="loading" value="loading" />
                </ElSelect>
              </Field>
            ) : null}
          </div>
        </>
      );
    };
  },
});
