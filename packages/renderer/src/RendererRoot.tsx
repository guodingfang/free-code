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
    // 页面归属模块详情（GET /modules/detail，调用方预取）。渲染器不自己请求，
    // 只把它带进 store：L1 拦截器 + 多环境配置（envs）都必须在首屏请求发出前就位。
    module: { type: Object as PropType<ModuleItem | null>, default: null },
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
    // syncApis 只登记定义并排一个「挂载后按页面接口顺序串行加载」的队列（data.ts 的
    // scheduleAutoLoad）；FreeRender 再对引用的 apiId 幂等 ensureLoaded，autoLoad 的同样归队列。
    const pageStore = usePageStore();
    // 顺序有讲究：**先**同步模块上下文 / 请求配置 / 变量，**再**同步数据源。
    // 队列真正发请求时，assembleRequest（模块 envs 的地址映射、超时、请求头）与拦截器表达式
    //（含模块 L1 / 页面级 setHeader 的 {{ vars.xxx }}）读的就是此处写入的
    // moduleEnvs / moduleInterceptors / requestConfig / vars；
    // 反过来的话，首屏这批请求会拿不到模块环境地址、apiPrefix / env / timeout / 拦截器 / 变量。
    // 另外 setConfigProps 在拦截器变化时会重放已加载数据源，此时 states 还是空的，正好不会重复发一轮。
    if (props.module?.id) pageStore.setModuleContext(String(props.module.id), props.module);
    pageStore.setConfigProps(props.config?.props || {});
    if (props.variables.length) pageStore.setVariables(props.variables);
    if (Object.keys(props.apis).length) pageStore.setApis(props.apis);
    // 页面字典：本地 / 快照直接写入条目；纯引用按来源模块解析。
    // 不要逐个调 ensureLoaded —— `/dicts/list` 没有 dictType 过滤条件，按 type 单查会拿到
    // 全局第一条（错误的字典），预览里绑定的选项就会串成别的字典。
    if (props.dicts.length) {
      void useDictStore().resolveReferences(props.dicts);
    }
    // 元素配置写回：分页这类组件把「传入值」的变化写回**原始** config（见 Pagination.writeBack），
    // 编辑器画布读的是 pageStore，渲染器只有 props。这里把同一份 elements / elementsMap
    // 对象引用交给 store —— 不复制、不归一，组件写回与上游页数据是同一个对象。
    // 不走 setPageData：引用解析 / 变量播种 / 自动加载排队在渲染器里各由 props 完成。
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
