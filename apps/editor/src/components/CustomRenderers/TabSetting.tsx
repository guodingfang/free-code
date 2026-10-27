import { ElFormItem, ElInput } from 'element-plus';
import { computed, defineComponent } from 'vue';
import { createId } from '@free-code/utils';
import { useEditorStore, usePageStore } from '@free-code/store';
import { findNodeById } from '@free-code/store/src/modules/editor/treeUtils';
import { configRegistry } from '@free-code/components';
import type { ComItemType } from '@free-code/types';
import { Button } from '@free-code/ui';

const FormItemStyle = 'pl-4 pr-4 mb-2!';

/**
 * 页签配置面板：直接读写真实的 Tab 子节点。
 * 页签列表以 Tabs 节点的 Tab 子元素为唯一来源（不再维护父级的 items 影子索引），
 * 所以重命名 / 删除 / 拖动页签都不会漂移。
 */
export default defineComponent({
  props: {
    formData: {
      type: Object,
      default: () => ({}),
    },
  },
  setup() {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();

    /** 当前 Tabs 节点 */
    const tabsNode = computed<ComItemType | null>(() => {
      const selectedId = editorStore.selectedElement?.id;
      if (!selectedId) return null;
      return findNodeById(pageStore.elements, selectedId);
    });

    /** Tabs 下的 Tab 子节点，顺序即树顺序（拖动后同步） */
    const tabNodes = computed<ComItemType[]>(() =>
      [
        ...(tabsNode.value?.elements || []),
        ...(tabsNode.value?.slots || []).flatMap((slot) => slot.elements || []),
      ].filter((node) => node.type === 'Tab'),
    );

    const propOf = (tabId: string, key: string): string =>
      (pageStore.elementsMap[tabId]?.config?.props as any)?.[key] || '';

    /** 下一个不冲突的序号（删过页签后 active1 可能已存在） */
    const nextTabIndex = (): number => {
      const usedNames = new Set(tabNodes.value.map((node) => propOf(node.id, 'name')));
      let tabIndex = tabNodes.value.length + 1;
      while (usedNames.has(`active${tabIndex}`)) tabIndex += 1;
      return tabIndex;
    };

    const handleCreate = () => {
      const { config, events, methods = [] }: any = configRegistry.Tab || {};
      const tabIndex = nextTabIndex();

      editorStore.addChildElements({
        type: 'Tab',
        name: '子标签',
        parentId: editorStore.selectedElement!.id,
        id: createId('Tab'),
        config: {
          ...config,
          props: {
            ...config.props,
            name: `active${tabIndex}`,
            label: `Tab${tabIndex}`,
          },
        },
        events,
        methods,
        api: {},
        elements: [],
      });
    };

    return () => (
      <div class="flex flex-col">
        {tabNodes.value.map((node) => (
          <ElFormItem class={FormItemStyle} label="页签">
            <ElInput
              modelValue={propOf(node.id, 'label')}
              onInput={(nextLabel) => {
                editorStore.editElementInfo({ id: node.id, key: 'label', value: nextLabel });
              }}
            />
          </ElFormItem>
        ))}

        <ElFormItem class={FormItemStyle}>
          <Button class="w-full" type="primary" plain onClick={handleCreate}>
            添加
          </Button>
        </ElFormItem>
      </div>
    );
  },
});
