import { computed, defineComponent, watchEffect, withDirectives } from 'vue';
import type { PropType, VNode } from 'vue';
import type { ComItemType, ComponentSlotDef } from '@free-code/types';
import {
  buildEventHandlers,
  collectDictTypesFromProps,
  resolveComponent,
  resolveComponentConfig,
  resolveConfig,
  vEffect,
  vLoadingPlaceholder,
  resolveElementLoadingPlaceholder,
} from '@free-code/components/core';
import { ThemeProvider } from '@free-code/ui/src/Themes/ThemeProvider';
import { usePageStore, useEditorStore, useDataStore, useDictStore } from '@free-code/store';
import { omit } from 'lodash-es';
import { useDropTargets } from '../composables/useDropTargets';
import { canvasDragging } from '../composables/useCanvasDragState';
import { dropZoneStyle } from '../styles';
import SlotDropZone from './SlotDropZone';

/**
 * 画布单元素：解析组件 / 配置、注入数据，并为每个插槽建拖入区。
 */
const DropElement = defineComponent({
  name: 'EditorDropElement',
  props: {
    element: {
      type: Object as PropType<ComItemType>,
      required: true,
    },
    /** 嵌套深度：0 是根级元素，往里每层 +1（只用于拖入区缩进） */
    depth: {
      type: Number,
      default: 0,
    },
  },
  setup(props) {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const dataStore = useDataStore();
    const dictStore = useDictStore();
    const elementMap = computed(
      () => (editorStore.isPreview ? pageStore.mainElementsMap : pageStore.elementsMap)[props.element.id],
    );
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

    const getDropStyle = (isCompact: boolean = false) => dropZoneStyle(ComponentConfig?.slots || [], isCompact);

    /** 该组件声明的追加区是否是 inline（Grid / SearchForm 格子），这类追加区不隐藏 */
    const dropZoneInline = Boolean(
      (ComponentConfig?.slots || []).some(
        (slot: ComponentSlotDef) => slot.virtual && slot.name === '__dropZone__' && slot.props?.display === 'inline',
      ),
    );

    /** 获取某个插槽的子组件数组 */
    const getSlotElements = (slotName: string): ComItemType[] => {
      if (slotName === 'default') {
        return props.element.elements || [];
      }
      return props.element.slots?.find((slot) => slot.name === slotName)?.elements || [];
    };

    const { dropRefs, dropStates, trailingDrop, trailingState } = useDropTargets({
      element: () => props.element,
      slots: () => supportedSlots.value,
    });

    const buildSlots = (): Record<string, () => VNode> => {
      const slotVNodes: Record<string, () => VNode> = {};
      const parentLabel = String(props.element.name || props.element.type);
      const childDepth = props.depth + 1;

      // default 插槽：子组件 + 末尾拖入区域
      const defaultElements = getSlotElements('default');
      const slotDropZoneStyle = getDropStyle(defaultElements.length > 0);
      const defaultLabel = `${parentLabel} › 内容`;
      slotVNodes['default'] = () => (
        <>
          {defaultElements.map((child) => (
            <DropElement key={child.id} element={child} depth={childDepth} />
          ))}
          {!editorStore.isPreview && (
            <SlotDropZone
              dropRef={trailingDrop}
              style={slotDropZoneStyle}
              placeholder={`拖入到「${defaultLabel}」`}
              dragName={trailingState.value?.dragItem?.name}
              isOver={trailingState.value?.isOver}
              canDrop={trailingState.value?.canDrop}
              parentLabel={defaultLabel}
              hasChildren={defaultElements.length > 0}
              dragging={Boolean(trailingState.value?.dragItem)}
              dragActive={canvasDragging.value}
              inline={dropZoneInline}
              slotKind="content"
              depth={props.depth}
            />
          )}
        </>
      );

      // 非 default 插槽：子组件 + 末尾拖入区域
      supportedSlots.value
        .filter((slot) => slot.name !== 'default')
        .forEach((slotDef) => {
          const slotName = slotDef.name;
          const slotLabel = `${parentLabel} › ${slotDef.label}`;
          const slotElements = getSlotElements(slotName);
          const slotDropZoneStyle = getDropStyle(slotElements.length > 0);

          slotVNodes[slotName] = () => (
            <>
              {slotElements.map((child) => (
                <DropElement key={child.id} element={child} depth={childDepth} />
              ))}
              {!editorStore.isPreview && (
                <SlotDropZone
                  dropRef={dropRefs[slotName]}
                  slotName={slotName}
                  style={slotDropZoneStyle}
                  placeholder={`拖入到「${slotLabel}」`}
                  dragName={dropStates[slotName]?.value?.dragItem?.name}
                  isOver={dropStates[slotName]?.value?.isOver}
                  canDrop={dropStates[slotName]?.value?.canDrop}
                  parentLabel={slotLabel}
                  hasChildren={slotElements.length > 0}
                  dragging={Boolean(dropStates[slotName]?.value?.dragItem)}
                  dragActive={canvasDragging.value}
                  inline={dropZoneInline}
                  slotKind={slotName === 'header' ? 'header' : slotName === 'footer' ? 'footer' : 'other'}
                  depth={props.depth}
                />
              )}
            </>
          );
        });

      return slotVNodes;
    };

    return () => {
      const config = resolvedConfig.value;
      const entry = elementMap.value;
      const placeholder = resolveElementLoadingPlaceholder(
        entry ? { ...entry, type: entry.type || props.element.type } : undefined,
        pageStore.config?.props,
        {
          states: dataStore.states,
          definitions: dataStore.definitions,
          dicts: dictStore.dicts,
        },
      );
      const displayConfig = placeholder.suppressInternalLoading
        ? { ...config, props: { ...(config.props || {}), loading: false } }
        : config;
      // 挂载型自动加载：画布里的元素挂载 / 卸载同样通知数据引擎（与 FreeRender 同一套语义）
      const content = (
        <Component
          componentRef={dropRefs['default']}
          {...omit(props.element, ['elements', 'slots'])}
          {...buildEventHandlers(config?.events, dataStore)}
          onVnodeMounted={() => dataStore.markElementMounted(props.element.id)}
          onVnodeUnmounted={() => dataStore.markElementUnmounted(props.element.id)}
          config={displayConfig}
          v-slots={buildSlots()}
        />
      );

      // 指令列表必须始终是同一组：Vue 更新时按位置比对 oldBindings，动态增删会取到 undefined 而抛错。
      // 画布编辑态也播放效果（纯视觉，不影响拖拽/选中），让用户在右侧面板配置后立刻看到反馈。
      const visualDirectives: any[] = [
        [vLoadingPlaceholder, { loading: placeholder.visible, mode: placeholder.mode }],
        [vEffect, { effects: config?.effects ?? [], enabled: true }],
      ];
      const withEffects = withDirectives(content, visualDirectives);

      return config?.styleSetId ? (
        <ThemeProvider styleSetIds={[config.styleSetId]}>{withEffects}</ThemeProvider>
      ) : (
        withEffects
      );
    };
  },
});

export default DropElement;
