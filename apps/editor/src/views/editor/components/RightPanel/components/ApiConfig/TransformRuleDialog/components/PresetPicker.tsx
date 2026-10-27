import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import { PRESETS } from '../constants';

/** 「从预设开始」下拉：选中后由父级回填规则类型与参数 */
export default defineComponent({
  name: 'TransformPresetPicker',
  props: {
    preset: { type: String, required: true },
    onChange: { type: Function as PropType<(value: string) => void>, required: true },
  },
  setup(props) {
    return () => (
      <ElSelect
        modelValue={props.preset}
        onUpdate:modelValue={(value: string) => props.onChange(value)}
        placeholder="选择预设快速填充"
        style={{ width: '100%' }}
      >
        {PRESETS.map((presetOption) => (
          <ElOption key={presetOption.value} label={presetOption.label} value={presetOption.value} />
        ))}
      </ElSelect>
    );
  },
});
