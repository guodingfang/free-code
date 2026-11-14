import { defineAsyncComponent, defineComponent, PropType, watchEffect } from 'vue';
import type {
  ComItemType,
  ComponentEntryType,
  ApiDefinition,
  ModuleItem,
  PageOverlay,
  PageVariable,
  PageDictRef,
  PageConfigProps,
  StyleSet,
  StyleSetMode,
} from '@free-code/types';
import { FreeRender } from '@free-code/components/core';
import type { ComponentLoader, ComponentConfig } from '@free-code/components/core';
import { ThemeProvider } from '@free-code/ui/src/Themes/ThemeProvider';
import { usePageStore, useDictStore } from '@free-code/store';
import { useRuntimeSort } from './runtime-sort/useRuntimeSort';
import OverlayHost from './OverlayHost';

// 关闭的页面不加载抽屉：入口只有开启排序的页面才需要
const RuntimeSortDock = defineAsyncComponent(() => import('./runtime-sort/RuntimeSortDock'));

export default defineComponent({
  props: {
    elements: { type: Array as PropType<ComItemType[]>, default: () => [] },
    elementsMap: { type: Object as PropType<Record<string, ComponentEntryType>>, default: () => ({}) },
    overlays: { type: Array as PropType<PageOverlay[]>, default: () => [] },
    registry: {
      type: Object as PropType<
        Partial<{ components: Record<string, ComponentLoader>; configs: Record<string, ComponentConfig> }>
      >,
      default: () => ({}),
    },
    apis: { type: Object as PropType<Record<string, ApiDefinition>>, default: () => ({}) },
    variables: { type: Array as PropType<PageVariable[]>, default: () => [] },
    dicts: { type: Array as PropType<PageDictRef[]>, default: () => [] },
    config: {
      type: Object as PropType<{ props?: PageConfigProps } & Record<string, any>>,
      default: () => ({}),
    },
    module: { type: Object as PropType<ModuleItem | null>, default: null },
    styleSets: { type: Array as PropType<StyleSet[]>, default: undefined },
    styleSetIds: { type: Array as PropType<string[]>, default: undefined },
    mode: { type: String as PropType<StyleSetMode>, default: undefined },
    baseTokens: { type: Object as PropType<Partial<Record<string, string>>>, default: undefined },
    applyThemeToRoot: { type: Boolean, default: true },
    effectsEnabled: { type: Boolean, default: true },
    /** 页面身份 + 环境拼成本地覆盖的存储 key；缺 pageId 时只做内存调整 */
    pageId: { type: String, default: undefined },
    pageEnv: { type: String, default: undefined },
  },
  setup(props) {
    const pageStore = usePageStore();
    const runtimeSort = useRuntimeSort({
      get elements() {
        return props.elements;
      },
      get elementsMap() {
        return props.elementsMap;
      },
      get config() {
        return props.config;
      },
      get pageId() {
        return props.pageId;
      },
      get pageEnv() {
        return props.pageEnv;
      },
      get registry() {
        return props.registry;
      },
    });
    if (props.module?.id) pageStore.setModuleContext(String(props.module.id), props.module);
    pageStore.setConfigProps(props.config?.props || {});
    if (props.variables.length) pageStore.setVariables(props.variables);
    if (Object.keys(props.apis).length) pageStore.setApis(props.apis);
    if (props.dicts.length) {
      void useDictStore().resolveReferences(props.dicts);
    }
    watchEffect(() => {
      pageStore.setElements(runtimeSort.layoutElements.value, runtimeSort.layoutElementsMap.value);
    });

    const renderThemeScope = (styleSetId: string, content: any, key: any) => (
      <ThemeProvider key={key} styleSetIds={[styleSetId]}>
        {content}
      </ThemeProvider>
    );

    return () => (
      <ThemeProvider
        mode={props.mode}
        styleSets={props.styleSets}
        styleSetIds={props.styleSetIds}
        tokens={props.baseTokens}
        applyToRoot={props.applyThemeToRoot}
      >
        <FreeRender
          elements={runtimeSort.layoutElements.value}
          elementsMap={runtimeSort.layoutElementsMap.value}
          registry={props.registry}
          effectsEnabled={props.effectsEnabled}
          renderThemeScope={renderThemeScope}
        />
        <OverlayHost
          overlays={props.overlays}
          registry={props.registry}
          effectsEnabled={props.effectsEnabled}
          renderThemeScope={renderThemeScope}
        />
        {runtimeSort.enabled.value && runtimeSort.outline.value.hasSortableList ? (
          <RuntimeSortDock
            key={`${props.pageId ?? ''}:${props.pageEnv ?? ''}`}
            scope={runtimeSort.scope.value}
            outline={runtimeSort.outline.value}
            status={runtimeSort.status.value}
            canUndo={runtimeSort.canUndo.value}
            hasOverride={runtimeSort.hasOverride.value}
            moveElement={runtimeSort.moveElement}
            moveByOffset={runtimeSort.moveByOffset}
            undo={runtimeSort.undo}
            reset={runtimeSort.reset}
          />
        ) : null}
      </ThemeProvider>
    );
  },
});
