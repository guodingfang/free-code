import { computed, defineComponent, defineAsyncComponent, ref, type PropType } from 'vue';
import { ElInput } from 'element-plus';
import { Images } from '@free-code/icons';
import type { MaterialType, MaterialVO } from '@free-code/types';
import { IconButton } from '@free-code/ui/src/General';

const MaterialPickerDialog = defineAsyncComponent(() => import('@/components/MaterialPicker'));

/** 可复用的物料输入：URL 输入 + 后缀选择按钮，供行编辑器等自定义控件内嵌使用 */
export default defineComponent({
  name: 'MaterialInput',
  props: {
    modelValue: { type: String, default: '' },
    /** 物料类型：为空 / any 时从「全部」开始；json 等按自身类型开始 */
    type: { type: String as PropType<MaterialType | 'any' | ''>, default: '' },
    allowElementIcons: { type: Boolean, default: true },
    placeholder: { type: String, default: '' },
    disabled: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pickerVisible = ref(false);
    const initialType = computed<MaterialType | ''>(() => (props.type === 'any' ? '' : props.type || ''));
    const current = computed(() => props.modelValue || '');

    const handleSelect = (material: MaterialVO) => {
      emit('update:modelValue', material.url);
      pickerVisible.value = false;
    };

    return () => (
      <>
        <ElInput
          modelValue={current.value}
          onUpdate:modelValue={(value: string) => emit('update:modelValue', value ?? '')}
          placeholder={props.placeholder}
          disabled={props.disabled}
          v-slots={{
            suffix: () => (
              <IconButton
                tip={props.disabled ? '当前字段已禁用' : '从物料库选择'}
                size={22}
                disabled={props.disabled}
                onClick={() => (pickerVisible.value = true)}
              >
                <Images size={14} />
              </IconButton>
            ),
          }}
        />
        {pickerVisible.value ? (
          <MaterialPickerDialog
            modelValue={pickerVisible.value}
            onUpdate:modelValue={(value: boolean) => (pickerVisible.value = value)}
            initialType={initialType.value}
            allowElementIcons={props.allowElementIcons}
            onSelect={handleSelect}
          />
        ) : null}
      </>
    );
  },
});
