import { defineComponent, PropType, computed, watchEffect } from 'vue';
import type { VNode } from 'vue';
import type { ComItemType, ComponentType, ComponentSlotDef } from '@free-code/types';
import * as Components from '../index';
import { omit } from 'lodash-es';
import { useDataStore } from '@free-code/store';
import { resolveConfig, collectApiIds } from './resolveConfig';
import { buildEventHandlers } from '../events/dispatcher';

/**
 * 核心渲染引擎：递归渲染 elements 树
 * Editor 和 Renderer 共用（Editor 在此基础上额外叠加拖放/选中能力）
 *
 * 支持 default 插槽 + 组件 Schema 声明的具名插槽（如 Card 的 header/footer），
 * 与 EditorFreeRender 的插槽解析逻辑保持一致。
 */
export default defineComponent({
  props: {
    elements: { type: Array as PropType<ComItemType[]>, default: () => [] },
    elementsMap: { type: Object as PropType<Record<string, ComponentType>>, default: () => ({}) },
  },
  setup(props) {
    const dataStore = useDataStore();

    // 收集组件引用的 apiId 并触发幂等加载
    watchEffect(() => {
      collectApiIds(props.elements, props.elementsMap).forEach((id) => dataStore.ensureLoaded(id));
    });

    // id → 解析后的 config（声明式数据注入，响应式）
    const resolvedConfigs = computed(() => {
      const result: Record<string, any> = {};
      Object.values(props.elementsMap).forEach((item) => {
        if (item) result[item.id] = resolveConfig(item, dataStore);
      });
      return result;
    });

    const renderElement = (el: ComItemType): VNode | null => {
      const Component: any = Components[el.type as keyof typeof Components];
      if (!Component) return null;
      const ComponentConfig: any = Components[(el.type + 'Config') as keyof typeof Components];

      // 组件声明的插槽列表（含 default），过滤掉 virtual 条目
      const supportedSlots: ComponentSlotDef[] = [
        { name: 'default', label: '内容', required: true },
        ...((ComponentConfig?.slots || []) as ComponentSlotDef[]).filter((s) => !s.virtual),
      ];

      // 获取某个插槽的子组件数组：default 用 elements，具名插槽用 slots
      const getSlotElements = (slotName: string): ComItemType[] => {
        if (slotName === 'default') return el.elements || [];
        return el.slots?.find((s) => s.name === slotName)?.elements || [];
      };

      // 构建 v-slots：每个插槽递归渲染其子组件
      const buildSlots = (): Record<string, () => VNode> => {
        const slotVNodes: Record<string, () => VNode> = {};
        supportedSlots.forEach((slotDef) => {
          slotVNodes[slotDef.name] = () => <>{renderChildren(getSlotElements(slotDef.name))}</>;
        });
        return slotVNodes;
      };

      return (
        <Component
          key={el.id}
          {...omit(el, ['elements', 'slots'])}
          {...buildEventHandlers(resolvedConfigs.value[el.id]?.events, dataStore)}
          config={resolvedConfigs.value[el.id]}
          v-slots={buildSlots()}
        />
      );
    };

    const renderChildren = (elements: ComItemType[]): VNode[] =>
      elements.map((el) => renderElement(el)).filter((v): v is VNode => v !== null);

    return () => <>{renderChildren(props.elements)}</>;
  },
});
