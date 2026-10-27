import { defineComponent, PropType, computed, watchEffect, withDirectives } from 'vue';
import type { VNode } from 'vue';
import type { ComItemType, ComponentSlotDef, IDragTargetItem } from '@free-code/types';
import {
  buildEventHandlers,
  collectDictTypesFromProps,
  resolveComponent,
  resolveComponentConfig,
  resolveConfig,
  vEffect,
} from '@free-code/components';
import { ThemeProvider } from '@free-code/ui/src/Themes/ThemeProvider';
import { usePageStore, useEditorStore, useDataStore, useDictStore, useComponentStore } from '@free-code/store';
import { useDrop } from 'vue3-dnd';
import { omit } from 'lodash-es';
import { materializeComposite } from '@/utils/composite';
import DropZoneSlot from './DropZoneSlot';

/** 递归可拖放子元素 —— useDrop 在 setup 中调用，避免每次渲染泄漏 DnD 监听器 */
const DropElement = defineComponent({
  props: {
    element: {
      type: Object as PropType<ComItemType>,
      required: true,
    },
  },
  setup(props) {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const dataStore = useDataStore();
    const dictStore = useDictStore();
    const componentStore = useComponentStore();
    const elementMap = computed(() => pageStore.elementsMap[props.element.id]);
    // 组件与 Schema 都从注册表取：组件是异步 loader（vxe / echarts 等只在真的渲染时才下载），
    // Schema 是纯数据（同步，来自 configRegistry）。不要再 `import * as Components`。
    const Component: any = resolveComponent(props.element.type);
    const ComponentConfig: any = resolveComponentConfig(props.element.type);

    // 声明式数据注入 + 幂等加载（apiId 整组件数据源；dictType 属性绑定字典，深扫本元素 props）
    const resolvedConfig = computed(() => resolveConfig(elementMap.value, dataStore));
    watchEffect(() => {
      const apiId = elementMap.value?.config?.api?.apiId;
      if (apiId) dataStore.ensureLoaded(apiId);
      collectDictTypesFromProps(elementMap.value?.config?.props).forEach((dictType) =>
        dictStore.ensureLoaded(dictType),
      );
    });

    /** 当前组件支持的插槽列表（包含 default），过滤掉 virtual 条目 */
    const supportedSlots = computed((): ComponentSlotDef[] => {
      const configSlots: ComponentSlotDef[] = ComponentConfig?.slots || [];
      return [{ name: 'default', label: '内容', required: true }, ...configSlots.filter((slot) => !slot.virtual)];
    });

    const getDropZoneStyle = (isCompact: boolean = false): Record<string, any> => {
      const slots: ComponentSlotDef[] = ComponentConfig?.slots || [];
      const dropZone = slots.find((slot) => slot.virtual && slot.name === '__dropZone__');
      const minHeight = dropZone?.props?.minHeight || '56px';
      const maxHeight = dropZone?.props?.maxHeight || '200px';
      const isInline = dropZone?.props?.display === 'inline';
      return {
        display: isInline ? 'inline-flex' : 'block',
        flex: 1,
        height: dropZone?.props?.height || (isCompact || isInline ? minHeight : maxHeight),
        maxHeight: '100%',
      };
    };

    /** 获取某个插槽的子组件数组 */
    const getSlotElements = (slotName: string): ComItemType[] => {
      if (slotName === 'default') {
        return props.element.elements || [];
      }
      return props.element.slots?.find((slot) => slot.name === slotName)?.elements || [];
    };

    // ========== 在 setup 中预创建所有 drop refs（稳定引用，避免重复创建） ==========
    const dropRefs: Record<string, any> = {};
    const dropStates: Record<string, any> = {};
    supportedSlots.value.forEach((slotDef) => {
      const [state, drop] = useDrop(() => ({
        accept: 'box',
        canDrop: (item: IDragTargetItem) => {
          if (editorStore.isPreview) return false;
          if (!item?.type) return true;
          // childTypes 后端是扁平列表，限制对所有插槽统一生效，故不传插槽名
          return componentStore.isChildAllowed(props.element.type, item.type);
        },
        drop: (item: IDragTargetItem, monitor) => {
          if (monitor.didDrop()) return;
          // ===== 组合组件：快照子树 → 单个 Composite 元素（原子引用） =====
          if (item.type === 'Composite' && item.definition) {
            const { tree, component } = materializeComposite(item.definition, item.name);
            editorStore.addSubTree({ parentId: props.element.id, targetSlot: slotDef.name, tree, component });
            return;
          }
          const { config, events, methods = [] }: any = resolveComponentConfig(item.type) || {};
          editorStore.addChildElements({
            type: item.type,
            name: item.name,
            parentId: props.element.id,
            id: item.id,
            config,
            events,
            methods,
            api: {},
            elements: [],
            targetSlot: slotDef.name,
          });
        },
        collect: (monitor) => ({
          isOver: monitor.isOver(),
          canDrop: monitor.canDrop(),
          dragItem: monitor.getItem() as IDragTargetItem | null,
        }),
      }));
      dropRefs[slotDef.name] = drop;
      dropStates[slotDef.name] = state;
    });

    // ========== trailing drop ref：default 插槽末尾的拖入区域 ==========
    const [trailingState, trailingDrop] = useDrop(() => ({
      accept: 'box',
      canDrop: (item: IDragTargetItem) => {
        if (editorStore.isPreview) return false;
        if (!item?.type) return true;
        // 同 supportedSlots：childTypes 不区分插槽
        return componentStore.isChildAllowed(props.element.type, item.type);
      },
      drop: (item: IDragTargetItem, monitor) => {
        if (monitor.didDrop()) return;
        // ===== 组合组件：default 插槽末尾拖入 =====
        if (item.type === 'Composite' && item.definition) {
          const { tree, component } = materializeComposite(item.definition, item.name);
          editorStore.addSubTree({ parentId: props.element.id, targetSlot: 'default', tree, component });
          return;
        }
        const { config, events, methods = [] }: any = resolveComponentConfig(item.type) || {};
        editorStore.addChildElements({
          type: item.type,
          name: item.name,
          parentId: props.element.id,
          id: item.id,
          config,
          events,
          methods,
          api: {},
          elements: [],
          targetSlot: 'default',
        });
      },
      collect: (monitor) => ({
        isOver: monitor.isOver(),
        canDrop: monitor.canDrop(),
        dragItem: monitor.getItem() as IDragTargetItem | null,
      }),
    }));

    /** 构建 v-slots 对象 */
    const buildSlots = (): Record<string, () => VNode> => {
      const slotVNodes: Record<string, () => VNode> = {};
      const parentLabel = String(props.element.name || props.element.type);

      // default 插槽：子组件 + 末尾拖入区域
      const defaultElements = getSlotElements('default');
      const slotDropZoneStyle = getDropZoneStyle(defaultElements.length > 0);
      const defaultLabel = `${parentLabel}内容`;
      slotVNodes['default'] = () => (
        <>
          {defaultElements.map((child) => (
            <DropElement key={child.id} element={child} />
          ))}
          {!editorStore.isPreview && (
            <div ref={trailingDrop} style={slotDropZoneStyle}>
              <DropZoneSlot
                placeholder={`拖入到${defaultLabel}`}
                minHeight={slotDropZoneStyle.height}
                dragName={trailingState.value?.dragItem?.name}
                isOver={trailingState.value?.isOver}
                canDrop={trailingState.value?.canDrop}
                parentLabel={defaultLabel}
              />
            </div>
          )}
        </>
      );

      // 非 default 插槽：子组件 + 末尾拖入区域
      supportedSlots.value
        .filter((slot) => slot.name !== 'default')
        .forEach((slotDef) => {
          const slotName = slotDef.name;
          const slotLabel = `${parentLabel}${slotDef.label}`;
          const slotElements = getSlotElements(slotName);
          const slotDropZoneStyle = getDropZoneStyle(slotElements.length > 0);

          slotVNodes[slotName] = () => (
            <>
              {slotElements.map((child) => (
                <DropElement key={child.id} element={child} />
              ))}
              {!editorStore.isPreview && (
                <div ref={dropRefs[slotName]} data-slot={slotName} style={slotDropZoneStyle}>
                  <DropZoneSlot
                    placeholder={slotDef.placeholder || `拖入到${slotLabel}`}
                    minHeight={slotDropZoneStyle.height}
                    dragName={dropStates[slotName]?.value?.dragItem?.name}
                    isOver={dropStates[slotName]?.value?.isOver}
                    canDrop={dropStates[slotName]?.value?.canDrop}
                    parentLabel={slotLabel}
                  />
                </div>
              )}
            </>
          );
        });

      return slotVNodes;
    };

    return () => {
      const config = resolvedConfig.value;
      // 挂载型自动加载：画布里的元素挂载 / 卸载同样通知数据引擎（与 FreeRender 同一套语义）
      const content = (
        <Component
          componentRef={dropRefs['default']}
          {...omit(props.element, ['elements', 'slots'])}
          {...buildEventHandlers(config?.events, dataStore)}
          onVnodeMounted={() => dataStore.markElementMounted(props.element.id)}
          onVnodeUnmounted={() => dataStore.markElementUnmounted(props.element.id)}
          config={config}
          v-slots={buildSlots()}
        />
      );

      // 有配置就始终挂指令；画布编辑态也播放效果（纯视觉，不影响拖拽/选中），
      // 让用户在右侧面板配置后立刻看到反馈。
      const withEffects = config?.effects?.length
        ? withDirectives(content, [[vEffect, { effects: config.effects, enabled: true }]])
        : content;

      return config?.styleSetId ? (
        <ThemeProvider styleSetIds={[config.styleSetId]}>{withEffects}</ThemeProvider>
      ) : (
        withEffects
      );
    };
  },
});

/** 根级空状态拖放区 —— elements 为空时提供拖入新增区域 */
const RootDropZone = defineComponent({
  setup() {
    const editorStore = useEditorStore();
    const [state, drop] = useDrop(() => ({
      accept: 'box',
      canDrop: () => !editorStore.isPreview,
      drop: (item: IDragTargetItem, monitor) => {
        if (monitor.didDrop()) return;
        // ===== 组合组件：根级拖入（无 parentId → addSubTree 推入根 elements） =====
        if (item.type === 'Composite' && item.definition) {
          const { tree, component } = materializeComposite(item.definition, item.name);
          editorStore.addSubTree({ parentId: undefined, targetSlot: 'default', tree, component });
          return;
        }
        const { config, events, methods = [] }: any = resolveComponentConfig(item.type) || {};
        editorStore.addElement({
          type: item.type,
          name: item.name,
          id: item.id,
          config,
          events,
          methods,
          api: {},
          elements: [],
        });
      },
      collect: (monitor) => ({
        isOver: monitor.isOver(),
        dragItem: monitor.getItem() as IDragTargetItem | null,
      }),
    }));

    return () => (
      <div ref={drop} style={{ minHeight: '600px' }}>
        <DropZoneSlot
          placeholder="拖入组件到页面"
          minHeight="600px"
          dragName={state.value?.dragItem?.name}
          isOver={state.value?.isOver}
          parentLabel="页面"
        />
      </div>
    );
  },
});

export default defineComponent({
  props: {
    elements: {
      type: Array as PropType<ComItemType[]>,
      default: () => [],
    },
  },
  setup(props) {
    const editorStore = useEditorStore();
    return () => {
      if (props.elements.length) {
        return props.elements.map((element) => <DropElement key={element.id} element={element} />);
      }
      if (editorStore.isPreview) {
        return null;
      }
      return <RootDropZone />;
    };
  },
});
