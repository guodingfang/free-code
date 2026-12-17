import { defineComponent, PropType, watch, watchEffect, withDirectives } from 'vue';
import type { VNode } from 'vue';
import type { ComItemType, ComponentEntryType, ComponentSlotDef, DisplayOverride } from '@free-code/types';
import { omit } from 'lodash-es';
import { useDataStore, useDictStore, usePageStore } from '@free-code/store';
import { resolveConfig, collectApiIds, collectDictTypes } from './resolveConfig';
import { resolveElementLoadingPlaceholder, vLoadingPlaceholder } from './loadingPlaceholder';
import { createConfigCache } from './configCache';
import { buildEventHandlers } from '../events/dispatcher';
import { vEffect } from '../Effects';
import {
  componentRegistry,
  configRegistry,
  createRegistryResolver,
  type ComponentConfig,
  type ComponentLoader,
} from './registry';

// 未注册 type 每个只告警一次，避免重渲染刷屏
const warnedTypes = new Set<string>();

/**
 * 核心渲染引擎：递归渲染 elements 树，Editor / Renderer 共用；组件走 type → 异步 loader。
 */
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
    effectsEnabled: { type: Boolean, default: true },
    /** 元素级样式集作用域包装器；FreeRender 不依赖 @free-code/ui，由调用方注入 ThemeProvider */
    renderThemeScope: {
      type: Function as PropType<(styleSetId: string, content: VNode, key: string) => VNode>,
      default: undefined,
    },
    /**
     * 外部展示覆盖（运行时排序条的访客调整）。
     *
     * 合并进 `config.displayOverride` 后由 `resolveConfig` 在**结构脚本之后**应用 ——
     * 直接改 `config.props.columns / grids` 会被脚本产出整体覆盖，脚本启用时等于没改。
     */
    displayOverrideOf: {
      type: Function as PropType<(elementId: string) => DisplayOverride | undefined>,
      default: undefined,
    },
  },
  setup(props) {
    const dataStore = useDataStore();
    const dictStore = useDictStore();
    const pageStore = usePageStore();

    const { resolveComponent, resolveConfig: resolveComponentConfig } = createRegistryResolver(
      { ...componentRegistry, ...(props.registry?.components || {}) },
      { ...configRegistry, ...(props.registry?.configs || {}) },
    );

    watchEffect(() => {
      collectApiIds(props.elements, props.elementsMap).forEach((id) => dataStore.ensureLoaded(id));
      collectDictTypes(props.elements, props.elementsMap).forEach((dictType) => dictStore.ensureLoaded(dictType));
    });

    // 每元素一个 config computed：见 configCache.ts 的说明。读取发生在 renderElement 内，
    // 依赖因此落在当前渲染它的 effect 上，而不是整棵树的公共 computed。
    const configCache = createConfigCache((elementId) => {
      const entry = props.elementsMap[elementId];
      const view = props.displayOverrideOf?.(elementId);
      if (!entry || !view) return resolveConfig(entry, dataStore);
      // 访客覆盖是最后一层，只在本机生效，不进页面数据
      return resolveConfig({ ...entry, config: { ...entry.config, displayOverride: view } }, dataStore);
    });

    // 结构变化后清掉已删除元素的缓存；未删除的保留，避免无谓重算
    watch(
      () => props.elements,
      (elements) => {
        const ids = new Set<string>();
        const walk = (list: ComItemType[]) => {
          list.forEach((item) => {
            ids.add(item.id);
            if (item.elements?.length) walk(item.elements);
            item.slots?.forEach((slot) => slot.elements?.length && walk(slot.elements));
          });
        };
        walk(elements || []);
        configCache.prune(ids);
      },
    );

    const renderElement = (element: ComItemType): VNode | null => {
      /**
       * 组件类型优先取结构节点上的 `type`，缺失时回落 `elementsMap`。
       *
       * 结构节点本可以只存 `id` + 子节点（数据全在 map 里），编辑器一直这么用；
       * 但早先由脚本产出的页面可能只写了 id，若这里只认 `element.type`，
       * 渲染端会静默跳过整棵子树（日志只有一条「未注册的组件类型: undefined」）。
       */
      const elementType = element.type ?? props.elementsMap?.[element.id]?.type;
      // JSX 需要 call signature，Vue Component 联合类型在 TSX 下需放宽
      const Component: any = resolveComponent(elementType);
      if (!Component) {
        if (!warnedTypes.has(elementType)) {
          warnedTypes.add(elementType);
          console.warn(`[FreeRender] 未注册的组件类型: ${elementType}`);
        }
        return null;
      }
      const ComponentConfig = resolveComponentConfig(elementType);

      const supportedSlots: ComponentSlotDef[] = [
        { name: 'default', label: '内容', required: true },
        ...((ComponentConfig?.slots || []) as ComponentSlotDef[]).filter((slotDef) => !slotDef.virtual),
      ];

      const getSlotElements = (slotName: string): ComItemType[] => {
        if (slotName === 'default') return element.elements || [];
        return element.slots?.find((slot) => slot.name === slotName)?.elements || [];
      };

      const buildSlots = (): Record<string, () => VNode> => {
        const slotVNodes: Record<string, () => VNode> = {};
        supportedSlots.forEach((slotDef) => {
          slotVNodes[slotDef.name] = () => <>{renderChildren(getSlotElements(slotDef.name))}</>;
        });
        return slotVNodes;
      };

      const config = configCache.get(element.id);
      const entry = props.elementsMap?.[element.id];
      const placeholder = resolveElementLoadingPlaceholder(
        entry ? { ...entry, type: entry.type || elementType } : undefined,
        pageStore.config?.props,
        {
          states: dataStore.states,
          definitions: dataStore.definitions,
          dicts: dictStore.dicts,
        },
      );
      // 通用占位接管 / 占位被关闭时关掉组件自己的 loading，避免两套提示叠在一起
      const displayConfig = placeholder.suppressInternalLoading
        ? { ...config, props: { ...(config.props || {}), loading: false } }
        : config;
      // 挂载型自动加载：用 vnode 钩子而非指令，Fragment/异步组件也生效且不透传 attrs/DOM
      const content = (
        <Component
          key={element.id}
          {...omit(element, ['elements', 'slots'])}
          {...buildEventHandlers(config?.events, dataStore)}
          onVnodeMounted={() => dataStore.markElementMounted(element.id)}
          onVnodeUnmounted={() => dataStore.markElementUnmounted(element.id)}
          config={displayConfig}
          v-slots={buildSlots()}
        />
      );

      // 指令列表必须始终是同一组：Vue 在更新时按位置比对 oldBindings，动态增删会取到 undefined 而抛错
      const visualDirectives: any[] = [
        [vLoadingPlaceholder, { loading: placeholder.visible, mode: placeholder.mode }],
        [vEffect, { effects: config?.effects ?? [], enabled: props.effectsEnabled !== false }],
      ];
      const withEffects = withDirectives(content, visualDirectives);

      return config?.styleSetId && props.renderThemeScope
        ? props.renderThemeScope(config.styleSetId, withEffects, element.id)
        : withEffects;
    };

    const renderChildren = (elements: ComItemType[]): VNode[] =>
      elements.map((element) => renderElement(element)).filter((vNode): vNode is VNode => vNode !== null);

    return () => <>{renderChildren(props.elements)}</>;
  },
});
