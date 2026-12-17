import { computed, defineAsyncComponent, defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { ElInput } from 'element-plus';
import { Images } from '@free-code/icons';
import type { MaterialType, MaterialVO, SchemaType } from '@free-code/types';
import { IconButton } from '@free-code/ui/src/General';
import { getValue, setValue } from '@/utils/nestedModel';
import { materialFieldKind } from '@/utils/materialField';

/** 选择器较大，属性面板首次打开字段时才加载，不占编辑器首屏 */
const MaterialPickerDialog = defineAsyncComponent(() => import('@/components/MaterialPicker'));

/** URL 语义属性：保留手填输入，后缀按钮打开物料库并把 material.url 写回字段 */
export default defineComponent({
  name: 'MaterialUrlControl',
  props: {
    item: { type: Object as PropType<SchemaType>, required: true },
    formData: { type: Object, required: true },
  },
  setup(props) {
    const pickerVisible = ref(false);

    const initialType = computed<MaterialType | ''>(() => {
      const kind = materialFieldKind(props.item);
      return kind && kind !== 'any' ? kind : '';
    });

    const currentValue = () => getValue(props.formData, props.item.name);
    const bind = (value: string) => setValue(props.formData, props.item.name, value);
    const fieldDisabled = () => Boolean(props.item.props?.disabled);
    const allowElementIcons = () => materialFieldKind(props.item) !== 'json';
    const handleSelect = (material: MaterialVO) => {
      bind(material.url);
      pickerVisible.value = false;
    };

    return () => (
      <>
        <ElInput
          modelValue={currentValue()}
          onUpdate:modelValue={bind}
          {...props.item.props}
          v-slots={{
            suffix: () => (
              <IconButton
                tip={fieldDisabled() ? '当前字段已禁用' : '从物料库选择'}
                size={22}
                disabled={fieldDisabled()}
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
            allowElementIcons={allowElementIcons()}
            onSelect={handleSelect}
          />
        ) : null}
      </>
    );
  },
});
