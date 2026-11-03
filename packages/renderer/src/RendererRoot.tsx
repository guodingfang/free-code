import { defineComponent, PropType, watchEffect } from 'vue';
import type {
  ComItemType,
  ComponentEntryType,
  ApiDefinition,
  ModuleItem,
  PageVariable,
  PageDictRef,
  PageConfigProps,
  StyleSet,
  StyleSetMode,
} from '@free-code/types';
import { FreeRender } from '@free-code/components';
import type { ComponentLoader, ComponentConfig } from '@free-code/components';
import { ThemeProvider } from '@free-code/ui/src/Themes/ThemeProvider';
import { usePageStore, useDictStore } from '@free-code/store';

export default defineComponent({
  props: {
    elements: { type: Array as PropType<ComItemType[]>, default: () => [] },
    elementsMap: { type: Object as PropType<Record<string, ComponentEntryType>>, default: () => ({}) },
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
  },
  setup(props) {
    const pageStore = usePageStore();
    if (props.module?.id) pageStore.setModuleContext(String(props.module.id), props.module);
    pageStore.setConfigProps(props.config?.props || {});
    if (props.variables.length) pageStore.setVariables(props.variables);
    if (Object.keys(props.apis).length) pageStore.setApis(props.apis);
    if (props.dicts.length) {
      void useDictStore().resolveReferences(props.dicts);
    }
    watchEffect(() => {
      pageStore.setElements(props.elements, props.elementsMap);
    });

    return () => (
      <ThemeProvider
        mode={props.mode}
        styleSets={props.styleSets}
        styleSetIds={props.styleSetIds}
        tokens={props.baseTokens}
        applyToRoot={props.applyThemeToRoot}
      >
        <FreeRender
          elements={props.elements}
          elementsMap={props.elementsMap}
          registry={props.registry}
          effectsEnabled={props.effectsEnabled}
          renderThemeScope={(styleSetId, content, key) => (
            <ThemeProvider key={key} styleSetIds={[styleSetId]}>
              {content}
            </ThemeProvider>
          )}
        />
      </ThemeProvider>
    );
  },
});
