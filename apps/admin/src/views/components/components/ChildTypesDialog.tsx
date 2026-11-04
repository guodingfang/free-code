import { defineComponent, computed } from 'vue';
import { ElSpace, ElTag, ElDivider, ElAlert } from 'element-plus';
import { NO_CHILD_COMPONENT_TYPE } from '@free-code/types';
import type { ComponentVO } from '@free-code/types';
import { configRegistry } from '@free-code/components';
import { Button, Dialog } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { EXTRA_CHILD_TYPE_LABELS } from '../utils';

/** 区块小标题：两处复用 */
const sectionLabelClass = 'mb-2 text-[13px] text-foreground-secondary';

/** 从组件 Schema 中读取插槽声明（过滤掉 virtual 内部插槽）；key 是组件编码 code，不是类别 */
function getSchemaSlots(code: string): string[] {
  const config = configRegistry[code];
  if (!config?.slots) return [];
  return (config.slots as Array<{ name: string; virtual?: boolean }>)
    .filter((slot) => !slot.virtual)
    .map((slot) => slot.name);
}

/**
 * 子组件限制查看弹窗（只读）：后端 childTypes 是扁平 `string[]`，没有按插槽限制的维度，
 * 旧版发 `{ 插槽: [类型] }` 必然绑定失败。要恢复可编辑需后端先提供带插槽维度的结构。
 */
export default defineComponent({
  name: 'ChildTypesDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    item: { type: Object as () => ComponentVO | null, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    /** 后端存的扁平允许列表（null / 空 = 不限制；含哨兵 = 禁止任何子组件） */
    const allowedTypes = computed<string[]>(() => props.item?.childTypes ?? []);
    const forbidsChildren = computed(() => allowedTypes.value.includes(NO_CHILD_COMPONENT_TYPE));
    const listedTypes = computed(() => allowedTypes.value.filter((type) => type !== NO_CHILD_COMPONENT_TYPE));

    /** 该组件在代码 Schema 里声明的插槽（仅供参考：限制对所有插槽统一生效） */
    const schemaSlots = computed<string[]>(() => (props.item?.code ? getSchemaSlots(props.item.code) : []));

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={`子组件限制 — ${props.item?.name || props.item?.code || ''}`}
        width="640px"
        closeOnClickModal={false}
        autoHeight
        contentHeight="60vh"
      >
        {{
          default: () => (
            <div>
              <ElAlert
                type="info"
                showIcon
                closable={false}
                title="当前为只读"
                description={'后端 childTypes 是扁平的允许列表，没有「按插槽限制」这一维，因此这里不提供编辑。'}
                class="mb-4!"
              />

              <div class={sectionLabelClass}>允许拖入的子组件类型</div>
              {forbidsChildren.value ? (
                <ElAlert
                  type="warning"
                  showIcon
                  closable={false}
                  title="禁止子组件"
                  description="任何组件（含组合组件）都不能拖入该组件。"
                />
              ) : listedTypes.value.length === 0 ? (
                <EmptyState description="不限制" hint="任何组件都可以拖入" />
              ) : (
                <ElSpace wrap>
                  {listedTypes.value.map((type) => (
                    <ElTag key={type} type="warning">
                      {EXTRA_CHILD_TYPE_LABELS[type] ?? type}
                    </ElTag>
                  ))}
                </ElSpace>
              )}

              {schemaSlots.value.length > 0 && (
                <>
                  <ElDivider />
                  <div class={sectionLabelClass}>该组件的插槽（仅供参考，上面的限制对所有插槽统一生效）</div>
                  <ElSpace wrap>
                    {schemaSlots.value.map((slot) => (
                      <ElTag key={slot} type="info" effect="plain">
                        {slot}
                      </ElTag>
                    ))}
                  </ElSpace>
                </>
              )}
            </div>
          ),
          footer: () => (
            <ElSpace>
              <Button onClick={() => emit('update:modelValue', false)}>关闭</Button>
            </ElSpace>
          ),
        }}
      </Dialog>
    );
  },
});
