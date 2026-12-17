import { computed, defineComponent, type PropType } from 'vue';
import { ElFormItem, ElTreeSelect } from 'element-plus';
import type { SchemaType } from '@free-code/types';
import { RenderIcon } from '@free-code/icons';
import { usePageStore } from '@free-code/store';
import FieldLabel from '@/components/FieldLabel';
import { getComponentMeta } from '@/config/componentMeta';
import { buildPageElementTree, type PageElementNode } from './pageElementTree';

const FormItemStyle = 'pl-4 pr-4 mb-2!';
const HintStyle = 'mt-1 text-[12px] leading-5 text-muted-foreground';

/** 内部类型不在组件库清单里，避免下拉里只显示英文 type */
const INTERNAL_TYPE_LABELS: Record<string, string> = {
  Tab: '标签页项',
  Modal: '弹框',
  Card: '卡片',
  Page: '页面',
};

const typeLabelOf = (type: string): string => getComponentMeta(type)?.name || INTERNAL_TYPE_LABELS[type] || type;

const matchesKeyword = (keyword: string, data: PageElementNode): boolean => {
  if (!keyword) return true;
  return [data.name, data.type, typeLabelOf(data.type)].some(
    (value) => value != null && String(value).toLowerCase().includes(keyword),
  );
};

/** 全屏目标元素选择：树形下拉（展开箭头 + 组件图标 + 类型说明），可筛选与清除 */
export default defineComponent({
  name: 'PageElementSelect',
  props: {
    formData: { type: Object as PropType<any>, required: true },
    item: { type: Object as PropType<SchemaType>, required: true },
  },
  setup(props) {
    const pageStore = usePageStore();
    const treeData = computed(() => buildPageElementTree(pageStore.mainElements, pageStore.mainElementsMap || {}));
    const elementMode = computed(() => props.formData?.targetMode === 'element');

    return () => (
      <ElFormItem
        class={FormItemStyle}
        v-slots={{ label: () => <FieldLabel label={String(props.item.label || '目标元素')} help={props.item.help} /> }}
      >
        <ElTreeSelect
          v-model={props.formData.targetId}
          data={treeData.value}
          node-key="id"
          props={{ label: 'name', children: 'children' }}
          render-after-expand={false}
          default-expand-all
          check-strictly
          clearable
          filterable
          filter-node-method={(value: string, data: PageElementNode) =>
            matchesKeyword(
              String(value ?? '')
                .trim()
                .toLowerCase(),
              data,
            )
          }
          placeholder="选择页面元素"
          no-data-text="页面还没有元素"
          class="w-full"
          v-slots={{
            default: ({ data }: { data: PageElementNode }) => {
              const meta = getComponentMeta(data.type);
              const typeLabel = typeLabelOf(data.type);
              return (
                <span
                  class="inline-flex min-w-0 items-center gap-1.5"
                  title={typeLabel && typeLabel !== data.name ? `${data.name} · ${typeLabel}` : data.name}
                >
                  <RenderIcon icon={meta?.icon || 'lucide:box'} size={13} class="shrink-0" />
                  <span class="min-w-0 flex-1 truncate text-[12px] text-foreground">{data.name}</span>
                  {typeLabel && typeLabel !== data.name ? (
                    <span class="shrink-0 text-[11px] text-foreground-secondary">{typeLabel}</span>
                  ) : null}
                </span>
              );
            },
          }}
        />
        {elementMode.value ? null : <div class={HintStyle}>当前「目标」不是指定元素，这里的选择不生效。</div>}
      </ElFormItem>
    );
  },
});
