import { defineComponent, computed } from 'vue';
import { ElButton, ElSpace, ElTag, ElDivider, ElEmpty, ElAlert } from 'element-plus';
import { css } from '@emotion/css';
import type { ComponentConfigItem } from '@free-code/types';
import { configRegistry } from '@free-code/components';
import { Dialog } from '@free-code/ui';

/** 从组件 Schema 中读取插槽声明（过滤掉 virtual 内部插槽） */
function getSchemaSlots(type: string): string[] {
  const config = configRegistry[type];
  if (!config?.slots) return [];
  return (config.slots as Array<{ name: string; virtual?: boolean }>)
    .filter((slot) => !slot.virtual)
    .map((slot) => slot.name);
}

/**
 * 子组件限制**查看**弹窗（只读）。
 *
 * 为什么只读：后端 `PgComponentConfig.childTypes` 是**扁平的 `string[]`**，只表达
 * 「这个组件允许拖入哪些类型的子组件」，没有"按插槽分别限制"这一维。而原先这个弹窗编辑的是
 * `{ 插槽: [类型] }` 对象，保存时把对象发给一个声明为 `List<String>` 的字段 ——
 * Jackson 绑不上，保存必然报错。所以改成只读展示后端真正存的东西，不再向后端发它表达不了的形状。
 *
 * 要恢复可编辑，先让后端给 childTypes 一个能装下插槽维度的结构（如 `Map<String, List<String>>`）。
 */
export default defineComponent({
  name: 'ChildTypesDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    item: { type: Object as () => ComponentConfigItem | null, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    /** 后端存的扁平允许列表（null / 空 = 不限制） */
    const allowedTypes = computed<string[]>(() => props.item?.childTypes ?? []);

    /** 该组件在代码 Schema 里声明的插槽（仅供参考：限制对所有插槽统一生效） */
    const schemaSlots = computed<string[]>(() => (props.item?.type ? getSchemaSlots(props.item.type) : []));

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={`子组件限制 — ${props.item?.name || props.item?.type || ''}`}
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
                class={css({ marginBottom: '16px' })}
              />

              <div class={css({ marginBottom: '8px', fontSize: '13px', color: 'var(--el-text-color-secondary)' })}>
                允许拖入的子组件类型
              </div>
              {allowedTypes.value.length === 0 ? (
                <ElEmpty description="不限制（任何组件都可拖入）" imageSize={80} />
              ) : (
                <ElSpace wrap>
                  {allowedTypes.value.map((type) => (
                    <ElTag key={type} type="warning">
                      {type}
                    </ElTag>
                  ))}
                </ElSpace>
              )}

              {schemaSlots.value.length > 0 && (
                <>
                  <ElDivider />
                  <div class={css({ marginBottom: '8px', fontSize: '13px', color: 'var(--el-text-color-secondary)' })}>
                    该组件的插槽（仅供参考，上面的限制对所有插槽统一生效）
                  </div>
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
              <ElButton onClick={() => emit('update:modelValue', false)}>关闭</ElButton>
            </ElSpace>
          ),
        }}
      </Dialog>
    );
  },
});
