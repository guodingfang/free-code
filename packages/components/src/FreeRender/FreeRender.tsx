import { defineComponent, PropType, computed, watchEffect, withDirectives } from 'vue';
import type { VNode } from 'vue';
import type { ComItemType, ComponentEntryType, ComponentSlotDef } from '@free-code/types';
import { omit } from 'lodash-es';
import { useDataStore, useDictStore } from '@free-code/store';
import { resolveConfig, collectApiIds, collectDictTypes } from './resolveConfig';
import { buildEventHandlers } from '../events/dispatcher';
import { vEffect } from '../Effects';
import {
  componentRegistry,
  configRegistry,
  createRegistryResolver,
  type ComponentConfig,
  type ComponentLoader,
} from './registry';

// 每个 type 只告警一次，避免每次重渲染刷屏（未注册 type 属配置错误而非高频事件）
const warnedTypes = new Set<string>();

/**
 * 核心渲染引擎：递归渲染 elements 树
 * Editor 和 Renderer 共用（Editor 在此基础上额外叠加拖放/选中能力）
 *
 * 支持 default 插槽 + 组件 Schema 声明的具名插槽（如 Card 的 header/footer），
 * 与 EditorFreeRender 的插槽解析逻辑保持一致。
 *
 * C 层优化：组件改为「type → 异步 loader 注册表」（registry.ts），配合 plugins 子路径深导入，
 * 把 echarts/vxe 等重依赖拆成独立 chunk 按需加载；不再静态 `import * as Components from '../index'`。
 * 可通过 registry prop 注入/覆盖注册表（RendererRoot 透传，默认内置全量注册表，向后兼容）。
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
    /** false 时整页不播放交互效果（默认 true） */
    effectsEnabled: { type: Boolean, default: true },
    /**
     * 元素级样式集作用域包装器。
     * FreeRender 不依赖 @free-code/ui，由调用方注入 ThemeProvider。
     */
    renderThemeScope: {
      type: Function as PropType<(styleSetId: string, content: VNode, key: string) => VNode>,
      default: undefined,
    },
  },
  setup(props) {
    const dataStore = useDataStore();
    const dictStore = useDictStore();

    // 合并注入注册表：不传时完全等价内置全量注册表（向后兼容）
    const { resolveComponent, resolveConfig: resolveComponentConfig } = createRegistryResolver(
      { ...componentRegistry, ...(props.registry?.components || {}) },
      { ...configRegistry, ...(props.registry?.configs || {}) },
    );

    // 收集组件引用的 apiId / dictType 并触发幂等加载
    watchEffect(() => {
      collectApiIds(props.elements, props.elementsMap).forEach((id) => dataStore.ensureLoaded(id));
      collectDictTypes(props.elements, props.elementsMap).forEach((dictType) => dictStore.ensureLoaded(dictType));
    });

    // id → 解析后的 config（声明式数据注入，响应式）
    const resolvedConfigs = computed(() => {
      const result: Record<string, any> = {};
      Object.values(props.elementsMap).forEach((item) => {
        if (item) result[item.id] = resolveConfig(item, dataStore);
      });
      return result;
    });

    const renderElement = (element: ComItemType): VNode | null => {
      // 与旧实现 `const Component: any = Components[...]` 保持一致：JSX 需要 call signature，
      // Vue 的 Component 联合类型在 TSX 下无法直接作元素，显式放宽。
      const Component: any = resolveComponent(element.type);
      if (!Component) {
        // 未注册 type：行为与现状一致（空渲染），但给出告警便于排查漏注册
        if (!warnedTypes.has(element.type)) {
          warnedTypes.add(element.type);
          console.warn(`[FreeRender] 未注册的组件类型: ${element.type}`);
        }
        return null;
      }
      const ComponentConfig = resolveComponentConfig(element.type);

      // 组件声明的插槽列表（含 default），过滤掉 virtual 条目
      const supportedSlots: ComponentSlotDef[] = [
        { name: 'default', label: '内容', required: true },
        ...((ComponentConfig?.slots || []) as ComponentSlotDef[]).filter((slotDef) => !slotDef.virtual),
      ];

      // 获取某个插槽的子组件数组：default 用 elements，具名插槽用 slots
      const getSlotElements = (slotName: string): ComItemType[] => {
        if (slotName === 'default') return element.elements || [];
        return element.slots?.find((slot) => slot.name === slotName)?.elements || [];
      };

      // 构建 v-slots：每个插槽递归渲染其子组件
      const buildSlots = (): Record<string, () => VNode> => {
        const slotVNodes: Record<string, () => VNode> = {};
        supportedSlots.forEach((slotDef) => {
          slotVNodes[slotDef.name] = () => <>{renderChildren(getSlotElements(slotDef.name))}</>;
        });
        return slotVNodes;
      };

      const config = resolvedConfigs.value[element.id];
      // 挂载型自动加载：元素真正挂载 / 卸载时通知数据引擎，由它并入统一队列。
      // 用 vnode 钩子而不是指令：不依赖组件根节点类型（Fragment / 异步组件也生效），
      // 也不会透传到 DOM 或组件 attrs。
      const content = (
        <Component
          key={element.id}
          {...omit(element, ['elements', 'slots'])}
          {...buildEventHandlers(config?.events, dataStore)}
          onVnodeMounted={() => dataStore.markElementMounted(element.id)}
          onVnodeUnmounted={() => dataStore.markElementUnmounted(element.id)}
          config={config}
          v-slots={buildSlots()}
        />
      );

      // 有配置就挂指令，是否播放交给 enabled —— 条件式挂载不会补跑 mounted
      const withEffects = config?.effects?.length
        ? withDirectives(content, [[vEffect, { effects: config.effects, enabled: props.effectsEnabled !== false }]])
        : content;

      return config?.styleSetId && props.renderThemeScope
        ? props.renderThemeScope(config.styleSetId, withEffects, element.id)
        : withEffects;
    };

    const renderChildren = (elements: ComItemType[]): VNode[] =>
      elements.map((element) => renderElement(element)).filter((vNode): vNode is VNode => vNode !== null);

    return () => <>{renderChildren(props.elements)}</>;
  },
});
