import { defineComponent, type PropType } from 'vue';
import { ElInput } from 'element-plus';
import { Link2 } from '@free-code/icons';
import { cn } from '@/utils/cn';
import { Field, Title } from '../../common';
import type { ApiBindingApi } from '../composables/useApiBinding';
import { chipActive, chipBase, chipIdle, stackClass } from '../styles';

/** 字段路径（仅 API）：手输路径 + 顶层字段点选 */
export default defineComponent({
  name: 'ApiConfigFieldPathCard',
  props: {
    binding: { type: Object as PropType<ApiBindingApi>, required: true },
  },
  setup(props) {
    return () => {
      const binding = props.binding;
      return (
        <>
          <Title label="字段路径" />
          <div class={stackClass}>
            <Field label="字段路径" note="sourceField · 留空取整个数据">
              <ElInput
                modelValue={binding.sourceField.value}
                onUpdate:modelValue={binding.onSourceField}
                placeholder="如 list、a.b"
                clearable
                v-slots={{ prefix: () => <Link2 size={13} strokeWidth={1.9} /> }}
              />
            </Field>
            {binding.sourceKeys.value.length ? (
              <div class="flex flex-col gap-1.5">
                <span class="text-[11px] text-foreground-disabled">点选顶层字段快速填入</span>
                <div class="flex flex-wrap gap-1.5">
                  {binding.sourceKeys.value.map((key) => {
                    const active = binding.sourceField.value === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        class={cn(chipBase, active ? chipActive : chipIdle)}
                        title={active ? `取消选择 ${key}` : `填入 ${key}`}
                        onClick={() => binding.onSourceField(active ? '' : key)}
                      >
                        {key}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </>
      );
    };
  },
});
