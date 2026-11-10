import { createId } from '@free-code/utils';
import { ElTooltip } from 'element-plus';
import { defineComponent, ref, computed } from 'vue';
import { useDrag, DragSourceMonitor } from 'vue3-dnd';
// 只取 Schema 注册表（纯数据）；桶入口 `import *` 无法静态裁剪，会把 vxe / echarts 拽进首屏
import { configRegistry } from '@free-code/components/core';
import { MessageWarning } from '@free-code/ui';
import { RenderIcon } from '@free-code/icons';
import { useEditorStore, useComponentStore } from '@free-code/store';
import { checkComponentType } from '@/utils/editor';
import { tileClass, tileIconClass, tileLabelClass } from '../../../../styles/editorUi';

const tileWrapClass = 'block w-full';

export default defineComponent({
  props: {
    type: {
      type: String,
      default: '',
    },
    name: {
      type: String,
      default: '',
    },
    icon: {
      type: String,
      default: '',
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
    const editorStore = useEditorStore();
    const componentStore = useComponentStore();
    const elId = ref(createId(props.type));

    /** 综合 disabled：外部 prop 或数据库 childTypes 不允许拖入选中组件 */
    const isDisabled = computed(() => {
      if (props.disabled) return true;
      const selected = editorStore.selectedElement;
      if (!selected) return false; // 未选中任何组件 → 根级，不限制
      if (!selected.type || !props.type) return false;
      // childTypes 后端是扁平列表，限制对所有插槽统一生效，故不传插槽名
      return !componentStore.isChildAllowed(selected.type, props.type);
    });
    const [_collect, drag] = useDrag(() => ({
      type: 'box',
      item: () => ({
        id: elId.value,
        name: props.name,
        type: props.type,
      }),
      canDrag: () => !isDisabled.value,
      end: () => {
        elId.value = createId(props.type);
      },
      collect: (monitor: DragSourceMonitor) => {
        return {
          isDragging: monitor.isDragging(),
        };
      },
    }));

    const handleClick = () => {
      const { config, events, methods = [], elements = [], api }: any = configRegistry[props.type] || {};
      const newId = createId(props.type);
      if (!checkComponentType(props.type, editorStore.selectedElement?.type)) {
        MessageWarning(`${props.name}组件不支持添加到${editorStore.selectedElement?.type || '页面'}中`);
        return;
      }
      // 点击添加与拖拽共用同一套 childTypes 限制，否则绕过画布上的禁用态
      const parentType = editorStore.selectedElement?.type;
      if (parentType && !componentStore.isChildAllowed(parentType, props.type)) {
        MessageWarning(`${props.name}组件不允许添加到${parentType}中`);
        return;
      }
      const childElement =
        elements.map((child: any) => {
          const { config, events, methods = [], api }: any = configRegistry[child.type] || {};
          return {
            id: child.id || createId(child.type),
            name: child.name,
            type: child.type,
            parentId: newId,
            config,
            events,
            methods,
            api,
          };
        }) || [];
      if (editorStore.selectedElement) {
        editorStore.addChildElements({
          type: props.type,
          name: props.name,
          elements: childElement,
          parentId: editorStore.selectedElement.id,
          id: newId,
          config,
          events,
          methods,
          api,
        });
      } else {
        editorStore.addElement({
          type: props.type,
          name: props.name,
          id: newId,
          elements: childElement,
          config,
          events,
          methods,
          api,
        });
      }
    };

    return () => {
      const tile = (
        <button type="button" class={tileClass} disabled={isDisabled.value} aria-label={props.name} title={props.name}>
          {props.icon ? (
            <span class={`${tileIconClass} el-tile-icon`}>
              <RenderIcon icon={props.icon} size={14} />
            </span>
          ) : null}
          <span class={tileLabelClass}>{props.name}</span>
        </button>
      );

      return (
        <div ref={drag} role="Box" class={tileWrapClass} onClick={handleClick}>
          {isDisabled.value ? (
            // disabled 按钮在 Chrome 里不派发 mouseenter，tooltip 需要挂在外层 span 上
            <ElTooltip content="当前选中的组件不能放入该组件" placement="top" showAfter={200}>
              <span class={tileWrapClass}>{tile}</span>
            </ElTooltip>
          ) : (
            tile
          )}
        </div>
      );
    };
  },
});
