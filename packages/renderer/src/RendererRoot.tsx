import { defineComponent, PropType } from 'vue';
import type {
  ComItemType,
  ComponentEntryType,
  ApiDefinition,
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
    // C 层：可注入/覆盖 FreeRender 组件注册表（如只注册某几个组件的小型部署）。
    // 不传时 FreeRender 使用内置全量注册表，行为与之前完全一致。
    registry: {
      type: Object as PropType<
        Partial<{ components: Record<string, ComponentLoader>; configs: Record<string, ComponentConfig> }>
      >,
      default: () => ({}),
    },
    // —— 页面运行时数据（必须同步进 store，dataStore 才有数据源定义）——
    // 页面级数据源（即「页面接口」配置）。不同步则 FreeRender 的 ensureLoaded 查不到定义，
    // 静态数据/接口数据都无法注入组件。
    apis: { type: Object as PropType<Record<string, ApiDefinition>>, default: () => ({}) },
    // 页面变量（供 {{ vars.xxx }} 表达式）
    variables: { type: Array as PropType<PageVariable[]>, default: () => [] },
    // 页面字典引用（供 resolveConfig 字典注入）
    dicts: { type: Array as PropType<PageDictRef[]>, default: () => [] },
    // 页面配置（apiPrefix/env/timeout 等请求级配置）
    config: {
      type: Object as PropType<{ props?: PageConfigProps } & Record<string, any>>,
      default: () => ({}),
    },
    // —— 样式集 / 主题 ——
    styleSets: { type: Array as PropType<StyleSet[]>, default: undefined },
    styleSetIds: { type: Array as PropType<string[]>, default: undefined },
    mode: { type: String as PropType<StyleSetMode>, default: undefined },
    baseTokens: { type: Object as PropType<Partial<Record<string, string>>>, default: undefined },
    /** 根 Provider 默认把主题变量同步到 <html>，供 teleport 弹层继承 */
    applyThemeToRoot: { type: Boolean, default: true },
    /** false 时整页不播放交互效果 */
    effectsEnabled: { type: Boolean, default: true },
  },
  setup(props) {
    // 引导页面运行时：同步数据源/变量/请求配置到 store。
    // syncApis 会对 autoLoad 的数据源立即触发加载；FreeRender 再对引用的 apiId 幂等 ensureLoaded。
    const pageStore = usePageStore();
    // 顺序有讲究：**先**同步请求配置 / 变量，**再**同步数据源。
    // syncApis 会对 autoLoad 的数据源立即发请求，而 assembleRequest 与拦截器表达式
    // （含页面级 setHeader 的 {{ vars.xxx }}）都是在这一刻读 requestConfig / vars 的；
    // 反过来的话，首屏这批请求会拿不到页面配的 apiPrefix / env / timeout / 拦截器 / 变量。
    // 另外 setConfigProps 在拦截器变化时会重放已加载数据源，此时 states 还是空的，正好不会重复发一轮。
    pageStore.setConfigProps(props.config?.props || {});
    if (props.variables.length) pageStore.setVariables(props.variables);
    if (Object.keys(props.apis).length) pageStore.setApis(props.apis);
    // 预加载页面字典：本地 / 快照字典直接写入条目；纯引用按 dictType 从 API 拉取
    if (props.dicts.length) {
      const dictStore = useDictStore();
      props.dicts.forEach((dict) => {
        if (dict.items !== undefined && dict.source?.mode !== 'reference') {
          dictStore.setItems(dict.dictType, dict.items);
        } else {
          dictStore.ensureLoaded(dict.dictType);
        }
      });
    }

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
